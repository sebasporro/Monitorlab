package com.ibm.demo.dbload;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Random;

import static org.junit.jupiter.api.Assertions.*;

public class DbLoadTest {

    private static final String MEM_DB_URL = "jdbc:h2:mem:test_db;DB_CLOSE_DELAY=-1";

    @BeforeEach
    void setUp() throws SQLException {
        try (Connection conn = DbManager.createConnection(MEM_DB_URL, "sa", "")) {
            DbManager.initSchema(conn);
            DbManager.truncateTable(conn);
        }
    }

    @AfterEach
    void tearDown() throws SQLException {
        try (Connection conn = DbManager.createConnection(MEM_DB_URL, "sa", "")) {
            DbManager.truncateTable(conn);
        }
    }

    @Test
    void testConfigValidation() {
        DbLoadConfig config = new DbLoadConfig(200, 150, -5, 500, "", null, null);
        assertEquals(100, config.getConcurrency(), "Concurrency should cap at 100");
        assertEquals(100, config.getReadRatioPercent(), "Read ratio should cap at 100");
        assertEquals(0, config.getDelayMs(), "Delay should not be negative");
        assertEquals(100, config.getBatchSize(), "Batch size should cap at 100");
        assertEquals(DbLoadConfig.DEFAULT_DB_URL, config.getDbUrl());
        assertEquals("sa", config.getDbUser());
        assertEquals("", config.getDbPassword());
    }

    @Test
    void testDbManagerBasicOperations() throws SQLException {
        try (Connection conn = DbManager.createConnection(MEM_DB_URL, "sa", "")) {
            assertEquals(0, DbManager.countRows(conn));

            Random random = new Random(42);
            // Single insert
            DbManager.executeWrite(conn, "test-worker", 1, random);
            assertEquals(1, DbManager.countRows(conn));

            // Batch insert (5 rows)
            DbManager.executeWrite(conn, "test-worker", 5, random);
            assertEquals(6, DbManager.countRows(conn));

            // Read operations
            assertDoesNotThrow(() -> DbManager.executeRead(conn, random));

            // Sample rows
            List<Map<String, Object>> sample = DbManager.getSampleRows(conn, 10);
            assertFalse(sample.isEmpty());
            assertEquals(6, sample.size());

            // Ping
            assertTrue(DbManager.ping(MEM_DB_URL, "sa", ""));

            // Truncate
            DbManager.truncateTable(conn);
            assertEquals(0, DbManager.countRows(conn));
        }
    }

    @Test
    void testMetricsTracking() {
        DbMetrics metrics = new DbMetrics();
        metrics.recordRead(5_000_000L); // 5ms
        metrics.recordWrite(10_000_000L); // 10ms
        metrics.recordError("Test error");

        assertEquals(1, metrics.getTotalReads());
        assertEquals(1, metrics.getTotalWrites());
        assertEquals(1, metrics.getTotalErrors());
        assertEquals("Test error", metrics.getLastError());

        metrics.calculateDeltas();
        assertTrue(metrics.getAvgLatencyMs() > 0);

        metrics.reset();
        assertEquals(0, metrics.getTotalReads());
        assertEquals(0, metrics.getTotalWrites());
        assertEquals(0, metrics.getTotalErrors());
        assertNull(metrics.getLastError());
    }

    @Test
    void testDbLoadEngineConcurrency() throws Exception {
        DbLoadEngine engine = new DbLoadEngine();
        engine.start();

        DbLoadConfig config = new DbLoadConfig(4, 50, 0, 1, MEM_DB_URL, "sa", "");
        engine.startLoad(config);
        assertTrue(engine.isRunning());

        // Let it run for 1.5 seconds under 4 concurrent workers
        Thread.sleep(1500);

        Map<String, Object> status = engine.getStatusMap();
        assertTrue((Boolean) status.get("running"));
        assertEquals(4, status.get("concurrency"));
        long totalOps = (Long) status.get("totalOps");
        assertTrue(totalOps > 0, "Expected operations to be executed by workers, got: " + totalOps);
        assertTrue(engine.getMetrics().getTotalReads() > 0, "Expected reads > 0");
        assertTrue(engine.getMetrics().getTotalWrites() > 0, "Expected writes > 0");

        // Stop the load
        engine.stopLoad();
        assertFalse(engine.isRunning());

        // Verify status after stopping
        Map<String, Object> stoppedStatus = engine.getStatusMap();
        assertFalse((Boolean) stoppedStatus.get("running"));
        assertEquals(0, stoppedStatus.get("activeWorkers"));

        engine.shutdown();
    }
}
