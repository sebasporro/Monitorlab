#!/bin/bash
# Check that a Liberty server exposes everything the monitor reads. Read-only: GET requests only.
# With no settings it checks the local server started by ./scripts/start-liberty.sh (https://localhost:9444).
# Another server: LIBERTY_BASE_URL=https://host:9443 LIBERTY_USER=monitor LIBERTY_PASSWORD=... ./scripts/probe-liberty.sh
# Set INSECURE=1 to accept Liberty's default self-signed certificate (local demos only; implied for the local server).
set -u
. "$(dirname "$0")/common.sh"
if [ -z "${LIBERTY_BASE_URL:-}" ]; then
  load_creds
  LIBERTY_BASE_URL="https://localhost:${LIBERTY_HTTPS_PORT:-9444}"
  INSECURE=1
fi
BASE="$LIBERTY_BASE_URL"
USER_NAME="${LIBERTY_USER:-monitor}"
PASS="${LIBERTY_PASSWORD:?Set LIBERTY_PASSWORD (or run ./scripts/start-liberty.sh first)}"
B="$BASE/IBMJMXConnectorREST"
CURL_OPTS=(-s -u "$USER_NAME:$PASS")
[ "${INSECURE:-0}" = "1" ] && CURL_OPTS+=(-k)
c() { curl "${CURL_OPTS[@]}" "$@"; }
code() { c -o /dev/null -w '%{http_code}' "$1"; }

echo "== Health endpoints (feature mpHealth)"
for p in started live ready; do echo "  /health/$p : $(code "$BASE/health/$p")"; done

echo "== JMX REST connector (feature restConnector-2.0)"
echo "  $B : $(code "$B")"

echo "== MBeans the monitor reads (count; 0 means the signal shows as 'Not measured')"
for pattern in \
  'java.lang:type=Runtime' 'java.lang:type=Memory' 'java.lang:type=OperatingSystem' \
  'java.lang:type=Threading' 'java.lang:type=GarbageCollector,*' \
  'WebSphere:type=ThreadPoolStats,*' 'WebSphere:type=HttpServerStats,*' \
  'WebSphere:type=RequestTimingStats,*' 'WebSphere:type=ConnectionPoolStats,*' \
  'WebSphere:type=SessionStats,*'; do
  n=$(c -G "$B/mbeans" --data-urlencode "objectName=$pattern" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "error")
  printf '  %-40s %s\n' "$pattern" "$n"
done

echo "== Sample attribute reads"
c "$B/mbeans/java.lang%3Atype%3DRuntime/attributes/Uptime"; echo
c "$B/mbeans/java.lang%3Atype%3DMemory/attributes/HeapMemoryUsage"; echo
