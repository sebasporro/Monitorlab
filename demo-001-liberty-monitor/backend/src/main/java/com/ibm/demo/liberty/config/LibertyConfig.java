package com.ibm.demo.liberty.config;

import io.smallrye.config.ConfigMapping;
import io.smallrye.config.WithDefault;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

/** All {@code liberty.*} settings. See application.properties for the documented list. */
@ConfigMapping(prefix = "liberty")
public interface LibertyConfig {

    @WithDefault("https://localhost:9443")
    String baseUrl();

    @WithDefault("monitor")
    String user();

    Optional<String> password();

    @WithDefault("false")
    boolean insecureTls();

    @WithDefault("5s")
    Duration sampleInterval();

    @WithDefault("60")
    int historySize();

    /** Optional URL of the monitored application; its response time becomes a signal. */
    Optional<String> appProbeUrl();

    /** Optional path to Liberty's messages.log; used to read the server's own startup time (CWWKF0011I). */
    Optional<String> messagesLog();

    /** Optional filesystem paths (Liberty install, logs, applications) whose free space is checked. */
    Optional<List<String>> diskPaths();
}
