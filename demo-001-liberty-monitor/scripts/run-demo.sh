#!/bin/bash
# Step 2 of 2: build and start the monitor: one Quarkus jar that serves both the API and the dashboard.
#
#   ./scripts/run-demo.sh          # dashboard on http://localhost:8080 (Ctrl+C to stop)
#   ./scripts/run-demo.sh dev      # Quarkus live-reload dev mode (hot reload)
#
# With no settings it monitors the local server started by ./scripts/start-liberty.sh: URL, user, password,
# messages.log and disk are filled in for you. To monitor another Liberty server instead, set
# LIBERTY_BASE_URL, LIBERTY_USER and LIBERTY_PASSWORD (and LIBERTY_INSECURE_TLS=true for a self-signed
# certificate). See .env.example for every setting. More servers can be added from the home page.
#
# When the second local server (monitor-demo-2, https 9445, see start-liberty.sh) exists, it is added as a
# second tile automatically once the monitor is up. Set SKIP_SECOND_SERVER=1 to not do that.
set -euo pipefail
. "$(dirname "$0")/common.sh"
MODE="${1:-}"

use_jdk21 || { echo "ERROR: JDK 21 or newer not found. Install one or set JAVA_HOME." >&2; exit 1; }
command -v mvn >/dev/null || { echo "ERROR: mvn not found." >&2; exit 1; }

LOCAL_SERVER="$ROOT/liberty/.runtime/servers/monitor-demo"
LOCAL_SERVER_2="$ROOT/liberty/.runtime/servers/monitor-demo-2"
ADD_SECOND=0
if [ -z "${LIBERTY_BASE_URL:-}" ]; then
  # Local demo server: the saved password is only ever used for this one, never for a URL you set yourself.
  load_creds
  if [ -z "${LIBERTY_PASSWORD:-}" ]; then
    echo "ERROR: no Liberty to monitor yet. Run ./scripts/start-liberty.sh first." >&2
    echo "       (To monitor an existing server instead, set LIBERTY_BASE_URL, LIBERTY_USER and LIBERTY_PASSWORD.)" >&2
    exit 1
  fi
  export LIBERTY_BASE_URL="https://localhost:${LIBERTY_HTTPS_PORT:-9444}"
  export LIBERTY_INSECURE_TLS="${LIBERTY_INSECURE_TLS:-true}"
  if [ -d "$LOCAL_SERVER" ]; then
    export LIBERTY_MESSAGES_LOG="${LIBERTY_MESSAGES_LOG:-$LOCAL_SERVER/logs/messages.log}"
    export LIBERTY_DISK_PATHS="${LIBERTY_DISK_PATHS:-$LOCAL_SERVER}"
  fi
  [ -d "$LOCAL_SERVER_2" ] && [ "${SKIP_SECOND_SERVER:-0}" != 1 ] && ADD_SECOND=1
else
  : "${LIBERTY_PASSWORD:?Set LIBERTY_PASSWORD (password of the Liberty user for $LIBERTY_BASE_URL)}"
fi

# Adds the second local Liberty server as another tile once the monitor answers. Servers added at runtime live
# in memory only, so this runs on every start. The password goes through stdin, never the command line.
add_second_server() {
  local port="${PORT:-8080}" i
  for i in $(seq 1 240); do
    curl -sf -m 2 "http://127.0.0.1:$port/api/health" >/dev/null 2>&1 && break
    sleep 1
  done
  curl -s -m 10 "http://127.0.0.1:$port/api/servers" | grep -q "localhost:${LIBERTY2_HTTPS_PORT:-9445}" && return 0
  printf '{"name":"monitor-demo-2","baseUrl":"https://localhost:%s","user":"monitor","password":"%s","insecureTls":true,"appProbeUrl":"http://localhost:%s/sample/","messagesLog":"%s","diskPaths":["%s"]}' \
    "${LIBERTY2_HTTPS_PORT:-9445}" "$LIBERTY_PASSWORD" "${LIBERTY2_HTTP_PORT:-9082}" \
    "$LOCAL_SERVER_2/logs/messages.log" "$LOCAL_SERVER_2" |
    curl -s -m 10 -o /dev/null -X POST -H 'Content-Type: application/json' --data-binary @- "http://127.0.0.1:$port/api/servers"
}
if [ "$ADD_SECOND" = 1 ]; then
  add_second_server >/dev/null 2>&1 &
fi

if [ "$MODE" = "dev" ]; then
  echo "Starting Quarkus in dev mode (hot reload at http://localhost:${PORT:-8080})..."
  cd "$ROOT/backend"
  exec mvn quarkus:dev
fi

(cd "$ROOT/backend" && mvn -q -B -DskipTests package)

echo
echo "Dashboard: http://localhost:${PORT:-8080}"
echo "Ctrl+C to stop."
cd "$ROOT/backend"
exec java -jar target/quarkus-app/quarkus-run.jar
