# Liberty Monitor

A dashboard that shows the health of one or more WebSphere / Open Liberty servers across **availability,
memory, CPU, disk, threads, requests, connection pools, sessions and startup**. A pure **Quarkus**
application (Java 21) reads Liberty, applies warn/critical thresholds, and serves the static
**Carbon Design System** dashboard directly from the jar.

Everything on the dashboard is read from a **real Liberty server**: there is no simulated data.
[`scripts/start-liberty.sh`](scripts/start-liberty.sh) starts two local ones for you (`monitor-demo` and `monitor-demo-2`),
so the home page shows two server tiles out of the box.

## Architecture & Ports

```mermaid
flowchart TB
    subgraph BROWSER["Client Runtime: Web Browser"]
        UI["Carbon Design UI Dashboard<br/>http://localhost:8080/"]
    end

    subgraph QUARKUS["Server Runtime: Quarkus 3.40 (Java 21) - Port 8080"]
        direction TB
        STATIC["Static Web UI<br/>(META-INF/resources: HTML/CSS/JS)<br/>GET /"]
        API["MonitorResource (REST API)<br/>GET/POST /api/servers, DELETE /api/servers/{id}<br/>GET /api/health, /api/server, /api/history<br/>GET /api/categories, /api/config<br/>POST /api/config, /api/config/test<br/>(per-server calls take ?server=id)"]
        SVC["MonitorService (registry of ServerMonitor)<br/>(Scheduled every 5s, all servers in parallel,<br/>60 snapshots each, add/remove servers at runtime)"]
        COL["HealthCollector<br/>(Evaluates thresholds & host checks)"]
        CLIENT["LibertyRestClient<br/>(HTTPS client with Basic Auth)"]

        STATIC ~~~ API
        API --> SVC
        SVC --> COL
        COL --> CLIENT
    end

    subgraph LIBERTY["Server Runtime: WebSphere / Open Liberty (server 1: monitor-demo)"]
        direction TB
        subgraph LIBERTY_HTTPS["HTTPS Port 9444 (Management & Health)"]
            JMX["JMX REST Connector (restConnector-2.0)<br/>https://localhost:9444/IBMJMXConnectorREST"]
            HEALTH["MicroProfile Health (mpHealth-3.1 / 4.0)<br/>https://localhost:9444/health/started<br/>https://localhost:9444/health/live<br/>https://localhost:9444/health/ready"]
            STATS["Monitoring MBeans (monitor-1.0, requestTiming-1.0)<br/>ThreadPoolStats, HttpServerStats,<br/>RequestTimingStats, SessionStats"]
            STATS --> JMX
        end

        subgraph LIBERTY_HTTP["HTTP Port 9081 (Applications)"]
            APP["Deployed Application: sample-app.war<br/>http://localhost:9081/sample/"]
            LOAD["Load Generator: load-generator.war<br/>http://localhost:9081/load/<br/>CPU + heap sliders"]
        end
    end

    subgraph LIBERTY2["Server Runtime: WebSphere / Open Liberty (server 2: monitor-demo-2, same config)"]
        direction TB
        subgraph LIBERTY2_HTTPS["HTTPS Port 9445 (Management & Health)"]
            JMX2["JMX REST Connector + MicroProfile Health<br/>https://localhost:9445/IBMJMXConnectorREST<br/>https://localhost:9445/health/*"]
        end
        subgraph LIBERTY2_HTTP["HTTP Port 9082 (Applications)"]
            APP2["sample-app.war: http://localhost:9082/sample/<br/>load-generator.war: http://localhost:9082/load/<br/>db-load-generator.war: http://localhost:9082/dbload/"]
        end
    end

    subgraph HOST["Host Filesystem (Local Machine)"]
        LOG["messages.log (per server)<br/>liberty/.runtime/servers/monitor-demo[-2]/logs/messages.log<br/>(Parsed for startup time: CWWKF0011I)"]
        DISK["Server Directory Disk Storage (per server)<br/>liberty/.runtime/servers/monitor-demo[-2]"]
    end

    UI -->|"GET / (HTML/CSS/JS)"| STATIC
    UI -->|"Poll GET /api/* (every 5s)"| API
    CLIENT -->|"HTTPS 9444 (Basic Auth: monitor user)"| JMX
    CLIENT -->|"HTTPS 9444"| HEALTH
    CLIENT -.->|"HTTP probe (no auth)"| APP
    CLIENT -->|"HTTPS 9445 (Basic Auth: monitor user)"| JMX2
    CLIENT -.->|"HTTP probe (no auth)"| APP2
    COL -.->|"Read filesystem"| LOG
    COL -.->|"Check free space"| DISK
```

