package com.ibm.demo.liberty.model;

/**
 * One measured health signal.
 *
 * @param id       stable machine id, e.g. "heap.usedPercent"
 * @param label    human label
 * @param category dashboard section
 * @param value    numeric value, or null when the signal could not be measured
 * @param unit     "%", "bytes", "ms", "count", "" ...
 * @param status   evaluated against thresholds; UNKNOWN when value is null
 * @param detail   optional context (why unavailable, which pool, which path)
 */
public record Signal(String id, String label, Category category, Double value, String unit,
                     Status status, String detail) {

    public static Signal unavailable(String id, String label, Category category, String unit, String why) {
        return new Signal(id, label, category, null, unit, Status.UNKNOWN, why);
    }
}
