package com.ibm.demo.load;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Generates controllable CPU and heap load inside the JVM that hosts the application.
 *
 * <ul>
 *   <li>CPU: one daemon worker per available processor; each is busy for {@code cpuPercent}% of every
 *       100 ms period, so the process uses roughly {@code cpuPercent}% of the machine.</li>
 *   <li>Memory: holds {@code memoryMb} megabytes of live 1 MB arrays on the heap. The target is capped
 *       below the heap maximum so the server is stressed but not crashed.</li>
 * </ul>
 */
public final class LoadEngine {

    static final int PERIOD_MS = 100;
    static final int CHUNK_BYTES = 1024 * 1024;
    /** Fraction of the heap maximum that the memory slider may reach. */
    static final double MAX_HEAP_FRACTION = 0.90;

    private final int workerCount = Math.max(1, Runtime.getRuntime().availableProcessors());
    private final Object memoryLock = new Object();
    private final List<byte[]> chunks = new ArrayList<>();
    private final List<Thread> workers = new ArrayList<>();

    private volatile int cpuPercent;
    private volatile boolean running;
    private volatile String memoryNote = "";
    @SuppressWarnings("unused")
    private volatile double sink;

    public int workerCount() {
        return workerCount;
    }

    public int cpuPercent() {
        return cpuPercent;
    }

    public int memoryMb() {
        synchronized (memoryLock) {
            return chunks.size();
        }
    }

    public int maxMemoryMb() {
        return (int) Math.min(Integer.MAX_VALUE, (long) (Runtime.getRuntime().maxMemory() * MAX_HEAP_FRACTION / CHUNK_BYTES));
    }

    public String memoryNote() {
        return memoryNote;
    }

    public synchronized void start() {
        if (running) {
            return;
        }
        running = true;
        for (int i = 0; i < workerCount; i++) {
            Thread t = new Thread(this::cpuLoop, "load-generator-cpu-" + i);
            t.setDaemon(true);
            workers.add(t);
            t.start();
        }
    }

    public synchronized void stop() {
        running = false;
        for (Thread t : workers) {
            t.interrupt();
        }
        workers.clear();
        cpuPercent = 0;
        setMemoryMb(0);
    }

    /** @param percent 0..100, values outside are rejected by the caller */
    public void setCpuPercent(int percent) {
        this.cpuPercent = percent;
    }

    /**
     * Grows or shrinks the retained heap to the requested size.
     *
     * @return the size actually reached (smaller than requested when the heap ran out)
     */
    public int setMemoryMb(int requestedMb) {
        synchronized (memoryLock) {
            memoryNote = "";
            while (chunks.size() > requestedMb) {
                chunks.remove(chunks.size() - 1);
            }
            try {
                while (chunks.size() < requestedMb) {
                    byte[] chunk = new byte[CHUNK_BYTES];
                    Arrays.fill(chunk, (byte) 1); // touch every page so it is really resident
                    chunks.add(chunk);
                }
            } catch (OutOfMemoryError e) {
                memoryNote = "Heap is full: stopped at " + chunks.size() + " MB";
            }
            return chunks.size();
        }
    }

    private void cpuLoop() {
        double acc = 1;
        while (running) {
            int pct = cpuPercent;
            try {
                if (pct <= 0) {
                    Thread.sleep(PERIOD_MS);
                    continue;
                }
                long busyNanos = PERIOD_MS * 1_000_000L * pct / 100;
                long end = System.nanoTime() + busyNanos;
                while (System.nanoTime() < end) {
                    for (int i = 1; i < 2000; i++) {
                        acc += Math.sqrt(acc + i) * Math.sin(i);
                    }
                    sink = acc;
                }
                long idleMs = PERIOD_MS - PERIOD_MS * pct / 100;
                if (idleMs > 0) {
                    Thread.sleep(idleMs);
                }
            } catch (InterruptedException e) {
                return;
            }
        }
    }
}
