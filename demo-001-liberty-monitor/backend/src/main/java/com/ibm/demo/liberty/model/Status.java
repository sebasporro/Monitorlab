package com.ibm.demo.liberty.model;

/**
 * Severity of a signal. UNKNOWN means "could not be measured" and is neutral when combining:
 * it never hides a real problem and never raises a false alarm.
 */
public enum Status {
    OK, WARN, CRIT, UNKNOWN;

    /** Worst of two statuses by severity CRIT > WARN > OK; UNKNOWN only when both are UNKNOWN. */
    public static Status worst(Status a, Status b) {
        if (a == UNKNOWN) return b;
        if (b == UNKNOWN) return a;
        return a.ordinal() >= b.ordinal() ? a : b;
    }
}
