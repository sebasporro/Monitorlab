package com.ibm.demo.liberty.model;

import java.util.List;
import java.util.Map;

/**
 * A full reading of the server at one instant.
 *
 * @param timestamp   epoch millis when the reading finished
 * @param overall     worst status across all signals (DOWN is reported through {@code reachable})
 * @param reachable   false when Liberty could not be contacted at all
 * @param error       why the server is unreachable, null otherwise
 * @param signals     every signal, grouped by category on the client
 * @param collectMs   how long the whole collection took (a signal of its own in the dashboard)
 * @param info        optional server context for display: "jvm", "os" and "host" (IP); keys may be absent
 */
public record Snapshot(long timestamp, Status overall, boolean reachable, String error,
                       List<Signal> signals, long collectMs, Map<String, String> info) {

    public static Snapshot unreachable(long timestamp, String error, long collectMs) {
        return new Snapshot(timestamp, Status.CRIT, false, error, List.of(), collectMs, Map.of());
    }
}
