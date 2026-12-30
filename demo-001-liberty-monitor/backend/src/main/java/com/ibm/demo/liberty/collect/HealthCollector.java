package com.ibm.demo.liberty.collect;

import com.fasterxml.jackson.databind.JsonNode;
import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.client.LibertyApi.HttpResult;
import com.ibm.demo.liberty.config.LibertyConfig;
import com.ibm.demo.liberty.model.Category;
import com.ibm.demo.liberty.model.Signal;
import com.ibm.demo.liberty.model.Snapshot;
import com.ibm.demo.liberty.model.Status;

import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/**
 * Reads every health signal of one Liberty server. Each family is collected independently:
 * if one MBean is missing (e.g. {@code monitor-1.0} not enabled) its signals are UNKNOWN with the
 * reason, and everything else still reports. Only "cannot reach Liberty at all" makes the whole
 * snapshot unreachable.
 *
 * <p>Rate signals (GC %, error %, latency) are computed from the delta between two readings; on the
 * first reading they fall back to the cumulative value since server start.
 */
public class HealthCollector {

    static final String RUNTIME = "java.lang:type=Runtime";
    static final String MEMORY = "java.lang:type=Memory";
    static final String OS = "java.lang:type=OperatingSystem";
    static final String THREADING = "java.lang:type=Threading";

    private final LibertyApi api;
    private final LibertyConfig cfg;
    private final Thresholds thr;
    private final HostChecks host;

    // state for rate calculations (collect() is synchronized)
    private long prevAt;
    private double prevGcMs = Double.NaN;
    private double prevReq = Double.NaN;
    private double prevErr = Double.NaN;
    private double prevDurNs = Double.NaN;
    private Double lastStartTime;
    private Double firstResponseMs;
    private Map<String, String> infoCache; // JVM/OS/host never change while the same JVM runs

    public HealthCollector(LibertyApi api, LibertyConfig cfg, Thresholds thr, HostChecks host) {
        this.api = api;
        this.cfg = cfg;
        this.thr = thr;
        this.host = host;
    }

    public synchronized Snapshot collect() {
        long t0 = System.nanoTime();
        long now = System.currentTimeMillis();
        List<Signal> out = new ArrayList<>();

        // Reachability gate: the Runtime MBean is always present on a healthy Liberty.
        Map<String, JsonNode> rt;
        long jmxMs;
        try {
            long j0 = System.nanoTime();
            rt = api.attributes(RUNTIME, "StartTime", "Uptime");
            jmxMs = (System.nanoTime() - j0) / 1_000_000;
        } catch (IOException | RuntimeException e) {
            return Snapshot.unreachable(now, e.getMessage(), (System.nanoTime() - t0) / 1_000_000);
        }

        double uptimeMs = num(rt, "Uptime");
        double startTime = num(rt, "StartTime");
        if (lastStartTime != null && !Double.isNaN(startTime) && startTime != lastStartTime) {
            firstResponseMs = null; // server restarted: capture a new cold-start response
            infoCache = null;
            prevGcMs = prevReq = prevErr = prevDurNs = Double.NaN;
        }
        if (!Double.isNaN(startTime)) lastStartTime = startTime;

        out.add(sig("jmx.responseMs", "JMX response time", Category.AVAILABILITY, (double) jmxMs, "ms", "latency", "Time to read the Runtime MBean"));
        guard(out, "Availability", Category.AVAILABILITY, o -> availability(o));
        guard(out, "Startup", Category.STARTUP, o -> startup(o, uptimeMs, startTime));
        guard(out, "Memory", Category.MEMORY, this::memory);
        guard(out, "CPU", Category.CPU, this::cpu);
        guard(out, "GC", Category.MEMORY, o -> gc(o, uptimeMs, now));
        guard(out, "Threads", Category.THREADS, this::threads);
        guard(out, "Requests", Category.REQUESTS, this::requests);
        guard(out, "Connection pools", Category.POOLS, this::pools);
        guard(out, "Sessions", Category.SESSIONS, this::sessions);
        guard(out, "Disk", Category.DISK, this::disk);
        Map<String, String> info = info();

        prevAt = now;
        long collectMs = (System.nanoTime() - t0) / 1_000_000;
        out.add(sig("collect.ms", "Collection time", Category.AVAILABILITY, (double) collectMs, "ms", null, "Time to read all signals"));

        Status overall = Status.UNKNOWN;
        for (Signal s : out) overall = Status.worst(overall, s.status());
        return new Snapshot(now, overall == Status.UNKNOWN ? Status.OK : overall, true, null, out, collectMs, info);
    }

