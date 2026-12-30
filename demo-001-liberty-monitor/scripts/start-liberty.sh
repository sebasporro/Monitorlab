#!/bin/bash
# Step 1 of 2: start the local Liberty servers the monitor reads, localhost only:
#   server 1  monitor-demo    https 9444, http 9081
#   server 2  monitor-demo-2  https 9445, http 9082
#
#   ./scripts/start-liberty.sh [start|stop|status] [1|2|all]     # default: start all
#
# Nothing to set up first:
#   - Liberty is looked up in the usual places; if yours is elsewhere, export LIBERTY_HOME=<the "wlp" folder>.
#   - A JDK 21+ is looked up (or taken from JAVA_HOME).
#   - The password of the read-only "monitor" user is generated on the first start and kept in
#     liberty/.runtime/monitor.env (git-ignored, mode 600). ./scripts/run-demo.sh reads it from there.
#     To choose your own, export LIBERTY_PASSWORD before the first start.
# The server runs from liberty/.runtime, so the Liberty install itself is not modified.
# Both servers share the same "monitor" user and keystore passwords.
# Ports of server 1 can be changed with LIBERTY_HTTP_PORT / LIBERTY_HTTPS_PORT, those of
# server 2 with LIBERTY2_HTTP_PORT / LIBERTY2_HTTPS_PORT.
set -euo pipefail
. "$(dirname "$0")/common.sh"
CMD="${1:-start}"
WHICH="${2:-all}"

case "$WHICH" in
  all)
    # Run each instance in its own process: they only differ in name and ports.
    rc=0
    for n in 1 2; do "$0" "$CMD" "$n" || rc=1; echo; done
    exit $rc ;;
  1) NAME=monitor-demo;   HTTP_PORT="${LIBERTY_HTTP_PORT:-9081}";  HTTPS_PORT="${LIBERTY_HTTPS_PORT:-9444}" ;;
  2) NAME=monitor-demo-2; HTTP_PORT="${LIBERTY2_HTTP_PORT:-9082}"; HTTPS_PORT="${LIBERTY2_HTTPS_PORT:-9445}" ;;
  *) echo "usage: $0 [start|stop|status] [1|2|all]"; exit 2 ;;
esac

if ! WLP="$(find_liberty_home)"; then
  if [ -n "${LIBERTY_HOME:-}" ]; then
    echo "ERROR: $LIBERTY_HOME/bin/server not found." >&2
    case "$LIBERTY_HOME" in
      /path/to/*) echo "       '/path/to/wlp' is only a placeholder: set LIBERTY_HOME to your real Liberty install directory." >&2 ;;
    esac
    echo "       LIBERTY_HOME must be the 'wlp' folder that contains bin/server." >&2
  else
    echo "ERROR: no Liberty install found in the usual places." >&2
    echo "       Install Open Liberty or WebSphere Liberty, then: export LIBERTY_HOME=/path/to/wlp" >&2
    echo "       (the 'wlp' folder that contains bin/server)" >&2
  fi
  exit 1
fi
if [ -n "${LIBERTY_HOME:-}" ] && [ "$LIBERTY_HOME" != "$WLP" ]; then
  echo "Note: LIBERTY_HOME=$LIBERTY_HOME is not a Liberty install; using $WLP instead." >&2
  echo "      (run 'unset LIBERTY_HOME' to drop the stale value from your shell)" >&2
fi
export LIBERTY_HOME="$WLP"

export WLP_USER_DIR="$ROOT/liberty/.runtime"
SERVER_DIR="$WLP_USER_DIR/servers/$NAME"

case "$CMD" in
  start)
    use_jdk21 || { echo "ERROR: JDK 21 or newer not found. Install one or set JAVA_HOME." >&2; exit 1; }
    command -v mvn >/dev/null || { echo "ERROR: mvn not found (needed to build the load generator and, later, the monitor)." >&2; exit 1; }
    command -v zip >/dev/null || { echo "ERROR: zip not found (needed to package the sample app)." >&2; exit 1; }

    if [ ! -f "$CREDS_FILE" ]; then
      create_creds
      # A keystore left by an earlier run belongs to an older password: let Liberty create a fresh one.
      rm -f "$WLP_USER_DIR"/servers/monitor-demo*/resources/security/key.p12
      echo "Created a password for the 'monitor' user: $CREDS_FILE"
    fi
    load_creds
    export WLP_JAVA_HOME_OVERRIDE=1

    if [ ! -d "$SERVER_DIR" ]; then
      "$LIBERTY_HOME/bin/server" create "$NAME" >/dev/null
    fi
    cp "$ROOT/liberty/server.xml" "$SERVER_DIR/server.xml"
    cat > "$SERVER_DIR/bootstrap.properties" <<PROPS
