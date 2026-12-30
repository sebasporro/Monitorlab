package com.ibm.demo.liberty.config;

import java.time.Duration;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Thread-safe mutable configuration that allows switching Liberty connection parameters
 * at runtime from the UI.
 */
public class MutableLibertyConfig implements LibertyConfig {

    private final LibertyConfig bootstrap;
    private final AtomicReference<ConnectionSettings> current;

    public MutableLibertyConfig(LibertyConfig bootstrap) {
        this.bootstrap = bootstrap;
        this.current = new AtomicReference<>(new ConnectionSettings(
                bootstrap.baseUrl(),
                bootstrap.user(),
                bootstrap.password().orElse(""),
                bootstrap.insecureTls(),
                bootstrap.appProbeUrl().orElse(""),
                bootstrap.messagesLog().orElse(""),
                bootstrap.diskPaths().orElse(Collections.emptyList())
        ));
    }

    /**
     * Settings for an additional server. Unlike {@link #update}, nothing is inherited from the
     * bootstrap server's credentials: a blank password stays blank.
     */
    public MutableLibertyConfig(LibertyConfig bootstrap, ConnectionSettings initial) {
        this.bootstrap = bootstrap;
        this.current = new AtomicReference<>(new ConnectionSettings(
                bootstrap.baseUrl(), bootstrap.user(), "", false, "", "", Collections.emptyList()));
        update(initial);
    }

    public void update(ConnectionSettings settings) {
        String pass = settings.password() != null && !settings.password().isEmpty()
                ? settings.password()
                : current.get().password();
        this.current.set(new ConnectionSettings(
                settings.baseUrl() != null && !settings.baseUrl().isBlank() ? settings.baseUrl().trim() : bootstrap.baseUrl(),
                settings.user() != null && !settings.user().isBlank() ? settings.user().trim() : bootstrap.user(),
                pass,
                settings.insecureTls(),
                settings.appProbeUrl() != null ? settings.appProbeUrl().trim() : "",
                settings.messagesLog() != null ? settings.messagesLog().trim() : "",
                settings.diskPaths() != null ? settings.diskPaths() : Collections.emptyList()
        ));
    }

    public ConnectionSettings currentSettings() {
        return current.get();
    }

    @Override
    public String baseUrl() {
        return current.get().baseUrl();
    }

    @Override
    public String user() {
        return current.get().user();
    }

    @Override
    public Optional<String> password() {
        String p = current.get().password();
        return p == null || p.isEmpty() ? Optional.empty() : Optional.of(p);
    }

    @Override
    public boolean insecureTls() {
        return current.get().insecureTls();
    }

    @Override
    public Duration sampleInterval() {
        return bootstrap.sampleInterval();
    }

    @Override
    public int historySize() {
        return bootstrap.historySize();
    }

    @Override
    public Optional<String> appProbeUrl() {
        String u = current.get().appProbeUrl();
        return u == null || u.isBlank() ? Optional.empty() : Optional.of(u);
    }

    @Override
    public Optional<String> messagesLog() {
        String m = current.get().messagesLog();
        return m == null || m.isBlank() ? Optional.empty() : Optional.of(m);
    }

    @Override
    public Optional<List<String>> diskPaths() {
        List<String> d = current.get().diskPaths();
        return d == null || d.isEmpty() ? Optional.empty() : Optional.of(d);
    }
}
