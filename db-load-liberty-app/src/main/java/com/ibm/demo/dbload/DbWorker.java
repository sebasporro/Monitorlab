package com.ibm.demo.dbload;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.Random;
import java.util.concurrent.atomic.AtomicBoolean;

public class DbWorker implements Runnable {

    private final int workerIndex;
    private final String workerId;
    private final DbLoadConfig config;
    private final DbMetrics metrics;
    private final AtomicBoolean running;
    private final Random random;

    public DbWorker(int workerIndex, DbLoadConfig config, DbMetrics metrics, AtomicBoolean running) {
        this.workerIndex = workerIndex;
        this.workerId = "worker-" + workerIndex;
        this.config = config;
        this.metrics = metrics;
        this.running = running;
        this.random = new Random(System.nanoTime() + workerIndex * 1000L);
    }

    @Override
    public void run() {
        metrics.log("Worker #" + workerIndex + " started, connecting to " + config.getDbUrl());
        Connection conn = null;
        try {
            conn = DbManager.createConnection(config.getDbUrl(), config.getDbUser(), config.getDbPassword());
            metrics.log("Worker #" + workerIndex + " connected successfully.");

            while (running.get() && !Thread.currentThread().isInterrupted()) {
                long startNanos = System.nanoTime();
                try {
                    int roll = random.nextInt(100);
                    if (roll < config.getReadRatioPercent()) {
                        DbManager.executeRead(conn, random);
                        long latency = System.nanoTime() - startNanos;
                        metrics.recordRead(latency);
                    } else {
                        DbManager.executeWrite(conn, workerId, config.getBatchSize(), random);
                        long latency = System.nanoTime() - startNanos;
                        metrics.recordWrite(latency);
                    }
                } catch (SQLException sqle) {
                    metrics.recordError("Worker #" + workerIndex + " DB error: " + sqle.getMessage());
                    // Brief pause on error before retrying
                    try {
                        Thread.sleep(250);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }

                int delay = config.getDelayMs();
                if (delay > 0) {
                    try {
                        Thread.sleep(delay);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
        } catch (SQLException e) {
            metrics.recordError("Worker #" + workerIndex + " failed to connect: " + e.getMessage());
        } finally {
            if (conn != null) {
                try {
                    conn.close();
                } catch (SQLException ignored) {
                }
            }
            metrics.log("Worker #" + workerIndex + " stopped and closed connection.");
        }
    }
}