    /** Display-only server context. Best effort: anything that cannot be read is simply left out. */
    private Map<String, String> info() {
        if (infoCache != null) return infoCache;
        Map<String, String> m = new LinkedHashMap<>();
        try {
            Map<String, JsonNode> r = api.attributes(RUNTIME, "VmName", "VmVersion");
            String vm = text(r, "VmName"), ver = text(r, "VmVersion");
            if (vm != null) m.put("jvm", ver == null ? vm : vm + " " + ver);
        } catch (IOException | RuntimeException e) {
            // optional context
        }
        try {
            Map<String, JsonNode> r = api.attributes(OS, "Name", "Version", "Arch");
            String name = text(r, "Name"), ver = text(r, "Version"), arch = text(r, "Arch");
            if (name != null) m.put("os", name + (ver == null ? "" : " " + ver) + (arch == null ? "" : " (" + arch + ")"));
        } catch (IOException | RuntimeException e) {
            // optional context
        }
        try {
            String host = URI.create(cfg.baseUrl()).getHost();
            if (host != null) m.put("host", InetAddress.getByName(host).getHostAddress());
        } catch (IOException | RuntimeException e) {
            // optional context
        }
        Map<String, String> result = Map.copyOf(m);
        if (!result.isEmpty()) infoCache = result; // retry next poll while nothing could be read
        return result;
    }

    // ---------------------------------------------------------------- families

    private void availability(List<Signal> out) throws IOException {
        for (String probe : new String[] {"started", "live", "ready"}) {
            HttpResult r = api.get("/health/" + probe);
            Status st = r.ok() ? Status.OK : r.status() == 404 ? Status.UNKNOWN : Status.CRIT;
            String detail = r.status() == 404 ? "mpHealth feature not enabled" : "HTTP " + r.status();
            out.add(new Signal("health." + probe, "Health: " + probe, Category.AVAILABILITY,
                    r.status() == 404 ? null : (r.ok() ? 1.0 : 0.0), "up=1", st, detail));
        }
        // Response time: the application if configured, otherwise Liberty's own health endpoint.
        HttpResult r = cfg.appProbeUrl().isPresent() ? api.probe(cfg.appProbeUrl().get()) : api.get("/health/ready");
        String target = cfg.appProbeUrl().orElse("/health/ready");
        if (r.ok()) {
            if (firstResponseMs == null) firstResponseMs = (double) r.elapsedMs();
            out.add(sig("probe.responseMs", "Response time", Category.AVAILABILITY, (double) r.elapsedMs(), "ms", "latency", target));
            out.add(sig("probe.firstResponseMs", "First response after start", Category.STARTUP, firstResponseMs, "ms", "latency",
                    "First successful response seen by this monitor since the server (re)started; target " + target));
        } else {
            out.add(new Signal("probe.responseMs", "Response time", Category.AVAILABILITY, null, "ms", Status.CRIT,
                    "HTTP " + r.status() + " from " + target));
        }
    }

    private void startup(List<Signal> out, double uptimeMs, double startTime) {
        out.add(sig("uptime.ms", "Uptime", Category.STARTUP, uptimeMs, "ms", null, null));
        out.add(sig("startTime", "Started at", Category.STARTUP, startTime, "epoch", null, "JVM start time"));
        Double secs = cfg.messagesLog().map(host::startupSeconds).orElse(null);
        out.add(secs != null
                ? sig("startup.durationMs", "Server startup duration", Category.STARTUP, secs * 1000, "ms", null, "From messages.log (CWWKF0011I)")
                : Signal.unavailable("startup.durationMs", "Server startup duration", Category.STARTUP, "ms",
                        cfg.messagesLog().isPresent() ? "CWWKF0011I not found in " + cfg.messagesLog().get()
                                : "Set liberty.messages-log to read it from messages.log"));
    }

