package com.ibm.demo.music.service;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * High-performance in-memory cache with Time-To-Live (TTL) support.
 */
public class CacheService {
    private static final long DEFAULT_TTL_MS = 24 * 60 * 60 * 1000L; // 24 hours
    private static final ConcurrentHashMap<String, CacheEntry> CACHE = new ConcurrentHashMap<>();
    private static final AtomicLong HITS = new AtomicLong(0);
    private static final AtomicLong MISSES = new AtomicLong(0);

    private static class CacheEntry {
        final Object data;
        final long expiresAt;

        CacheEntry(Object data, long ttlMs) {
            this.data = data;
            this.expiresAt = System.currentTimeMillis() + ttlMs;
        }

        boolean isExpired() {
            return System.currentTimeMillis() > expiresAt;
        }
    }

    @SuppressWarnings("unchecked")
    public static <T> T get(String key) {
        CacheEntry entry = CACHE.get(key);
        if (entry != null) {
            if (!entry.isExpired()) {
                HITS.incrementAndGet();
                return (T) entry.data;
            } else {
                CACHE.remove(key);
            }
        }
        MISSES.incrementAndGet();
        return null;
    }

    public static void put(String key, Object data) {
        put(key, data, DEFAULT_TTL_MS);
    }

    public static void put(String key, Object data, long ttlMs) {
        if (key != null && data != null) {
            CACHE.put(key, new CacheEntry(data, ttlMs));
        }
    }

    public static long getHits() {
        return HITS.get();
    }

    public static long getMisses() {
        return MISSES.get();
    }

    public static int getSize() {
        return CACHE.size();
    }

    public static void clear() {
        CACHE.clear();
    }
}
