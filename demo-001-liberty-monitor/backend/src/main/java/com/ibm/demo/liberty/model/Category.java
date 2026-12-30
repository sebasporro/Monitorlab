package com.ibm.demo.liberty.model;

/** Signal families shown as sections in the dashboard, in display order. */
public enum Category {
    AVAILABILITY("Availability"),
    MEMORY("Memory"),
    CPU("CPU and system"),
    DISK("Disk"),
    THREADS("Threads and executor"),
    REQUESTS("Requests and latency"),
    POOLS("Connection pools"),
    SESSIONS("Sessions"),
    STARTUP("Startup");

    private final String label;

    Category(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
