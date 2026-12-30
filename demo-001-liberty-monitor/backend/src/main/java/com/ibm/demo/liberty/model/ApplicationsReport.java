package com.ibm.demo.liberty.model;

import java.util.List;

/**
 * Applications deployed on one Liberty server.
 *
 * @param available false when the list could not be read; {@code reason} then says why
 * @param reason    why the list is not available, null otherwise
 * @param timestamp epoch millis of the reading
 * @param apps      deployed applications, sorted by name
 */
public record ApplicationsReport(boolean available, String reason, long timestamp, List<AppInfo> apps) {

    public static ApplicationsReport unavailable(String reason) {
        return new ApplicationsReport(false, reason, System.currentTimeMillis(), List.of());
    }
}