    private void memory(List<Signal> out) throws IOException {
        Map<String, JsonNode> m = api.attributes(MEMORY, "HeapMemoryUsage", "NonHeapMemoryUsage");
        JsonNode heap = m.get("HeapMemoryUsage");
        double used = heap == null ? Double.NaN : heap.path("used").asDouble(Double.NaN);
        double max = heap == null ? Double.NaN : heap.path("max").asDouble(Double.NaN);
        out.add(sig("heap.usedBytes", "Heap used", Category.MEMORY, used, "bytes", null, null));
        out.add(sig("heap.maxBytes", "Heap max", Category.MEMORY, max > 0 ? max : Double.NaN, "bytes", null, null));
        out.add(sig("heap.usedPercent", "Heap utilisation", Category.MEMORY, max > 0 ? used / max * 100 : Double.NaN, "%", "heap", null));
        JsonNode nh = m.get("NonHeapMemoryUsage");
        out.add(sig("nonheap.usedBytes", "Non-heap used", Category.MEMORY, nh == null ? Double.NaN : nh.path("used").asDouble(Double.NaN), "bytes", null, "Metaspace, code cache"));

        Map<String, JsonNode> o = api.attributes(OS, "TotalMemorySize", "FreeMemorySize", "TotalPhysicalMemorySize", "FreePhysicalMemorySize");
        double total = first(o, "TotalMemorySize", "TotalPhysicalMemorySize");
        double free = first(o, "FreeMemorySize", "FreePhysicalMemorySize");
        out.add(sig("os.memUsedPercent", "System memory used", Category.MEMORY, total > 0 ? (total - free) / total * 100 : Double.NaN, "%", null, "Host physical memory"));
    }

    private void gc(List<Signal> out, double uptimeMs, long now) throws IOException {
        double count = 0, ms = 0;
        List<String> names = api.queryNames("java.lang:type=GarbageCollector,*");
        for (String n : names) {
            Map<String, JsonNode> g = api.attributes(n, "CollectionCount", "CollectionTime");
            count += Math.max(0, num(g, "CollectionCount"));
            ms += Math.max(0, num(g, "CollectionTime"));
        }
        if (names.isEmpty()) {
            out.add(Signal.unavailable("gc.percent", "GC time", Category.MEMORY, "%", "No GarbageCollector MBeans"));
            return;
        }
        double pct;
        if (!Double.isNaN(prevGcMs) && now > prevAt) {
            pct = (ms - prevGcMs) / (now - prevAt) * 100;
        } else {
            pct = uptimeMs > 0 ? ms / uptimeMs * 100 : Double.NaN;
        }
        prevGcMs = ms;
        out.add(sig("gc.percent", "GC time", Category.MEMORY, Math.max(0, pct), "%", "gc", "Share of wall time spent in garbage collection"));
        out.add(sig("gc.count", "GC collections", Category.MEMORY, count, "count", null, "Since JVM start"));
    }

    private void cpu(List<Signal> out) throws IOException {
        Map<String, JsonNode> o = api.attributes(OS, "ProcessCpuLoad", "CpuLoad", "SystemCpuLoad", "SystemLoadAverage",
                "AvailableProcessors", "OpenFileDescriptorCount", "MaxFileDescriptorCount");
        double proc = num(o, "ProcessCpuLoad");
        double sys = first(o, "CpuLoad", "SystemCpuLoad");
        double cpus = num(o, "AvailableProcessors");
        double load = num(o, "SystemLoadAverage");
        out.add(sig("cpu.processPercent", "Process CPU", Category.CPU, proc >= 0 ? proc * 100 : Double.NaN, "%", "cpu", "Liberty JVM"));
        out.add(sig("cpu.systemPercent", "System CPU", Category.CPU, sys >= 0 ? sys * 100 : Double.NaN, "%", null, "Whole host"));
        out.add(sig("cpu.load1m", "Load average (1m)", Category.CPU, load >= 0 ? load : Double.NaN, "", null, cpus > 0 ? (int) cpus + " CPUs" : null));
        double open = num(o, "OpenFileDescriptorCount"), max = num(o, "MaxFileDescriptorCount");
        out.add(max > 0
                ? sig("fd.percent", "File descriptors used", Category.CPU, open / max * 100, "%", "fd", (long) open + " of " + (long) max)
                : Signal.unavailable("fd.percent", "File descriptors used", Category.CPU, "%", "Not exposed on this platform"));
    }

