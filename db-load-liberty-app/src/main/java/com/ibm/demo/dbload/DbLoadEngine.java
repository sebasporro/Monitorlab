package com.ibm.demo.dbload;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

public class DbLoadEngine {

    private final DbMetrics metrics = new DbMetrics();
    private final AtomicBoolean running = new AtomicBoolean(false);
    private volatile DbLoadConfig activeConfig = DbLoadConfig.defaultConfig();
    private ExecutorService workerPool = null;
    private ScheduledExecutorService ticker = null;
    private volatile long rowCount = 0;
    private volatile long startTimeMillis = 0;

    public synchronized void start() {
        if (ticker == null || ticker.isShutdown()) {
            ticker = Executors.newSingleThreadScheduledExecutor(r -> {
                Thread t = new Thread(r, "DbLoadEngine-Ticker");
                t.setDaemon(true);
                return t;
            });
            ticker.scheduleAtFixedRate(this::tick, 1, 1, TimeUnit.SECONDS);
        }
    }

    private void tick() {
        metrics.calculateDeltas();
        if (running.get() && activeConfig != null) {
            try (Connection conn = DbManager.createConnection(
                    activeConfig.getDbUrl(), activeConfig.getDbUser(), activeConfig.getDbPassword())) {
                this.rowCount = DbManager.countRows(conn);
            } catch (Exception ignored) {
            }
        }
    }

    public synchronized void startLoad(DbLoadConfig config) throws SQLException {
        if (running.get()) {
            stopLoad();
        }

        this.activeConfig = config;
        metrics.log("Initializing schema on " + config.getDbUrl());

        // Test connection & init schema
        try (Connection conn = DbManager.createConnection(config.getDbUrl(), config.getDbUser(), config.getDbPassword())) {
            DbManager.initSchema(conn);
            this.rowCount = DbManager.countRows(conn);
            metrics.log("Schema verified. Existing row count: " + this.rowCount);
        }

        running.set(true);
        startTimeMillis = System.currentTimeMillis();
        int concurrency = config.getConcurrency();
        metrics.log("Spawning " + concurrency + " concurrent DB worker threads (Read ratio: "
                + config.getReadRatioPercent() + "%, Batch size: " + config.getBatchSize()
                + ", Delay: " + config.getDelayMs() + "ms)...");

        workerPool = Executors.newFixedThreadPool(concurrency, r -> {
            Thread t = new Thread(r);
            t.setDaemon(true);
            return t;
        });

        for (int i = 1; i <= concurrency; i++) {
            workerPool.submit(new DbWorker(i, config, metrics, running));
        }
    }

    public synchronized void stopLoad() {
        if (!running.get()) {
            return;
        }
        running.set(false);
        metrics.log("Stopping all DB worker threads...");

        if (workerPool != null) {
            workerPool.shutdownNow();
            try {
                if (!workerPool.awaitTermination(2, TimeUnit.SECONDS)) {
                    workerPool.shutdownNow();
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            workerPool = null;
        }

        metrics.calculateDeltas();
        metrics.log("All DB workers stopped.");
    }

    public synchronized void resetMetrics() {
        metrics.reset();
        startTimeMillis = running.get() ? System.currentTimeMillis() : 0;
    }

    public synchronized void truncateTable() throws SQLException {
        if (activeConfig != null) {
            try (Connection conn = DbManager.createConnection(
                    activeConfig.getDbUrl(), activeConfig.getDbUser(), activeConfig.getDbPassword())) {
                DbManager.initSchema(conn);
                DbManager.truncateTable(conn);
                this.rowCount = 0;
                metrics.log("Table db_load_records truncated successfully.");
            }
        }
    }

    public List<Map<String, Object>> getSampleRows(int limit) {
        if (activeConfig == null) {
            return new ArrayList<>();
        }
        try (Connection conn = DbManager.createConnection(
                activeConfig.getDbUrl(), activeConfig.getDbUser(), activeConfig.getDbPassword())) {
            return DbManager.getSampleRows(conn, limit);
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }

    public synchronized void shutdown() {
        stopLoad();
        if (ticker != null) {
            ticker.shutdownNow();
            ticker = null;
        }
    }

    public boolean isRunning() {
        return running.get();
    }

    public DbLoadConfig getActiveConfig() {
        return activeConfig;
    }

    public DbMetrics getMetrics() {
        return metrics;
    }

    public long getRowCount() {
        return rowCount;
    }

    public long getUptimeSec() {
        if (!running.get() || startTimeMillis == 0) {
            return 0;
        }
        return (System.currentTimeMillis() - startTimeMillis) / 1000L;
    }

    public Map<String, Object> getStatusMap() {
        Map<String, Object> map = new HashMap<>();
        boolean isRun = running.get();
        map.put("running", isRun);
        map.put("concurrency", activeConfig.getConcurrency());
        map.put("activeWorkers", isRun ? activeConfig.getConcurrency() : 0);
        map.put("readRatioPercent", activeConfig.getReadRatioPercent());
        map.put("delayMs", activeConfig.getDelayMs());
        map.put("batchSize", activeConfig.getBatchSize());
        map.put("dbUrl", activeConfig.getDbUrl());
        map.put("dbUser", activeConfig.getDbUser());

        map.put("totalReads", metrics.getTotalReads());
        map.put("totalWrites", metrics.getTotalWrites());
        map.put("totalOps", metrics.getTotalReads() + metrics.getTotalWrites());
        map.put("totalErrors", metrics.getTotalErrors());

        map.put("readsPerSec", Math.round(metrics.getReadsPerSec() * 10.0) / 10.0);
        map.put("writesPerSec", Math.round(metrics.getWritesPerSec() * 10.0) / 10.0);
        map.put("totalOpsPerSec", Math.round(metrics.getTotalOpsPerSec() * 10.0) / 10.0);
        map.put("avgLatencyMs", Math.round(metrics.getAvgLatencyMs() * 100.0) / 100.0);
        map.put("p95LatencyMs", Math.round(metrics.getP95LatencyMs() * 100.0) / 100.0);

        map.put("rowCount", rowCount);
        map.put("uptimeSec", getUptimeSec());
        map.put("lastError", metrics.getLastError() != null ? metrics.getLastError() : "");
        map.put("logs", metrics.getRecentLogs());

        return map;
    }
}