### Components and Ports Summary

| Component | Runtime | Port / Protocol | URL or Path | Description |
|---|---|---|---|---|
| **Web Dashboard** | Browser | `8080` (HTTP) | `http://localhost:8080/` | Carbon Design System UI served directly by Quarkus: a home page with one status-coloured tile per Liberty server (plus an Add server tile) and, per server, the full dashboard. A separate **Application** section below the servers holds an **Architecture** tile that opens a diagram of the components, runtimes and scripts |
| **Monitor API** | Quarkus 3.40 | `8080` (HTTP) | `http://localhost:8080/api/servers` | REST API exposing the list of monitored servers, health snapshots, history, categories, and connection configuration |
| **Liberty JMX REST** | Open / WebSphere Liberty | `9444` (HTTPS) | `https://localhost:9444/IBMJMXConnectorREST` | Secure JMX MBean endpoint queried by Quarkus (`monitor-1.0`) |
| **Liberty Health** | Open / WebSphere Liberty | `9444` (HTTPS) | `https://localhost:9444/health/*` | MicroProfile Health endpoints (`started`, `live`, `ready`) |
| **Sample App** | Open / WebSphere Liberty | `9081` (HTTP) | `http://localhost:9081/sample/` | Sample web application deployed on Liberty |
| **Load Generator** | Open / WebSphere Liberty | `9081` (HTTP) | `http://localhost:9081/load/` | Web app with CPU and memory sliders that load the Liberty JVM so the dashboard reacts (see [Load generator app](#load-generator-app-drive-the-dashboard)) |
| **Database Load Generator** | Open / WebSphere Liberty | `9082` (HTTP) | `http://localhost:9082/dbload/` | Web app to execute concurrent R/W operations against a local database from Liberty Server 2 |
| **Second Liberty server** | Open / WebSphere Liberty (`monitor-demo-2`) | `9445` (HTTPS), `9082` (HTTP) | `https://localhost:9445/health/*`, `http://localhost:9082/load/`, `http://localhost:9082/dbload/` | Second Liberty server instance |
| **Liberty Log & Disk** | Filesystem | — | `liberty/.runtime/servers/monitor-demo/` (and `monitor-demo-2/`) | Server logs for startup metrics (`messages.log`) and disk space |

---

## Quick start

### Interactive Landing Page (One-Click Walkthrough)

To run the full walkthrough from your browser via a Carbon UI:
1. Run `./landing-page/install-launcher.sh` once to register the local `libertydemo://` protocol handler.
2. Open [`landing-page/index.html`](../landing-page/index.html:1) in your browser.
3. Follow the 7-step sequence to start the monitor, start both Liberty servers, generate DB load, observe live telemetry, and cleanly stop all demo services.

---

### Command-Line Usage

Requirements: **JDK 21+**, Maven 3.6+, `zip`, and a Liberty install (Open Liberty or WebSphere Liberty;
`restConnector-2.0`, `monitor-1.0`, `mpHealth`, `requestTiming-1.0` and a servlet feature must be available).
**No Node.js, npm, or frontend bundlers needed.** Nothing has to be exported first.

### Start Commands

| Command | Action / Description |
|---|---|
| `./scripts/start-liberty.sh start all` | Starts **both** Liberty servers (`monitor-demo` on 9081/9444 and `monitor-demo-2` on 9082/9445) |
| `./scripts/start-liberty.sh start 1` | Starts **Server 1** (`monitor-demo`: http://localhost:9081/ & https://localhost:9444/) with Voronoi App, Load Generator, and Sample App |
| `./scripts/start-liberty.sh start 2` | Starts **Server 2** (`monitor-demo-2`: http://localhost:9082/ & https://localhost:9445/) |
| `./scripts/run-demo.sh` | Starts the **Liberty Monitor Dashboard** at <http://localhost:8080/> |
| `./scripts/run-demo.sh dev` | Starts the monitor in Quarkus live-reload dev mode |
| `./scripts/start-liberty.sh status [1\|2\|all]` | Checks the status of server 1, server 2, or both |

### Stop Commands

| Command | Action / Description |
|---|---|
| 🛑 `./scripts/stop-demo.sh` | **Stops ALL running demo components (Quarkus Monitor, monitor-demo, and monitor-demo-2) in one command.** |
| `./scripts/start-liberty.sh stop 1` | Stops only Server 1 (`monitor-demo`) |
| `./scripts/start-liberty.sh stop 2` | Stops only Server 2 (`monitor-demo-2`) |
| `./scripts/start-liberty.sh stop all` | Stops both Liberty servers |

Both Liberty servers use the same `server.xml`, the same `monitor` user and the same generated passwords. `run-demo.sh` monitors server 1 as the first tile and adds server 2 automatically when it exists (`SKIP_SECOND_SERVER=1` disables that; servers added at runtime are in memory only, so it is re-added on every start). Server 2's ports can be changed with `LIBERTY2_HTTP_PORT` / `LIBERTY2_HTTPS_PORT`. Each server has its own load generator (<http://localhost:9081/load/> and <http://localhost:9082/load/>), so you can stress one and watch the other stay healthy.

What the scripts take care of:

- **Finding things.** A JDK 21+ is picked automatically (`JAVA_HOME` if it is 21+, otherwise the usual install folders). Liberty is looked
  up in `~/wasliberty/wlp`, `~/wlp`, `~/liberty/wlp`, `~/openliberty/wlp`, `/opt/ibm/wlp`, `/opt/ol/wlp` and `/usr/local/wlp`; if yours is
  elsewhere, `export LIBERTY_HOME=/path/to/wlp` (the `wlp` folder that contains `bin/server`).
- **Passwords.** The first `start-liberty.sh` generates the password of the read-only `monitor` user and of the keystore and saves them in
  `liberty/.runtime/monitor.env` (git-ignored, readable only by you). `run-demo.sh` reads that file, so you never type them. To choose your own,
  `export LIBERTY_PASSWORD=...` before the very first start; to start over with new ones, run `stop-demo.sh`, delete `liberty/.runtime/monitor.env` and start again.
- **Waiting.** `start-liberty.sh` builds and deploys the sample app and the load generator on each server, waits until it answers over HTTPS and says so.
  The load generators (CPU / memory sliders) are at <http://localhost:9081/load/> (server 1) and <http://localhost:9082/load/> (server 2).
- **Wiring.** `run-demo.sh` points the monitor at server 1 and adds server 2 as a second tile (URL, user, password, self-signed certificate,
  `messages.log` and disk path for each), so the Logs & server.xml and disk signals work for both. `./scripts/run-demo.sh dev` starts Quarkus in live-reload dev mode instead. To check what a Liberty
  server exposes, run `./scripts/probe-liberty.sh` (it checks local server 1 when nothing is set; for server 2 set `LIBERTY_BASE_URL=https://localhost:9445`, `INSECURE=1` and `LIBERTY_PASSWORD` from `liberty/.runtime/monitor.env`).

`start-liberty.sh` runs Liberty as a background process; if you launch it from a tool that kills child processes on exit, run it in a normal terminal.
`start-liberty.sh` also accepts `stop` and `status`, and a server number: `./scripts/start-liberty.sh stop 2` stops only the second server.

The home page lists every monitored Liberty server (the two local demo servers by default) as a tile whose icon and left rail show its status
(green healthy, amber warning, red critical or unreachable, grey while the first reading is pending). The
server configured through `LIBERTY_*` is always the first tile; click **Add server** to monitor more of them,
click a tile to open that server's dashboard, and use **All servers** to come back.

To point the first tile at an existing Liberty server instead of the local one (no `start-liberty.sh` needed), run
`run-demo.sh` with `LIBERTY_BASE_URL`, `LIBERTY_USER` and `LIBERTY_PASSWORD` set (and `LIBERTY_INSECURE_TLS=true` for a self-signed
certificate); see [`.env.example`](.env.example). The saved demo password is never used for a URL you set yourself. Inside a server's
dashboard you can also change its connection with the **Connection Configuration** dialog (gear icon in the page header).

The static UI is packaged into the Quarkus jar. After changing files under `backend/src/main/resources/META-INF/resources/`,
rerun `./scripts/run-demo.sh` (or use `./scripts/run-demo.sh dev` for hot reload) and hard-refresh the browser; an already
running monitor keeps serving the old files.

**What the monitored server needs (gear icon in a server's dashboard).** The **Connection Configuration** dialog includes a collapsible
*required Liberty server.xml configuration* section listing what the target server must enable and a minimal `server.xml`
example. In short: `restConnector-2.0` (mandatory, JMX over HTTPS), `monitor-1.0`, `mpHealth-3.1`, `requestTiming-1.0`
(with `<requestTiming>`), an `<httpEndpoint httpsPort>` with a `<keyStore>` password, and a `<basicRegistry>` user in
`<reader-role>`. Signals whose feature is missing show **Not measured**. See [Your own Liberty server](#your-own-liberty-server).

**Logs & server.xml.** The **Logs & server.xml** card (or the **Logs** chip) shows a live tail of `messages.log` (level and text
filters, follow-tail, auto-refresh, copy) above the `server.xml` of the same server with syntax highlighting. Both are read from the
local filesystem, so they need the `messages.log` path (set automatically for the local demo server) and the monitor on the Liberty
host. The monitor locates `server.xml` as `<serverDir>/server.xml`, where `<serverDir>` is the parent of the `logs/` folder. The view
is read-only and masks literal passwords, secrets and tokens in `server.xml`.

## Signals

Every signal has a value, a status (**Healthy / Warning / Critical / Not measured**) and a detail
line. Status is always shown as an icon plus a text label, never colour alone. The overall status is
the worst status of all measured signals; a signal that cannot be measured is **Not measured** and
does not make the server look unhealthy.

| Section | Signals | Source |
|---|---|---|
| Availability | `/health/started`, `/live`, `/ready`; response time of your app or `/health/ready`; JMX response time; collection time | mpHealth, HTTP probe |
| Startup | Uptime, start time, **server startup duration**, **first response after start** | JMX Runtime; `messages.log` (`CWWKF0011I`); probe |
| Memory | Heap used / max / %, non-heap, system memory %, GC time %, GC count | JMX Memory, OperatingSystem, GarbageCollector |
| CPU and system | Process CPU %, system CPU %, load average, file descriptors % | JMX OperatingSystem |
| Disk | Used % per configured path | local filesystem |
| Threads and executor | JVM threads, Default Executor active threads and utilisation | JMX Threading, `ThreadPoolStats` |
| Requests and latency | Requests, 5xx error %, average request time, in flight, slow, hung | `HttpServerStats`, `RequestTimingStats` |
| Connection pools | Used %, wait time, per data source | `ConnectionPoolStats` |
| Sessions | Active and live sessions | `SessionStats` |

Default thresholds (warn / critical), overridable with `monitor.thresholds.<key>.warn|crit` or
`MONITOR_THRESHOLDS_<KEY>_WARN|CRIT`:

| Key | Applies to | Warn | Critical |
|---|---|---|---|
| `heap` | heap % of max | 80 | 90 |
| `cpu` | process CPU % | 80 | 95 |
| `disk` | disk used % | 85 | 95 |
| `executor` | Default Executor utilisation % | 80 | 95 |
| `gc` | time in GC, % of wall time | 10 | 25 |
| `errors` | 5xx responses, % | 1 | 5 |
| `latency` | response times, ms | 500 | 2000 |
| `poolwait` | connection wait, ms | 100 | 500 |
| `poolused` | connection pool used % | 80 | 95 |
| `fd` | file descriptors used % | 70 | 90 |

Slow requests are Warning when above 0 and hung requests are Critical when above 0.

### Definitions worth knowing

- **First response after start.** The first successful probe response this monitor sees after the
  server's `StartTime` changes (it is captured again on every restart). It is the response time of
  `liberty.app-probe-url` if set, otherwise of `/health/ready`. If the monitor starts after Liberty
  has been up for a while, it reflects the first response *the monitor* saw, not a true cold start.
- **Server startup duration** is parsed from the `CWWKF0011I ... started in N seconds` line of
  `messages.log`.
- **GC %, 5xx % and average request time** are computed between two consecutive samples (a delta),
  so they describe the last interval, not the whole uptime.

### Signals that need the monitor on the Liberty host

JMX cannot report free disk space or read `messages.log`. These need local filesystem access, so run
the monitor on the Liberty host (or mount the same paths):

```bash
export LIBERTY_DISK_PATHS=/opt/ibm/wlp/usr/servers/defaultServer
export LIBERTY_MESSAGES_LOG=/opt/ibm/wlp/usr/servers/defaultServer/logs/messages.log
```

Without them, those signals show **Not measured** with an explanation. `run-demo.sh` sets both
automatically for the servers created by `start-liberty.sh` (server 1 through the startup settings, server 2 in the request that adds it).

## Your own Liberty server

[`liberty/server.xml`](liberty/server.xml) is the configuration `start-liberty.sh` uses. It enables
`restConnector-2.0`, `monitor-1.0`, `mpHealth-3.1`, `requestTiming-1.0` and `servlet-4.0`, and defines one
**read-only** user (`monitor`, `reader-role`). Both demo servers run this same file; only the name and the ports differ
(`bootstrap.properties` per server). Switch `mpHealth-3.1` / `servlet-4.0` to `mpHealth-4.0` /
`servlet-6.0` on a Liberty release that ships Jakarta EE 10 features. If a feature is missing, only the signals
that depend on it become **Not measured**; the rest keep working. The sample server has no data source, so
"Connection pools" shows Not measured until you add one.

To monitor a Liberty server on another machine, its `server.xml` also needs `host="*"` (or its hostname) on the
`<httpEndpoint>`, because the demo file binds to `localhost` only. The `messages.log`, `server.xml` viewer and disk
signals read the monitor's local filesystem, so leave those paths empty for a remote server.

## Load generator app (drive the dashboard)

[`load-generator/`](load-generator/) is a small Java EE web app (servlet 4.0, no extra Liberty features) deployed to each demo Liberty
server at <http://localhost:9081/load/> (server 1) and <http://localhost:9082/load/> (server 2); the two are independent. It has two sliders that change the load the Liberty JVM is under,
so you can watch the monitor react:

- **CPU load (0-100%)**: one busy worker thread per core, duty-cycled so the Liberty process uses roughly that share of the machine.
  Shows up in *CPU and system* (process CPU %, load average).
- **Memory load (0 MB to 90% of the heap max)**: holds that much live data on the heap. Shows up in *Memory* (heap used / %, GC time).

`start-liberty.sh` builds the WAR (Maven; the load generator itself only needs Java 17) and deploys it. To redeploy into already running servers:

```bash
(cd load-generator && mvn -q package) && for s in monitor-demo monitor-demo-2; do cp load-generator/target/load-generator.war liberty/.runtime/servers/$s/apps/; done
```

Control API (no authentication, Liberty listens on localhost only): `GET /load/api/load`,
`POST /load/api/load?cpu=60&memoryMb=512` (either parameter optional), `POST /load/api/load/reset`.
All load is released on reset and when the app is stopped. Use the reset button before demoing a "healthy" state.

## API

| Endpoint | Method | Returns / Action |
|---|---|---|
| `GET /api/health` | `GET` | `{"status":"ok"}` |
| `GET /api/servers` | `GET` | Home page: every monitored server as `{id, name, baseUrl, status, reachable, error, timestamp, signalCount, warnCount, critCount, info}`. The server configured at startup has id `default` and is always first |
| `POST /api/servers` | `POST` | Add a server: `{name?, baseUrl, user, password, insecureTls, appProbeUrl, messagesLog, diskPaths}`. `baseUrl` must be http(s) and `password` is required (nothing is inherited from the startup server). `201` with the new summary, `400` invalid, `409` when 25 servers are already monitored |
| `POST /api/servers/test` | `POST` | Test a connection for a server that is not added yet; nothing is registered |
| `DELETE /api/servers/{id}` | `DELETE` | Stop monitoring a server (`204`, or `404` if unknown) |
| `GET /api/server` | `GET` | `{"current": {timestamp, overall, reachable, error, collectMs, signals[]}, "connectedServer": "...", "id", "name"}` |
| `GET /api/history` | `GET` | The last 60 snapshots (default), oldest first |
| `GET /api/categories` | `GET` | Section ids and labels in display order |
| `GET /api/logs?lines=300` | `GET` | Tail of the configured `messages.log` (max 2000 lines, last 1 MB; only `*.log` files; the path is never taken from the request) |
| `GET /api/server-xml` | `GET` | `server.xml` found next to the `logs/` folder of the configured `messages.log`; literal passwords/secrets/tokens are masked (`${env.X}` references stay visible) |
| `GET /api/config` | `GET` | Active server connection settings (`baseUrl`, `user`, `hasPassword`, `insecureTls`, etc.) and available local presets (demo server 1, demo server 2, default `9443`, custom) |
| `POST /api/config` | `POST` | Switch connection to a new Liberty server (local or remote) and trigger immediate sampling |
| `POST /api/config/test` | `POST` | Test connection to target Liberty server without switching active monitor |

`/api/server`, `/api/history`, `/api/logs`, `/api/server-xml`, `/api/config` and `/api/config/test` all take an
optional `?server=<id>`; without it they address the first (startup) server, so single-server clients keep working.

### Signal Data Model

A signal is `{id, label, category, value, unit, status, detail}`; `value` is `null` when not
measured. When Liberty is unreachable (including rejected credentials) `reachable` is `false` and
`error` says why; those snapshots are not added to the history.

## Dashboard Features & Error States

- **Home page with several servers:** one tile per Liberty server (status-coloured icon, name, URL, status, warning/critical counts, last reading) and an **Add server** tile. The add dialog mirrors the gear-icon **Connection Configuration** dialog (same fields, labels, advanced settings, collapsible required `server.xml` help and **Close / Test Connection / Connect & Monitor** buttons) plus an optional display name; a trash icon on each tile removes a server. All servers are sampled in parallel, so an unreachable one never delays the others, and at most 25 can be monitored.
- **Per-server dashboard:** clicking a tile opens the dashboard below scoped to that server, with an **All servers** button to go back.
- **Dynamic Server Switching:** Configure and test connection parameters for local or remote Liberty instances directly from the UI header modal (gear icon, shown inside a server's dashboard), which also documents the `server.xml` settings the target server needs.
- **Real-Time Signal Cards:** Categorized by Availability, Startup, Memory, CPU, Disk, Threads, Requests, Connection Pools, and Sessions.
- **Trend Charts:** Live sparklines and charts tracking memory, CPU, latency, and thread metrics over time.

| Situation | What you see |
|---|---|
| First load | Skeleton tiles and chart loaders |
| A server has not been read yet | Its home tile shows **Checking…** in grey (not healthy, not failed) |
| A server is unreachable | Its home tile turns red with **Unreachable** and the reason; the other tiles are unaffected |
| Backend unreachable | "Cannot reach the backend" banner |
| Liberty unreachable / bad credentials | "Liberty is not reachable" banner with the detailed reason and server connection switcher button |
| A feature is not enabled or not readable | The signal shows **Not measured** and why |
| No samples yet | Empty state for the trend charts |

## Tests

```bash
cd backend && mvn test           # 62 tests: collectors, thresholds, REST client against a local HTTP stub, dynamic config & API, log/server.xml reader (no Liberty needed)
cd load-generator && mvn test    # 4 tests: load engine (memory grow/shrink, CPU workers) and request parameter validation
cd db-load-generator && mvn test # 8 tests: database connection, schema init, concurrency, read/write metrics, REST API
```

## Layout

```
backend/    Quarkus 3.40 (Java 21): Java backend + static Carbon dashboard in META-INF/resources/
liberty/    server.xml and a placeholder sample app, shared by both demo servers (runtime files go to liberty/.runtime/servers/monitor-demo[-2])
load-generator/ WAR with the CPU / memory sliders, deployed to Liberty at /load (Maven, Java 17)
scripts/    start-liberty.sh [start|stop|status] [1|2|all], run-demo.sh, stop-demo.sh, probe-liberty.sh, common.sh (helpers they share)
```

## Notes

- **Read-only by design.** The monitor backend only issues `GET` requests and the sample user has the
  `reader` role, so the dashboard cannot change the Liberty server.
- **The load generator deliberately changes the server's load.** It is a separate app on port 9081 with an
  unauthenticated control endpoint. Keep Liberty bound to `localhost` (as `server.xml` does) and remove the
  `load-generator` `<webApplication>` entry from `liberty/server.xml` for anything other than a demo.
- **The API has no authentication**, so it listens on `127.0.0.1` by default. Set `HOST=0.0.0.0` only
  behind an authenticating proxy.
- **`LIBERTY_INSECURE_TLS=true` disables certificate checks** for the Liberty connection only. Use it
  for local demos with Liberty's self-signed certificate; otherwise import the certificate into the
  JVM trust store.
- **Credentials** for the startup server come from environment variables, are sent only to Liberty (not to the app probe
  URL) and are never logged or returned by the API.
- **Servers added from the UI are kept in memory only.** Their credentials are never written to disk, so they are
  gone after a restart and must be added again. A new server never inherits the startup server's password: the
  add form requires its own.
- **Adding a server makes the monitor call the URL you give it.** Only `http://` and `https://` URLs are accepted,
  but because the API has no authentication (see above), keep it on `127.0.0.1` or behind an authenticating proxy.
- **Verified against a real server:** WebSphere Liberty 25.0.0.7 on JDK 21. Liberty's JMX REST connector sends
  numbers as JSON strings (`{"value":"57401288"}`); the collector accepts both forms.
- **Some values are the host's, not Liberty's.** "System memory used" is high on macOS because the OS keeps free
  memory low, and "System CPU" is whatever the JVM's OperatingSystem MBean reports.
- **Git.** `target/` and `liberty/.runtime/` are generated and listed in `.gitignore`.
