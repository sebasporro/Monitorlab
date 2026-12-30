package com.ibm.demo.liberty.model;

import java.util.Map;

/**
 * One tile on the home page: identity of a monitored Liberty server plus its latest health in brief.
 *
 * @param status     CRIT when unreachable, UNKNOWN until the first reading arrives, otherwise the worst signal status
 * @param reachable  false when Liberty could not be contacted (or has not been sampled yet)
 * @param error      why the server is unreachable, null otherwise
 * @param timestamp  epoch millis of the latest reading, 0 when none yet
 * @param info       optional "jvm", "os" and "host" context from the latest reading
 */
public record ServerSummary(String id, String name, String baseUrl, Status status, boolean reachable,
                            String error, long timestamp, int signalCount, int warnCount, int critCount,
                            Map<String, String> info) {
}
