package com.ibm.demo.dbload;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

public class DbManager {

    private static final String TABLE_NAME = "db_load_records";
    private static final String[] STATUSES = {"ACTIVE", "PROCESSED", "PENDING", "VERIFIED", "ARCHIVED"};

    static {
        try {
            Class.forName("org.h2.Driver");
        } catch (ClassNotFoundException ignored) {
        }
    }

    public static Connection createConnection(String url, String user, String pass) throws SQLException {
        return DriverManager.getConnection(url, user, pass);
    }

    public static void initSchema(Connection conn) throws SQLException {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("CREATE TABLE IF NOT EXISTS " + TABLE_NAME + " ("
                    + "id BIGINT AUTO_INCREMENT PRIMARY KEY, "
                    + "worker_id VARCHAR(64) NOT NULL, "
                    + "op_type VARCHAR(16) NOT NULL, "
                    + "payload VARCHAR(512), "
                    + "val_num DOUBLE NOT NULL, "
                    + "status VARCHAR(32) NOT NULL, "
                    + "created_at TIMESTAMP NOT NULL, "
                    + "updated_at TIMESTAMP NOT NULL"
                    + ")");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_load_status ON " + TABLE_NAME + "(status)");
            stmt.execute("CREATE INDEX IF NOT EXISTS idx_load_created ON " + TABLE_NAME + "(created_at)");
        }
    }

    public static void executeWrite(Connection conn, String workerId, int batchSize, Random random) throws SQLException {
        Timestamp now = new Timestamp(System.currentTimeMillis());
        boolean doUpdate = random.nextDouble() < 0.2; // 20% of writes are updates if rows exist

        if (doUpdate) {
            long maxId = getMaxId(conn);
            if (maxId > 0) {
                long targetId = 1 + (long) (random.nextDouble() * maxId);
                String newStatus = STATUSES[random.nextInt(STATUSES.length)];
                try (PreparedStatement ps = conn.prepareStatement(
                        "UPDATE " + TABLE_NAME + " SET status = ?, val_num = ?, updated_at = ? WHERE id = ?")) {
                    ps.setString(1, newStatus);
                    ps.setDouble(2, random.nextDouble() * 1000.0);
                    ps.setTimestamp(3, now);
                    ps.setLong(4, targetId);
                    ps.executeUpdate();
                    return;
                }
            }
        }

        if (batchSize <= 1) {
            try (PreparedStatement ps = conn.prepareStatement(
                    "INSERT INTO " + TABLE_NAME + " (worker_id, op_type, payload, val_num, status, created_at, updated_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?)")) {
                ps.setString(1, workerId);
                ps.setString(2, "INSERT");
                ps.setString(3, "payload-txn-" + UUID.randomUUID());
                ps.setDouble(4, random.nextDouble() * 5000.0);
                ps.setString(5, STATUSES[random.nextInt(STATUSES.length)]);
                ps.setTimestamp(6, now);
                ps.setTimestamp(7, now);
                ps.executeUpdate();
            }
        } else {
            conn.setAutoCommit(false);
            try (PreparedStatement ps = conn.prepareStatement(
                    "INSERT INTO " + TABLE_NAME + " (worker_id, op_type, payload, val_num, status, created_at, updated_at) "
                            + "VALUES (?, ?, ?, ?, ?, ?, ?)")) {
                for (int i = 0; i < batchSize; i++) {
                    ps.setString(1, workerId);
                    ps.setString(2, "BATCH_INS");
                    ps.setString(3, "batch-" + i + "-" + UUID.randomUUID());
                    ps.setDouble(4, random.nextDouble() * 5000.0);
                    ps.setString(5, STATUSES[random.nextInt(STATUSES.length)]);
                    ps.setTimestamp(6, now);
                    ps.setTimestamp(7, now);
                    ps.addBatch();
                }
                ps.executeBatch();
                conn.commit();
            } catch (SQLException e) {
                conn.rollback();
                throw e;
            } finally {
                conn.setAutoCommit(true);
            }
        }
    }

    public static void executeRead(Connection conn, Random random) throws SQLException {
        int readType = random.nextInt(3);
        if (readType == 0) {
            // Point lookup by ID
            long maxId = getMaxId(conn);
            long id = maxId > 0 ? (1 + (long) (random.nextDouble() * maxId)) : 1;
            try (PreparedStatement ps = conn.prepareStatement(
                    "SELECT id, worker_id, op_type, payload, val_num, status, created_at FROM " + TABLE_NAME + " WHERE id = ?")) {
                ps.setLong(1, id);
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        rs.getLong("id");
                        rs.getString("payload");
                    }
                }
            }
        } else if (readType == 1) {
            // Range scan with order by and limit
            try (PreparedStatement ps = conn.prepareStatement(
                    "SELECT id, worker_id, status, val_num, created_at FROM " + TABLE_NAME + " ORDER BY id DESC LIMIT 10")) {
                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        rs.getLong("id");
                        rs.getString("status");
                    }
                }
            }
        } else {
            // Aggregate query
            try (PreparedStatement ps = conn.prepareStatement(
                    "SELECT count(*), avg(val_num), max(created_at) FROM " + TABLE_NAME)) {
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        rs.getLong(1);
                        rs.getDouble(2);
                    }
                }
            }
        }
    }

    public static long getMaxId(Connection conn) {
        try (Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT MAX(id) FROM " + TABLE_NAME)) {
            if (rs.next()) {
                return rs.getLong(1);
            }
        } catch (SQLException ignored) {
        }
        return 0;
    }

    public static long countRows(Connection conn) throws SQLException {
        try (Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT count(*) FROM " + TABLE_NAME)) {
            if (rs.next()) {
                return rs.getLong(1);
            }
        }
        return 0;
    }

    public static void truncateTable(Connection conn) throws SQLException {
        try (Statement stmt = conn.createStatement()) {
            stmt.execute("TRUNCATE TABLE " + TABLE_NAME);
        }
    }

    public static List<Map<String, Object>> getSampleRows(Connection conn, int limit) throws SQLException {
        List<Map<String, Object>> rows = new ArrayList<>();
        try (PreparedStatement ps = conn.prepareStatement(
                "SELECT id, worker_id, op_type, payload, val_num, status, created_at, updated_at "
                        + "FROM " + TABLE_NAME + " ORDER BY id DESC LIMIT ?")) {
            ps.setInt(1, Math.max(1, Math.min(50, limit)));
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Map<String, Object> row = new HashMap<>();
                    row.put("id", rs.getLong("id"));
                    row.put("workerId", rs.getString("worker_id"));
                    row.put("opType", rs.getString("op_type"));
                    row.put("payload", rs.getString("payload"));
                    row.put("valNum", rs.getDouble("val_num"));
                    row.put("status", rs.getString("status"));
                    row.put("createdAt", rs.getTimestamp("created_at") != null ? rs.getTimestamp("created_at").toString() : "");
                    row.put("updatedAt", rs.getTimestamp("updated_at") != null ? rs.getTimestamp("updated_at").toString() : "");
                    rows.add(row);
                }
            }
        }
        return rows;
    }

    public static boolean ping(String url, String user, String pass) throws SQLException {
        try (Connection conn = createConnection(url, user, pass);
             Statement stmt = conn.createStatement();
             ResultSet rs = stmt.executeQuery("SELECT 1")) {
            return rs.next() && rs.getInt(1) == 1;
        }
    }
}
