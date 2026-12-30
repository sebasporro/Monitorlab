package com.ibm.demo.dbload;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ConcurrentLinkedDeque;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;
import java.util.concurrent.atomic.LongAdder;

public class DbMetrics {

    private final LongAdder totalReads = new LongAdder();
    private final LongAdder totalWrites = new LongAdder();
    private final LongAdder totalErrors = new LongAdder();
    private final LongAdder totalLatencyNanos = new LongAdder();

    private final AtomicLong prevReads = new AtomicLong(0);
    private final AtomicLong prevWrites = new AtomicLong(0);
    private final AtomicLong prevTimeNanos = new AtomicLong(System.nanoTime());

    private volatile double readsPerSec = 0.0;
    private volatile double writesPerSec = 0.0;
    private volatile double totalOpsPerSec = 0.0;
    private volatile double avgLatencyMs = 0.0;

    private final AtomicReference<String> lastError = new AtomicReference<>(null);
    private final ConcurrentLinkedDeque<String> logs = new ConcurrentLinkedDeque<>();
    private static final int MAX_LOGS = 50;

    // Fixed-size circular buffer for recent latency percentiles
    private static final int LATENCY_SAMPLES = 200;
    private final long[] latencyWindow = new long[LATENCY_SAMPLES];
    private final AtomicLong sampleIndex = new AtomicLong(0);

    public void recordRead(long latencyNanos) {
        totalReads.increment();
        totalLatencyNanos.add(latencyNanos);
        recordSample(latencyNanos);
    }

    public void recordWrite(long latencyNanos) {
        totalWrites.increment();
        totalLatencyNanos.add(latencyNanos);
        recordSample(latencyNanos);
    }

    public void recordError(String errorMsg) {
        totalErrors.increment();
        lastError.set(errorMsg);
        log("ERROR: " + errorMsg);
    }

    private void recordSample(long latencyNanos) {
        int idx = (int) (Math.abs(sampleIndex.getAndIncrement()) % LATENCY_SAMPLES);
        latencyWindow[idx] = latencyNanos;
    }

    public void log(String message) {
        logs.addFirst(String.format("[%tT] %s", System.currentTimeMillis(), message));
        while (logs.size() > MAX_LOGS) {
            logs.pollLast();
        }
    }

    public void calculateDeltas() {
        long now = System.nanoTime();
        long prevTime = prevTimeNanos.getAndSet(now);
        long elapsedNanos = now - prevTime;
        if (elapsedNanos <= 0) {
            return;
        }
        double elapsedSec = elapsedNanos / 1_000_000_000.0;

        long curReads = totalReads.sum();
        long curWrites = totalWrites.sum();

        long deltaReads = curReads - prevReads.getAndSet(curReads);
        long deltaWrites = curWrites - prevWrites.getAndSet(curWrites);

        this.readsPerSec = Math.max(0.0, deltaReads / elapsedSec);
        this.writesPerSec = Math.max(0.0, deltaWrites / elapsedSec);
        this.totalOpsPerSec = this.readsPerSec + this.writesPerSec;

        long totalOps = curReads + curWrites;
        if (totalOps > 0) {
            this.avgLatencyMs = (totalLatencyNanos.sum() / (double) totalOps) / 1_000_000.0;
        } else {
            this.avgLatencyMs = 0.0;
        }
    }

    public double getP95LatencyMs() {
        long[] copy = latencyWindow.clone();
        List<Long> values = new ArrayList<>();
        for (long v : copy) {
            if (v > 0) {
                values.add(v);
            }
        }
        if (values.isEmpty()) {
            return avgLatencyMs;
        }
        Collections.sort(values);
        int p95Idx = (int) Math.ceil(values.size() * 0.95) - 1;
        p95Idx = Math.max(0, Math.min(values.size() - 1, p95Idx));
        return values.get(p95Idx) / 1_000_000.0;
    }

    public void reset() {
        totalReads.reset();
        totalWrites.reset();
        totalErrors.reset();
        totalLatencyNanos.reset();
        prevReads.set(0);
        prevWrites.set(0);
        prevTimeNanos.set(System.nanoTime());
        readsPerSec = 0;
        writesPerSec = 0;
        totalOpsPerSec = 0;
        avgLatencyMs = 0;
        lastError.set(null);
        logs.clear();
        log("Metrics reset to zero");
    }

    public long getTotalReads() {
        return totalReads.sum();
    }

    public long getTotalWrites() {
        return totalWrites.sum();
    }

    public long getTotalErrors() {
        return totalErrors.sum();
    }

    public double getReadsPerSec() {
        return readsPerSec;
    }

    public double getWritesPerSec() {
        return writesPerSec;
    }

    public double getTotalOpsPerSec() {
        return totalOpsPerSec;
    }

    public double getAvgLatencyMs() {
        return avgLatencyMs;
    }

    public String getLastError() {
        return lastError.get();
    }

    public List<String> getRecentLogs() {
        return new ArrayList<>(logs);
    }
}