    private void threads(List<Signal> out) throws IOException {
        Map<String, JsonNode> t = api.attributes(THREADING, "ThreadCount", "PeakThreadCount");
        out.add(sig("threads.count", "JVM threads", Category.THREADS, num(t, "ThreadCount"), "count", null, "Peak " + (long) num(t, "PeakThreadCount")));

        List<String> pools = api.queryNames("WebSphere:type=ThreadPoolStats,*");
        if (pools.isEmpty()) {
            out.add(Signal.unavailable("executor.percent", "Executor utilisation", Category.THREADS, "%", "Enable monitor-1.0 to read ThreadPoolStats"));
            return;
        }
        Map<String, JsonNode> p = api.attributes(pools.get(0), "ActiveThreads", "PoolSize");
        double active = num(p, "ActiveThreads"), size = num(p, "PoolSize");
        out.add(sig("executor.active", "Executor active threads", Category.THREADS, active, "count", null, null));
        out.add(sig("executor.percent", "Executor utilisation", Category.THREADS, size > 0 ? active / size * 100 : Double.NaN, "%", "executor", "Active of current pool size"));
    }

    private void requests(List<Signal> out) throws IOException {
        List<String> names = api.queryNames("WebSphere:type=HttpServerStats,*");
        if (names.isEmpty()) {
            out.add(Signal.unavailable("http.avgMs", "Avg request time", Category.REQUESTS, "ms", "Enable monitor-1.0 (HttpServerStats)"));
        } else {
            double req = 0, err = 0, dur = 0;
            for (String n : names) {
                Map<String, JsonNode> h = api.attributes(n, "Count", "Duration", "ResponseStatus");
                double c = Math.max(0, num(h, "Count"));
                req += c;
                dur += Math.max(0, num(h, "Duration"));
                JsonNode st = h.get("ResponseStatus");
                if (st != null && st.asText().startsWith("5")) err += c;
            }
            boolean delta = !Double.isNaN(prevReq) && req >= prevReq;
            double dReq = delta ? req - prevReq : req, dErr = delta ? err - prevErr : err, dDur = delta ? dur - prevDurNs : dur;
            prevReq = req; prevErr = err; prevDurNs = dur;
            out.add(sig("http.requests", "Requests", Category.REQUESTS, req, "count", null, "Since server start"));
            out.add(sig("http.errorPercent", "Server errors (5xx)", Category.REQUESTS, dReq > 0 ? dErr / dReq * 100 : 0.0, "%", "errors", delta ? "Since previous reading" : "Since server start"));
            out.add(sig("http.avgMs", "Avg request time", Category.REQUESTS, dReq > 0 ? dDur / dReq / 1_000_000 : 0.0, "ms", "latency", delta ? "Since previous reading" : "Since server start"));
        }
        List<String> rt = api.queryNames("WebSphere:type=RequestTimingStats,*");
        if (rt.isEmpty()) {
            out.add(Signal.unavailable("requests.slow", "Slow requests", Category.REQUESTS, "count", "Enable requestTiming-1.0 to read RequestTimingStats"));
            return;
        }
        double active = 0, slow = 0, hung = 0;
        for (String n : rt) {
            Map<String, JsonNode> r = api.attributes(n, "ActiveRequestCount", "SlowRequestCount", "HungRequestCount");
            active += Math.max(0, num(r, "ActiveRequestCount"));
            slow += Math.max(0, num(r, "SlowRequestCount"));
            hung += Math.max(0, num(r, "HungRequestCount"));
        }
        out.add(sig("requests.active", "Requests in flight", Category.REQUESTS, active, "count", null, null));
        out.add(new Signal("requests.slow", "Slow requests", Category.REQUESTS, slow, "count", slow > 0 ? Status.WARN : Status.OK, "Currently running and slow"));
        out.add(new Signal("requests.hung", "Hung requests", Category.REQUESTS, hung, "count", hung > 0 ? Status.CRIT : Status.OK, "Currently running and hung"));
    }

    private void pools(List<Signal> out) throws IOException {
        List<String> names = api.queryNames("WebSphere:type=ConnectionPoolStats,*");
        if (names.isEmpty()) {
            out.add(Signal.unavailable("pool.none", "Connection pools", Category.POOLS, "", "No data sources or enable monitor-1.0"));
            return;
        }
        for (String n : names) {
            String id = poolName(n);
            Map<String, JsonNode> p = api.attributes(n, "ManagedConnectionCount", "FreeConnectionCount", "WaitTime");
            double managed = num(p, "ManagedConnectionCount"), free = num(p, "FreeConnectionCount");
            out.add(sig("pool." + id + ".usedPercent", id + ": in use", Category.POOLS,
                    managed > 0 ? (managed - free) / managed * 100 : Double.NaN, "%", "poolused", "Managed connections not free"));
            out.add(sig("pool." + id + ".waitMs", id + ": avg wait", Category.POOLS, num(p, "WaitTime"), "ms", "poolwait", "Time to get a connection"));
        }
    }

