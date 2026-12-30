package com.ibm.demo.dbload;

public class DbLoadConfig {

    public static final String DEFAULT_DB_URL = "jdbc:h2:./data/load_test_db;DB_CLOSE_DELAY=-1;AUTO_SERVER=TRUE";
    public static final String DEFAULT_USER = "sa";
    public static final String DEFAULT_PASS = "";

    private final int concurrency;
    private final int readRatioPercent;
    private final int delayMs;
    private final int batchSize;
    private final String dbUrl;
    private final String dbUser;
    private final String dbPassword;

    public DbLoadConfig(int concurrency, int readRatioPercent, int delayMs, int batchSize,
                        String dbUrl, String dbUser, String dbPassword) {
        this.concurrency = Math.max(1, Math.min(100, concurrency));
        this.readRatioPercent = Math.max(0, Math.min(100, readRatioPercent));
        this.delayMs = Math.max(0, Math.min(5000, delayMs));
        this.batchSize = Math.max(1, Math.min(100, batchSize));
        this.dbUrl = (dbUrl == null || dbUrl.trim().isEmpty()) ? DEFAULT_DB_URL : dbUrl.trim();
        this.dbUser = (dbUser == null) ? DEFAULT_USER : dbUser.trim();
        this.dbPassword = (dbPassword == null) ? DEFAULT_PASS : dbPassword;
    }

    public static DbLoadConfig defaultConfig() {
        return new DbLoadConfig(10, 50, 0, 1, DEFAULT_DB_URL, DEFAULT_USER, DEFAULT_PASS);
    }

    public int getConcurrency() {
        return concurrency;
    }

    public int getReadRatioPercent() {
        return readRatioPercent;
    }

    public int getDelayMs() {
        return delayMs;
    }

    public int getBatchSize() {
        return batchSize;
    }

    public String getDbUrl() {
        return dbUrl;
    }

    public String getDbUser() {
        return dbUser;
    }

    public String getDbPassword() {
        return dbPassword;
    }
}
