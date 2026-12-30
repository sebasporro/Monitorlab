package com.ibm.demo.liberty.collect;

import com.ibm.demo.liberty.model.Status;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.Config;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * Warn / critical levels per signal family. Higher is worse for every key.
 * Override any level with {@code monitor.thresholds.<key>.warn|crit}.
 */
@ApplicationScoped
public class Thresholds {

    record Level(double warn, double crit) { }

    private static final Map<String, Level> DEFAULTS = Map.of(
            "heap", new Level(80, 90),        // % of max heap
            "cpu", new Level(80, 95),         // % process CPU
            "disk", new Level(85, 95),        // % used
            "executor", new Level(80, 95),    // % of Default Executor threads active
            "gc", new Level(10, 25),          // % of wall time spent in garbage collection
            "errors", new Level(1, 5),        // % of HTTP responses that are 5xx
            "latency", new Level(500, 2000),  // ms
            "poolwait", new Level(100, 500),  // ms average wait for a pooled connection
            "fd", new Level(70, 90),          // % of file descriptors in use
            "poolused", new Level(80, 95));   // % of a connection pool in use

    private final Map<String, Level> levels = new HashMap<>(DEFAULTS);

    @Inject
    public Thresholds(Config config) {
        this(key -> config.getOptionalValue(key, Double.class));
    }

    Thresholds(Function<String, Optional<Double>> lookup) {
        for (Map.Entry<String, Level> e : DEFAULTS.entrySet()) {
            String k = e.getKey();
            double warn = lookup.apply("monitor.thresholds." + k + ".warn").orElse(e.getValue().warn());
            double crit = lookup.apply("monitor.thresholds." + k + ".crit").orElse(e.getValue().crit());
            levels.put(k, new Level(warn, crit));
        }
    }

    /** Status of a measured value; UNKNOWN when it could not be measured. */
    public Status eval(String key, Double value) {
        if (value == null || value.isNaN()) return Status.UNKNOWN;
        Level l = levels.get(key);
        if (l == null) return Status.OK;
        if (value >= l.crit()) return Status.CRIT;
        if (value >= l.warn()) return Status.WARN;
        return Status.OK;
    }
}
