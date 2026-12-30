package com.ibm.demo.music.client;

import java.util.concurrent.Semaphore;
import java.util.logging.Logger;

/**
 * Thread-safe rate limiter to respect MusicBrainz web service policy (max 1 request per second).
 */
public class RateLimiter {
    private static final Logger LOGGER = Logger.getLogger(RateLimiter.class.getName());
    private static final long MIN_INTERVAL_MS = 1050; // 1.05s buffer
    private static long lastRequestTime = 0;
    private static final Object lock = new Object();

    public static void acquire() {
        synchronized (lock) {
            long now = System.currentTimeMillis();
            long elapsed = now - lastRequestTime;
            if (elapsed < MIN_INTERVAL_MS) {
                long sleepTime = MIN_INTERVAL_MS - elapsed;
                try {
                    Thread.sleep(sleepTime);
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    LOGGER.warning("RateLimiter sleep interrupted: " + e.getMessage());
                }
            }
            lastRequestTime = System.currentTimeMillis();
        }
    }
}