http.port=$HTTP_PORT
https.port=$HTTPS_PORT
PROPS
    mkdir -p "$SERVER_DIR/apps"
    (cd "$ROOT/liberty/sample-app" && rm -f "$SERVER_DIR/apps/sample-app.war" && zip -qr "$SERVER_DIR/apps/sample-app.war" .)
    # Load generator (CPU / memory sliders)
    (cd "$ROOT/load-generator" && mvn -q -B -DskipTests package)
    cp "$ROOT/load-generator/target/load-generator.war" "$SERVER_DIR/apps/load-generator.war"
    # Database load generator (R/W load against local DB)
    if [ -d "$ROOT/db-load-generator" ]; then
      (cd "$ROOT/db-load-generator" && mvn -q -B -DskipTests package)
      cp "$ROOT/db-load-generator/target/db-load-generator.war" "$SERVER_DIR/apps/db-load-generator.war"
    fi
    # Voronoi app (Generative Visual Computing Suite)
    if [ -d "$ROOT/../voronoi-liberty-app" ]; then
      (cd "$ROOT/../voronoi-liberty-app" && mvn -q -B -DskipTests package)
      cp "$ROOT/../voronoi-liberty-app/target/voronoi-app.war" "$SERVER_DIR/apps/voronoi-app.war"
    fi

    "$LIBERTY_HOME/bin/server" start "$NAME"

    # The HTTPS port opens a little after the server reports "started" (the first start also creates the
    # certificate), so wait for it instead of probing once.
    echo -n "Waiting for https://localhost:$HTTPS_PORT "
    code=000
    for _ in $(seq 1 60); do
      code="$(curl -sk -m 5 -u "monitor:$LIBERTY_PASSWORD" -o /dev/null -w '%{http_code}' "https://localhost:$HTTPS_PORT/health/ready" 2>/dev/null || true)"
      [ "$code" = 200 ] || [ "$code" = 401 ] && break
      echo -n "."; sleep 1
    done
    echo
    case "$code" in
      200) echo "Liberty $NAME is up (health/ready = 200, 'monitor' user accepted)." ;;
      401) echo "WARNING: Liberty is up but rejected the 'monitor' password. Stop it, delete $CREDS_FILE and start again." >&2 ;;
      *)   echo "WARNING: Liberty did not answer on https://localhost:$HTTPS_PORT/health/ready (last status '$code'). See $SERVER_DIR/logs/messages.log" >&2 ;;
    esac
    echo "Voronoi app: http://localhost:$HTTP_PORT/   Load generator: http://localhost:$HTTP_PORT/load/   DB Load generator: http://localhost:$HTTP_PORT/dbload/   Sample app: http://localhost:$HTTP_PORT/sample/"
    echo "Next: ./scripts/run-demo.sh   (starts the monitor on http://localhost:8080)"
    ;;
  stop)   "$LIBERTY_HOME/bin/server" stop "$NAME" ;;
  status) "$LIBERTY_HOME/bin/server" status "$NAME" ;;
  *) echo "usage: $0 [start|stop|status] [1|2|all]"; exit 2 ;;
esac
