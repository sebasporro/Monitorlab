package com.ibm.demo.liberty.collect;

import com.ibm.demo.liberty.model.Status;
import org.junit.jupiter.api.Test;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class ThresholdsAndHostChecksTest {

    @Test
    void defaultsClassifyWarnAndCritAtTheBoundaries() {
        Thresholds t = new Thresholds(k -> Optional.empty());

        assertEquals(Status.OK, t.eval("heap", 79.9));
        assertEquals(Status.WARN, t.eval("heap", 80.0));
        assertEquals(Status.CRIT, t.eval("heap", 90.0));
    }

    @Test
    void overridesApplyPerKey() {
        Map<String, Double> cfg = Map.of("monitor.thresholds.heap.warn", 50.0, "monitor.thresholds.heap.crit", 60.0);
        Thresholds t = new Thresholds(k -> Optional.ofNullable(cfg.get(k)));

        assertEquals(Status.WARN, t.eval("heap", 55.0));
        assertEquals(Status.CRIT, t.eval("heap", 61.0));
        assertEquals(Status.OK, t.eval("cpu", 70.0), "other keys keep their defaults");
    }

    @Test
    void missingOrInvalidValueIsUnknown() {
        Thresholds t = new Thresholds(k -> Optional.empty());

        assertEquals(Status.UNKNOWN, t.eval("heap", null));
        assertEquals(Status.UNKNOWN, t.eval("heap", Double.NaN));
    }

    @Test
    void worstIgnoresUnknownAndPicksMostSevere() {
        assertEquals(Status.OK, Status.worst(Status.UNKNOWN, Status.OK));
        assertEquals(Status.CRIT, Status.worst(Status.WARN, Status.CRIT));
        assertEquals(Status.WARN, Status.worst(Status.UNKNOWN, Status.WARN));
        assertEquals(Status.UNKNOWN, Status.worst(Status.UNKNOWN, Status.UNKNOWN));
    }

    @Test
    void startupSecondsTakesTheLastCwwkf0011iAndAcceptsDecimalComma() {
        String log = "CWWKF0011I: The a server is ready to run a smarter planet. The a server started in 12.5 seconds.\n"
                + "noise\nCWWKF0011I: The a server is ready. The a server started in 3,25 seconds.\n";

        assertEquals(3.25, HostChecks.parseStartupSeconds(log), 0.0001);
        assertNull(HostChecks.parseStartupSeconds("nothing here"));
    }

    @Test
    void diskOfMissingPathIsNull() {
        assertNull(new HostChecks().disk("/definitely/not/here"));
    }

    @Test
    void humanBytes() {
        assertEquals("1.5 KB", HostChecks.human(1536));
        assertEquals("2.0 GB", HostChecks.human(2L * 1024 * 1024 * 1024));
    }
}
