package com.ibm.demo.liberty.config;

import java.util.List;

public record ConnectionSettings(
        String baseUrl,
        String user,
        String password,
        boolean insecureTls,
        String appProbeUrl,
        String messagesLog,
        List<String> diskPaths
) {}