    private void sessions(List<Signal> out) throws IOException {
        List<String> names = api.queryNames("WebSphere:type=SessionStats,*");
        if (names.isEmpty()) {
            out.add(Signal.unavailable("sessions.live", "Sessions", Category.SESSIONS, "count", "No web apps with sessions or enable sessionMonitoring"));
            return;
        }
        double active = 0, live = 0;
        for (String n : names) {
            Map<String, JsonNode> s = api.attributes(n, "ActiveCount", "LiveCount");
            active += Math.max(0, num(s, "ActiveCount"));
            live += Math.max(0, num(s, "LiveCount"));
        }
        out.add(sig("sessions.active", "Active sessions", Category.SESSIONS, active, "count", null, null));
        out.add(sig("sessions.live", "Live sessions", Category.SESSIONS, live, "count", null, "Cached in memory"));
    }

    private void disk(List<Signal> out) {
        List<String> paths = cfg.diskPaths().orElse(List.of());
        if (paths.isEmpty()) {
            out.add(Signal.unavailable("disk.percent", "Disk used", Category.DISK, "%", "Set liberty.disk-paths (the monitor must see the Liberty host's disks)"));
            return;
        }
        for (String p : paths) {
            HostChecks.Disk d = host.disk(p.trim());
            out.add(d == null
                    ? Signal.unavailable("disk." + p + ".percent", "Disk used: " + p, Category.DISK, "%", "Path not found or not readable")
                    : sig("disk." + p + ".percent", "Disk used: " + p, Category.DISK, d.usedPercent(), "%", "disk",
                            HostChecks.human(d.freeBytes()) + " free of " + HostChecks.human(d.totalBytes())));
        }
    }

    // ---------------------------------------------------------------- helpers

    /** Runs one family; an exception becomes UNKNOWN placeholder signals instead of failing the snapshot. */
    private void guard(List<Signal> out, String family, Category cat, Collector c) {
        List<Signal> mine = new ArrayList<>();
        try {
            c.collect(mine);
        } catch (IOException | RuntimeException e) {
            mine.add(Signal.unavailable("error." + family.toLowerCase().replace(' ', '-'), family, cat, "", e.getMessage()));
        }
        out.addAll(mine);
    }

    @FunctionalInterface
    private interface Collector {
        void collect(List<Signal> out) throws IOException;
    }

    private Signal sig(String id, String label, Category cat, Double v, String unit, String key, String detail) {
        Double value = v == null || v.isNaN() || v.isInfinite() ? null : v;
        Status st = value == null ? Status.UNKNOWN : key == null ? Status.OK : thr.eval(key, value);
        return new Signal(id, label, cat, value, unit, st, value == null && detail == null ? "Not reported by this server" : detail);
    }

    /** Numeric attribute, or NaN. Liberty's JMX REST connector sends numbers as strings ("57401288"). */
    static double num(Map<String, JsonNode> m, String key) {
        JsonNode n = m.get(key);
        if (n == null) return Double.NaN;
        if (n.isNumber()) return n.asDouble();
        if (n.isTextual()) {
            try {
                return Double.parseDouble(n.asText().trim());
            } catch (NumberFormatException e) {
                return Double.NaN;
            }
        }
        return Double.NaN;
    }

    /** Non-blank text attribute, or null. */
    static String text(Map<String, JsonNode> m, String key) {
        JsonNode n = m.get(key);
        if (n == null || n.isNull() || n.asText().isBlank()) return null;
        return n.asText().trim();
    }

    static double first(Map<String, JsonNode> m, String... keys) {
        for (String k : keys) {
            double v = num(m, k);
            if (!Double.isNaN(v)) return v;
        }
        return Double.NaN;
    }

    static String poolName(String objectName) {
        int i = objectName.indexOf("name=");
        return i < 0 ? objectName : objectName.substring(i + 5);
    }
}
