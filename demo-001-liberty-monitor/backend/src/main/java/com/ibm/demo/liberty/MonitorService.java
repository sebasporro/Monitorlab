package com.ibm.demo.liberty;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.client.LibertyRestClient;
import com.ibm.demo.liberty.collect.Thresholds;
import com.ibm.demo.liberty.config.ConnectionSettings;
import com.ibm.demo.liberty.config.LibertyConfig;
import com.ibm.demo.liberty.config.MutableLibertyConfig;
import com.ibm.demo.liberty.model.ServerSummary;
import io.quarkus.runtime.StartupEvent;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import org.jboss.logging.Logger;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Executors;

/**
 * Registry of monitored Liberty servers. The server configured at startup (liberty.*) is always the
 * first entry; more can be added and removed at runtime from the home page. Every server is sampled on
 * the same schedule, in parallel, so one unreachable server never delays the others.
 *
 * <p>Servers added at runtime live in memory only: they are gone after a restart (credentials are
 * deliberately never written to disk).
 */
@ApplicationScoped
public class MonitorService {

    private static final Logger LOG = Logger.getLogger(MonitorService.class);

    /** Upper bound so the registry (and the sampling fan-out) cannot grow without limit. */
    static final int MAX_SERVERS = 25;

    /** Thrown by {@link #add} when the registry is full. */
    public static class LimitReachedException extends RuntimeException {
        LimitReachedException(String message) {
            super(message);
        }
    }

    private final LibertyConfig bootstrap;
    private final Thresholds thresholds;
    private final ObjectMapper mapper;
    private final Map<String, ServerMonitor> servers = new LinkedHashMap<>(); // insertion order = tile order

    public MonitorService(MutableLibertyConfig cfg, LibertyConfig bootstrap, Thresholds thresholds, ObjectMapper mapper) {
        this.bootstrap = bootstrap;
        this.thresholds = thresholds;
        this.mapper = mapper;
        ServerMonitor first = new ServerMonitor("default", defaultName(cfg.baseUrl()), cfg, thresholds, mapper);
        servers.put(first.id(), first);
    }

    void onStart(@Observes StartupEvent ev) {
        sampleAll(); // first reading available immediately
        LOG.infof("Monitoring %d Liberty server(s)", list().size());
    }

    @Scheduled(every = "{liberty.sample-interval}", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
    void sampleAll() {
        List<ServerMonitor> all = list();
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            all.forEach(m -> pool.submit(m::sample));
        } // close() waits for every sample to finish
    }

    public synchronized List<ServerMonitor> list() {
        return new ArrayList<>(servers.values());
    }

    public List<ServerSummary> summaries() {
        return list().stream().map(ServerMonitor::summary).toList();
    }

    /** The server with this id, or the first one when {@code id} is null/blank. Null when none matches. */
    public synchronized ServerMonitor find(String id) {
        if (id == null || id.isBlank()) {
            return servers.values().stream().findFirst().orElse(null);
        }
        return servers.get(id);
    }

    /**
     * Registers a new server and starts reading it in the background (the call does not wait for Liberty).
     * Nothing is inherited from the startup server, in particular not its password.
     *
     * @throws LimitReachedException when {@link #MAX_SERVERS} is reached
     */
    public ServerMonitor add(String name, ConnectionSettings settings) {
        MutableLibertyConfig cfg = new MutableLibertyConfig(bootstrap, settings);
        ServerMonitor m;
        synchronized (this) {
            if (servers.size() >= MAX_SERVERS) {
                throw new LimitReachedException("At most " + MAX_SERVERS + " servers can be monitored");
            }
            String label = name == null || name.isBlank() ? defaultName(cfg.baseUrl()) : name.trim();
            m = new ServerMonitor(UUID.randomUUID().toString().substring(0, 8), label, cfg, thresholds, mapper);
            servers.put(m.id(), m);
        }
        LOG.infof("Added server %s (%s) at %s", m.id(), m.name(), cfg.baseUrl());
        Thread.startVirtualThread(m::sample);
        return m;
    }

    /** @return true when a server with this id existed and was removed */
    public synchronized boolean remove(String id) {
        boolean removed = servers.remove(id) != null;
        if (removed) {
            LOG.infof("Removed server %s", id);
        }
        return removed;
    }

    /** Tests a connection without registering it. Credentials are NOT inherited from any monitored server. */
    public LibertyApi.HttpResult testNewConnection(ConnectionSettings settings) throws Exception {
        return new LibertyRestClient(new MutableLibertyConfig(bootstrap, settings), mapper).get("/health/ready");
    }

    /** Tests changed settings of an existing server (a blank password keeps that server's current one). */
    public LibertyApi.HttpResult testConnection(ServerMonitor target, ConnectionSettings settings) throws Exception {
        MutableLibertyConfig testCfg = new MutableLibertyConfig(target.config());
        testCfg.update(settings);
        return new LibertyRestClient(testCfg, mapper).get("/health/ready");
    }

    private static String defaultName(String baseUrl) {
        String s = baseUrl == null ? "" : baseUrl.replaceFirst("^[a-zA-Z][a-zA-Z0-9+.-]*://", "");
        int slash = s.indexOf('/');
        if (slash >= 0) s = s.substring(0, slash);
        return s.isBlank() ? "Liberty server" : s;
    }
}
