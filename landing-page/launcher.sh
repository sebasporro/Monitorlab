#!/bin/bash
# Runs ONE of three fixed demo actions. Called by "Liberty Demo Launcher.app" (libertydemo:// links on the
# landing page). The action name is matched against an allowlist; nothing from the link reaches a command line.
#
#   launcher.sh start-monitor | start-liberty | stop-demo
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
DEMO="$HERE/../demo-001-liberty-monitor"
LOGS="$HERE/.logs"
mkdir -p "$LOGS"

# Apps launched from Finder have a minimal PATH: borrow the one from your login shell (mvn, java...).
SHELL_PATH="$(/bin/zsh -ilc 'echo $PATH' </dev/null 2>/dev/null | tail -1)"
export PATH="${SHELL_PATH:+$SHELL_PATH:}$HOME/Maven/apache-maven-3.9.6/bin:$HOME/maven/apache-maven-3.9.6/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

case "${1:-}" in
  start-monitor) NAME=monitor; CMD=("$DEMO/scripts/run-demo.sh") ;;
  start-liberty) NAME=liberty; CMD=("$DEMO/scripts/start-liberty.sh" start all) ;;
  stop-demo)     NAME=stop;    CMD=("$DEMO/scripts/stop-demo.sh") ;;
  *) echo "unknown action" >&2; exit 2 ;;
esac

cd "$DEMO"
exec >"$LOGS/$NAME.log" 2>&1
echo "$(date) $NAME: ${CMD[*]}"
exec "${CMD[@]}"
