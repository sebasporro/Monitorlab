package com.ibm.demo.liberty.collect;

import com.ibm.demo.liberty.model.Signal;
import com.ibm.demo.liberty.model.Snapshot;
import com.ibm.demo.liberty.model.Status;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class HealthCollectorTest {

    private static final long MB = 1024L * 1024L;
    private static final Thresholds THR = new Thresholds(k -> Optional.empty());

    /** A server exposing every signal family, with healthy values. */
    private static FakeApi fullServer() {
        FakeApi api = new FakeApi();
        api.mbean("java.lang:type=Runtime", "StartTime", 1_700_000_000_000L, "Uptime", 600_000L);
        api.mbean("java.lang:type=Memory",
                "HeapMemoryUsage", Map.of("init", 256 * MB, "used", 200 * MB, "committed", 400 * MB, "max", 1000 * MB),
                "NonHeapMemoryUsage", Map.of("used", 90 * MB));
        api.mbean("java.lang:type=OperatingSystem", "ProcessCpuLoad", 0.25, "CpuLoad", 0.40, "SystemLoadAverage", 1.5,
                "AvailableProcessors", 4, "OpenFileDescriptorCount", 100L, "MaxFileDescriptorCount", 1000L,
                "TotalMemorySize", 16000 * MB, "FreeMemorySize", 4000 * MB);
        api.mbean("java.lang:type=Threading", "ThreadCount", 50, "PeakThreadCount", 60);
        api.mbean("java.lang:type=GarbageCollector,name=young", "CollectionCount", 10L, "CollectionTime", 3000L);
        api.mbean("WebSphere:type=ThreadPoolStats,name=Default Executor", "ActiveThreads", 5, "PoolSize", 20);
        api.mbean("WebSphere:type=ConnectionPoolStats,name=jdbc/ds", "ManagedConnectionCount", 10, "FreeConnectionCount", 8, "WaitTime", 4.0);
        api.mbean("WebSphere:type=SessionStats,name=app", "ActiveCount", 3L, "LiveCount", 12L);
        api.mbean("WebSphere:type=RequestTimingStats,name=app", "ActiveRequestCount", 2L, "SlowRequestCount", 0L, "HungRequestCount", 0L);
        api.mbean("WebSphere:type=HttpServerStats,name=ok", "Count", 100L, "Duration", 5_000_000_000L, "ResponseStatus", "200");
        api.mbean("WebSphere:type=HttpServerStats,name=bad", "Count", 0L, "Duration", 0L, "ResponseStatus", "500");
        for (String p : new String[] {"started", "live", "ready"}) {
            api.http.put("/health/" + p, new FakeApi.HttpResult(200, "{}", 12));
        }
        return api;
    }

    private static HealthCollector collector(FakeApi api) {
        return new HealthCollector(api, FakeApi.config(null, null, null), THR, new HostChecks());
    }

    private static Signal find(Snapshot s, String id) {
        return s.signals().stream().filter(x -> x.id().equals(id)).findFirst()
                .orElseThrow(() -> new AssertionError("missing signal " + id + " in " + s.signals().stream().map(Signal::id).toList()));
    }

    @Test
    void healthyServerReportsEverySignalFamilyAndOverallOk() {
        Snapshot s = collector(fullServer()).collect();

        assertTrue(s.reachable());
        assertEquals(Status.OK, s.overall());
        assertEquals(20.0, find(s, "heap.usedPercent").value(), 0.001);
        assertEquals(25.0, find(s, "cpu.processPercent").value(), 0.001);
        assertEquals(40.0, find(s, "cpu.systemPercent").value(), 0.001);
        assertEquals(10.0, find(s, "fd.percent").value(), 0.001);
        assertEquals(75.0, find(s, "os.memUsedPercent").value(), 0.001);
        assertEquals(25.0, find(s, "executor.percent").value(), 0.001);
        assertEquals(20.0, find(s, "pool.jdbc/ds.usedPercent").value(), 0.001);
        assertEquals(12.0, find(s, "sessions.live").value(), 0.001);
        assertEquals(1.0, find(s, "health.ready").value(), 0.001);
        assertEquals(600_000.0, find(s, "uptime.ms").value(), 0.001);
        assertNotNull(find(s, "probe.firstResponseMs").value());
        assertNotNull(find(s, "collect.ms"));
    }

    @Test
    void highHeapRaisesWarnThenCritAndDrivesOverall() {
        FakeApi api = fullServer();
        api.mbean("java.lang:type=Memory", "HeapMemoryUsage", Map.of("used", 850 * MB, "max", 1000 * MB));
        assertEquals(Status.WARN, collector(api).collect().overall());

        api.mbean("java.lang:type=Memory", "HeapMemoryUsage", Map.of("used", 950 * MB, "max", 1000 * MB));
        Snapshot s = collector(api).collect();
        assertEquals(Status.CRIT, find(s, "heap.usedPercent").status());
        assertEquals(Status.CRIT, s.overall());
    }

    @Test
    void unreachableServerIsReportedWithReasonAndNoSignals() {
        FakeApi api = fullServer();
        api.failAll = new IOException("Liberty rejected the credentials (HTTP 401)");

        Snapshot s = collector(api).collect();

        assertFalse(s.reachable());
        assertEquals(Status.CRIT, s.overall());
        assertEquals("Liberty rejected the credentials (HTTP 401)", s.error());
        assertTrue(s.signals().isEmpty());
    }

    @Test
    void missingMonitorFeatureYieldsUnknownSignalsNotAFailedSnapshot() {
        FakeApi api = fullServer();
        api.mbeans.keySet().removeIf(n -> n.startsWith("WebSphere:"));

        Snapshot s = collector(api).collect();

        assertTrue(s.reachable());
        assertEquals(Status.UNKNOWN, find(s, "executor.percent").status());
        assertTrue(find(s, "executor.percent").detail().contains("monitor-1.0"));
        assertEquals(Status.UNKNOWN, find(s, "http.avgMs").status());
        assertEquals(20.0, find(s, "heap.usedPercent").value(), 0.001, "JVM signals still report");
        assertEquals(Status.OK, s.overall(), "UNKNOWN must not raise a false alarm");
    }

    @Test
    void oneFailingFamilyIsIsolated() {
        FakeApi api = fullServer();
        api.failMbean.put("java.lang:type=Threading", new IOException("boom"));

        Snapshot s = collector(api).collect();

        assertTrue(s.reachable());
        assertEquals(Status.UNKNOWN, find(s, "error.threads").status());
        assertEquals("boom", find(s, "error.threads").detail());
        assertEquals(20.0, find(s, "heap.usedPercent").value(), 0.001);
    }

    @Test
    void healthEndpointStatusIsMapped() {
        FakeApi api = fullServer();
        api.http.put("/health/ready", new FakeApi.HttpResult(503, "{}", 9));
        api.http.remove("/health/started"); // 404 = mpHealth not enabled

        Snapshot s = collector(api).collect();

        assertEquals(Status.CRIT, find(s, "health.ready").status());
        assertEquals(0.0, find(s, "health.ready").value(), 0.001);
        assertEquals(Status.UNKNOWN, find(s, "health.started").status());
        assertNull(find(s, "health.started").value());
        assertEquals(Status.CRIT, s.overall());
    }

    @Test
    void gcTimeUsesDeltaBetweenReadings() throws Exception {
        FakeApi api = fullServer();
        HealthCollector c = collector(api);
        c.collect();
        Thread.sleep(200);
        // 100 ms of extra GC while ~200 ms of wall time passed => roughly 50%
        api.mbean("java.lang:type=GarbageCollector,name=young", "CollectionCount", 11L, "CollectionTime", 3100L);

        Signal gc = find(c.collect(), "gc.percent");

        assertTrue(gc.value() > 20 && gc.value() < 90, "was " + gc.value());
        assertEquals(Status.CRIT, gc.status());
    }

    @Test
    void serverErrorPercentUsesDeltaAndFirstResponseResetsOnRestart() {
        FakeApi api = fullServer();
        HealthCollector c = new HealthCollector(api, FakeApi.config("https://app/ping", null, null), THR, new HostChecks());
        c.collect();

        api.mbean("WebSphere:type=HttpServerStats,name=ok", "Count", 190L, "Duration", 9_000_000_000L, "ResponseStatus", "200");
        api.mbean("WebSphere:type=HttpServerStats,name=bad", "Count", 10L, "Duration", 1_000_000_000L, "ResponseStatus", "500");
        Snapshot s = c.collect();
        assertEquals(10.0, find(s, "http.errorPercent").value(), 0.001, "10 of the 100 new requests failed");
        assertEquals(Status.CRIT, find(s, "http.errorPercent").status());
        assertEquals(50.0, find(s, "http.avgMs").value(), 0.001, "5s of new duration over 100 new requests");

        double first = find(s, "probe.firstResponseMs").value();
        api.probeResult = new FakeApi.HttpResult(200, "ok", 777);
        assertEquals(first, find(c.collect(), "probe.firstResponseMs").value(), 0.001, "kept while same JVM");
        api.mbean("java.lang:type=Runtime", "StartTime", 1_800_000_000_000L, "Uptime", 5_000L); // restarted
        assertEquals(777.0, find(c.collect(), "probe.firstResponseMs").value(), 0.001, "re-captured after restart");
    }

    @Test
    void appProbeFailureIsCriticalWithTheStatusCode() {
        FakeApi api = fullServer();
        api.probeResult = new FakeApi.HttpResult(500, "", 30);
        HealthCollector c = new HealthCollector(api, FakeApi.config("https://app/ping", null, null), THR, new HostChecks());

        Signal r = find(c.collect(), "probe.responseMs");

        assertEquals(Status.CRIT, r.status());
        assertTrue(r.detail().contains("HTTP 500"));
    }

    @Test
    void startupDurationComesFromMessagesLog() throws IOException {
        Path log = Files.createTempFile("messages", ".log");
        Files.writeString(log, "[11/26/26] CWWKF0011I: The defaultServer server is ready to run a smarter planet. The defaultServer server started in 7.967 seconds.\n");
        try {
            HealthCollector c = new HealthCollector(fullServer(), FakeApi.config(null, log.toString(), null), THR, new HostChecks());
            assertEquals(7967.0, find(c.collect(), "startup.durationMs").value(), 0.001);
        } finally {
            Files.deleteIfExists(log);
        }
    }

    @Test
    void startupDurationIsExplainedWhenNotConfigured() {
        Signal s = find(collector(fullServer()).collect(), "startup.durationMs");
        assertEquals(Status.UNKNOWN, s.status());
        assertTrue(s.detail().contains("liberty.messages-log"));
    }

    @Test
    void diskUsageIsCheckedForConfiguredPaths() {
        HealthCollector c = new HealthCollector(fullServer(),
                FakeApi.config(null, null, List.of(System.getProperty("java.io.tmpdir"), "/definitely/not/here")), THR, new HostChecks());
        Snapshot s = c.collect();

        Signal ok = s.signals().stream().filter(x -> x.id().startsWith("disk.") && x.value() != null).findFirst().orElseThrow();
        assertTrue(ok.value() >= 0 && ok.value() <= 100);
        Signal missing = find(s, "disk./definitely/not/here.percent");
        assertEquals(Status.UNKNOWN, missing.status());
    }

    @Test
    void diskIsUnknownWithoutConfiguredPaths() {
        Signal d = find(collector(fullServer()).collect(), "disk.percent");
        assertEquals(Status.UNKNOWN, d.status());
        assertTrue(d.detail().contains("liberty.disk-paths"));
    }

    /** Real Liberty sends every JMX number as a JSON string, e.g. {"value":"57401288"}. */
    @Test
    void numbersSentAsStringsAreReadLikeNumbers() {
        FakeApi api = fullServer();
        api.mbean("java.lang:type=Memory",
                "HeapMemoryUsage", Map.of("used", "200", "max", "1000"),
                "NonHeapMemoryUsage", Map.of("used", "90"));
        api.mbean("java.lang:type=Runtime", "StartTime", "1700000000000", "Uptime", "600000");

        Snapshot s = collector(api).collect();

        assertEquals(20.0, find(s, "heap.usedPercent").value(), 0.001);
        assertEquals(600_000.0, find(s, "uptime.ms").value(), 0.001);
    }

    @Test
    void serverInfoCarriesJvmOsAndHostWhenExposed() {
        FakeApi api = fullServer();
        api.mbean("java.lang:type=Runtime", "StartTime", 1_700_000_000_000L, "Uptime", 600_000L,
                "VmName", "OpenJDK 64-Bit Server VM", "VmVersion", "21.0.2+13");
        api.mbean("java.lang:type=OperatingSystem", "ProcessCpuLoad", 0.25, "CpuLoad", 0.40, "SystemLoadAverage", 1.5,
                "AvailableProcessors", 4, "OpenFileDescriptorCount", 100L, "MaxFileDescriptorCount", 1000L,
                "TotalMemorySize", 16000 * MB, "FreeMemorySize", 4000 * MB,
                "Name", "Linux", "Version", "5.14", "Arch", "amd64");

        Map<String, String> info = collector(api).collect().info();

        assertEquals("OpenJDK 64-Bit Server VM 21.0.2+13", info.get("jvm"));
        assertEquals("Linux 5.14 (amd64)", info.get("os"));
    }

    @Test
    void missingServerInfoIsLeftOutAndNeverFailsTheSnapshot() {
        Snapshot s = collector(fullServer()).collect(); // fake MBeans expose no VmName / OS Name

        assertTrue(s.reachable());
        assertFalse(s.info().containsKey("jvm"));
        assertFalse(s.info().containsKey("os"));
        assertEquals(Status.OK, s.overall());
    }
}
