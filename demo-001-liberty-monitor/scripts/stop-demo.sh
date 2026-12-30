#!/bin/bash
# Stop every demo component: the Quarkus monitor (jar or dev mode) and the two local Liberty servers
# (which also host sample-app and the load generator).
#
#   ./scripts/stop-demo.sh
#
# LIBERTY_HOME is optional: if unset it is derived from the running Liberty process.
# No password is needed to stop.
set -uo pipefail
. "$(dirname "$0")/common.sh"
use_jdk21 || true
export WLP_JAVA_HOME_OVERRIDE=1
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# Wait up to $2 seconds for pid $1 to exit. Returns 0 if it exited.
wait_exit() { local i; for ((i = 0; i < $2 * 2; i++)); do kill -0 "$1" 2>/dev/null || return 0; sleep 0.5; done; return 1; }

# Process ids matching a command-line pattern whose working directory is under $ROOT/backend.
backend_pids() {
  local p
  for p in $(pgrep -f "$1" || true); do
    if lsof -a -p "$p" -d cwd -Fn 2>/dev/null | grep -q "^n$ROOT/backend"; then echo "$p"; fi
  done
}

echo "== Monitor (Quarkus) =="
PIDS="$(backend_pids 'quarkus-run\.jar|quarkus:dev|quarkus-dev' | sort -u)"
if [ -z "$PIDS" ]; then
  echo "not running"
else
  for p in $PIDS; do
    kill "$p" 2>/dev/null
    if wait_exit "$p" 10; then echo "stopped pid $p"; else kill -9 "$p" 2>/dev/null; echo "killed pid $p"; fi
  done
fi

for NAME in monitor-demo monitor-demo-2; do
echo "== Liberty ($NAME) =="
LPID="$(pgrep -f "ws-server\.jar $NAME\$" | head -1 || true)"
if [ -z "$LPID" ]; then
  echo "not running"
else
  if [ -z "${LIBERTY_HOME:-}" ]; then
    LIBERTY_HOME="$(ps -o command= -p "$LPID" | sed -n 's#.* -jar \(.*\)/bin/tools/ws-server\.jar.*#\1#p')"
  fi
  if [ -x "${LIBERTY_HOME:-}/bin/server" ]; then
    WLP_USER_DIR="$ROOT/liberty/.runtime" "$LIBERTY_HOME/bin/server" stop "$NAME" || true
  fi
  if kill -0 "$LPID" 2>/dev/null; then
    kill "$LPID" 2>/dev/null
    wait_exit "$LPID" 20 || { kill -9 "$LPID" 2>/dev/null; echo "killed pid $LPID"; }
  fi
  echo "stopped"
fi
done

echo
echo "Remaining demo ports:"
for port in 8080 9081 9082 9444 9445; do
  if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then echo "  $port still in use"; else echo "  $port free"; fi
done
