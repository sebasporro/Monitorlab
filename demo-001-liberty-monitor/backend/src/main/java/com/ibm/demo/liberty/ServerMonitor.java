package com.ibm.demo.liberty;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ibm.demo.liberty.client.LibertyApi;
import com.ibm.demo.liberty.client.LibertyRestClient;
import com.ibm.demo.liberty.collect.ApplicationsCollector;
import com.ibm.demo.liberty.collect.HealthCollector;
import com.ibm.demo.liberty.collect.HostChecks;
import com.ibm.demo.liberty.collect.Thresholds;
import com.ibm.demo.liberty.config.ConnectionSettings;
import com.ibm.demo.liberty.config.MutableLibertyConfig;
import com.ibm.demo.liberty.model.ApplicationsReport;
import com.ibm.demo.liberty.model.ServerSummary;
import com.ibm.demo.liberty.model.Signal;
import com.ibm.demo.liberty.model.Snapshot;
import com.ibm.demo.liberty.model.Status;
import org.jboss.logging.Logger;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;

/** Everything that belongs to ONE monitored Liberty server: its connection, collector, latest reading and history. */
public class ServerMonitor {

    private static final Logger LOG = Logger.getLogger(ServerMonitor.class);

    private final String id;
    private final MutableLibertyConfig cfg;
    private final Thresholds thresholds;
    private final ObjectMapper mapper;
    private volatile String name;
    private HealthCollector collector;
    private ApplicationsCollector applicationsCollector;
    private final Deque<Snapshot> history = new ArrayDeque<>();
    private Snapshot latest;

    public ServerMonitor(String id, String name, MutableLibertyConfig cfg, Thresholds thresholds, ObjectMapper mapper) {
        this.id = id;
        this.name = name;
        this.cfg = cfg;
        this.thresholds = thresholds;
        this.mapper = mapper;
        rebuildCollector();
    }

    public String id() {
        return id;
    }

    public String name() {
        return name;
    }

    public MutableLibertyConfig config() {
        return cfg;
    }

    private synchronized void rebuildCollector() {
        LibertyApi api = new LibertyRestClient(cfg, mapper);
        this.collector = new HealthCollector(api, cfg, thresholds, new HostChecks());
        this.applicationsCollector = new ApplicationsCollector(api);
    }

    /** Applications deployed on this server, read on demand (not part of the 5 s sampling). */
    public ApplicationsReport applications() {
        ApplicationsCollector c;
        synchronized (this) {
            c = applicationsCollector;
        }
        try {
            return c.collect();
        } catch (RuntimeException e) {
            return ApplicationsReport.unavailable(String.valueOf(e.getMessage()));
        }
    }

    /** Switches this server's connection; history of the previous target is discarded. */
    public void updateConnection(ConnectionSettings settings) {
        synchronized (this) {
            cfg.update(settings);
            rebuildCollector();
            history.clear();
            latest = null;
            LOG.infof("Server %s now points at %s (user: %s)", id, cfg.baseUrl(), cfg.user());
        }
        sample(); // outside the lock: a slow Liberty must not block readers of this server
    }

    public void sample() {
        HealthCollector c;
        synchronized (this) {
            c = collector;
        }
        Snapshot s;
        try {
            s = c.collect();
        } catch (RuntimeException e) {
            LOG.warnf("Collection failed for %s: %s", id, e.getMessage());
            s = Snapshot.unreachable(System.currentTimeMillis(), String.valueOf(e.getMessage()), 0);
        }
        if (!s.reachable()) {
            LOG.warnf("Liberty %s (%s) unreachable: %s", id, cfg.baseUrl(), s.error());
        }
        record(s, c);
    }

    private synchronized void record(Snapshot s, HealthCollector from) {
        if (from != collector) {
            return; // connection was switched while this reading was in flight: it belongs to the old target
        }
        latest = s;
        if (s.reachable()) {
            history.addLast(s);
            while (history.size() > cfg.historySize()) {
                history.removeFirst();
            }
        }
    }

    public synchronized Snapshot latest() {
        return latest;
    }

    public synchronized List<Snapshot> history() {
        return new ArrayList<>(history);
    }

    /** Compact view for the home page tile. */
    public synchronized ServerSummary summary() {
        Snapshot s = latest;
        if (s == null) {
            return new ServerSummary(id, name, cfg.baseUrl(), Status.UNKNOWN, false, null, 0, 0, 0, 0, Map.of());
        }
        if (!s.reachable()) {
            return new ServerSummary(id, name, cfg.baseUrl(), Status.CRIT, false, s.error(), s.timestamp(), 0, 0, 0, Map.of());
        }
        int warn = 0;
        int crit = 0;
        for (Signal sig : s.signals()) {
            if (sig.status() == Status.WARN) warn++;
            else if (sig.status() == Status.CRIT) crit++;
        }
        Status overall = s.overall() == null ? Status.OK : s.overall();
        return new ServerSummary(id, name, cfg.baseUrl(), overall, true, null, s.timestamp(),
                s.signals().size(), warn, crit, s.info() == null ? Map.of() : s.info());
    }
}
