package com.ibm.demo.liberty.config;

import java.util.List;

/** Body of "add server" / "test new server": a display name plus the same fields as {@link ConnectionSettings}. */
public record ServerRequest(
        String name,
        String baseUrl,
        String user,
        String password,
        boolean insecureTls,
        String appProbeUrl,
        String messagesLog,
        List<String> diskPaths
) {
    public ConnectionSettings toSettings() {
        return new ConnectionSettings(baseUrl, user, password, insecureTls, appProbeUrl, messagesLog, diskPaths);
    }
}
