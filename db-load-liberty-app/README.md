# Liberty Database Load Generator

An interactive, high-concurrency database read/write load generator application built for **Open Liberty** and **WebSphere Liberty** (port `9082` / Liberty Server 2).

Features an IBM Carbon Design System dashboard allowing users to dynamically configure concurrent connections, workload mix (read vs write ratio), pacing, batch sizes, and target local database with real-time throughput/latency telemetry.

---

## ⚡ Highlights

- **Embedded Local Database Engine**: Built-in support for H2 embedded database file (`jdbc:h2:./data/load_test_db;DB_CLOSE_DELAY=-1;AUTO_SERVER=TRUE`) and in-memory modes (`jdbc:h2:mem:...`), or any custom JDBC database URL.
- **Dynamic Concurrency Control**: Define from 1 to 100 concurrent JDBC worker connections in the UI.
- **Configurable Workload Mix**: Adjust read vs write ratio (0% to 100% reads/writes) with indexed lookups, range scans, aggregates, inserts, and update transactions.
- **Pacing & Batching**: Choose between unthrottled maximum load or paced execution (10ms, 50ms), and single or bulk batch transactions (1 to 50 rows per txn).
- **Real-Time Telemetry & Charts**: Live throughput (Ops/sec), active connections, read ops/sec, write ops/sec, avg/p95 latency (ms), database row count, and streaming activity log.
- **Interactive Control**: Start and stop load on-demand, reset counters, truncate tables, and test database connectivity directly from the UI.

---

## 🚀 How to Run

### Option 1: On Liberty Server 2 (`monitor-demo-2` on port 9082)

From `demo-001-liberty-monitor`:

```bash
cd demo-001-liberty-monitor
./scripts/start-liberty.sh start 2
```

Access the UI at: [`http://localhost:9082/dbload/`](http://localhost:9082/dbload/)

### Option 2: Standalone via Maven Open Liberty Plugin

```bash
cd db-load-liberty-app
./scripts/run.sh
```

*(Or `mvn liberty:run`)*

Access the UI at: [`http://localhost:9082/`](http://localhost:9082/)

---

## 🔌 REST API

| Endpoint | Method | Description |
|---|---|---|
| `GET /api/db/status` | `GET` | Returns active status, connection count, throughput, latencies, and recent logs |
| `POST /api/db/start` | `POST` | Starts load with `concurrency`, `readRatio`, `delayMs`, `batchSize`, `dbUrl` |
| `POST /api/db/stop` | `POST` | Stops all active worker threads and releases database connections |
| `POST /api/db/reset` | `POST` | Resets metrics and throughput history to zero |
| `POST /api/db/truncate` | `POST` | Truncates the `db_load_records` table |
| `GET /api/db/sample` | `GET` | Fetches the most recent records from the database table |
| `POST /api/db/ping` | `POST` | Tests database connectivity for a given JDBC URL |
