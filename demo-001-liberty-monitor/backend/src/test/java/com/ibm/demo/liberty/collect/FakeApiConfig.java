package com.ibm.demo.liberty.collect;

import com.ibm.demo.liberty.config.LibertyConfig;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/** Minimal LibertyConfig for tests that only care about URL and credentials. */
public final class FakeApiConfig {

    private FakeApiConfig() { }

    public static LibertyConfig of(String baseUrl, String user, String password) {
        return new LibertyConfig() {
            public String baseUrl() { return baseUrl; }
            public String user() { return user; }
            public Optional<String> password() { return password.isEmpty() ? Optional.empty() : Optional.of(password); }
            public boolean insecureTls() { return false; }
            public Duration sampleInterval() { return Duration.ofSeconds(5); }
            public int historySize() { return 60; }
            public Optional<String> appProbeUrl() { return Optional.empty(); }
            public Optional<String> messagesLog() { return Optional.empty(); }
            public Optional<List<String>> diskPaths() { return Optional.empty(); }
        };
    }
}
