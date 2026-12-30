#!/bin/bash
# Helpers shared by start-liberty.sh, run-demo.sh and probe-liberty.sh. Sourced, not run.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Credentials of the local demo server. Created by start-liberty.sh on its first start (git-ignored, mode 600).
CREDS_FILE="$ROOT/liberty/.runtime/monitor.env"

java_major() { "$1" -version 2>&1 | sed -n '1s/.*version "\([0-9]*\)\(\.[0-9]*\)*.*/\1/p'; }

# Quarkus 3 needs JDK 21+. Use JAVA_HOME if it is already 21+, otherwise look in the usual places.
# Sets JAVA_HOME and PATH; returns 1 when no JDK 21+ is found.
use_jdk21() {
  local c
  if command -v /usr/libexec/java_home >/dev/null 2>&1; then
    c="$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
    if [ -n "$c" ] && [ -x "$c/bin/java" ]; then
      export JAVA_HOME="$c"
      export PATH="$JAVA_HOME/bin:$PATH"
      return 0
    fi
  fi
  for c in "${JAVA_HOME:-}" "$HOME/Library/Java/JavaVirtualMachines"/*/Contents/Home "$HOME/.sdkman/candidates/java"/* /Library/Java/JavaVirtualMachines/*/Contents/Home /usr/lib/jvm/*; do
    [ -x "$c/bin/java" ] || continue
    if [ "$(java_major "$c/bin/java")" -ge 21 ] 2>/dev/null; then
      export JAVA_HOME="$c"
      export PATH="$JAVA_HOME/bin:$PATH"
      return 0
    fi
  done
  return 1
}

# Ensures mvn is in PATH if installed in common user locations
if ! command -v mvn >/dev/null 2>&1; then
  for m in "$HOME/Maven"/apache-maven-*/bin "$HOME/maven"/apache-maven-*/bin /opt/homebrew/bin /usr/local/bin; do
    if [ -x "$m/mvn" ]; then
      export PATH="$m:$PATH"
      break
    fi
  done
fi

# Prints the Liberty install directory (the "wlp" folder that contains bin/server).
# LIBERTY_HOME wins when it is valid; a stale or placeholder value (e.g. /path/to/wlp left in the shell)
# is ignored and the usual install locations are tried instead.
find_liberty_home() {
  local c
  if [ -n "${LIBERTY_HOME:-}" ] && [ -x "$LIBERTY_HOME/bin/server" ]; then
    echo "$LIBERTY_HOME"; return 0
  fi
  for c in "$HOME/wasliberty/wlp" "$HOME/wlp" "$HOME/liberty/wlp" "$HOME/openliberty/wlp" /opt/ibm/wlp /opt/ol/wlp /usr/local/wlp; do
    [ -x "$c/bin/server" ] && { echo "$c"; return 0; }
  done
  return 1
}

rand_secret() { head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n'; }

# Saves the passwords of the demo server's "monitor" user and its keystore: the ones in the environment
# if the caller chose them, otherwise new random ones.
create_creds() {
  mkdir -p "$(dirname "$CREDS_FILE")"
  ( umask 077
    printf 'LIBERTY_PASSWORD=%s\nLIBERTY_KEYSTORE_PASSWORD=%s\n' \
      "${LIBERTY_PASSWORD:-$(rand_secret)}" "${LIBERTY_KEYSTORE_PASSWORD:-$(rand_secret)}" > "$CREDS_FILE" )
}

# Exports LIBERTY_PASSWORD and LIBERTY_KEYSTORE_PASSWORD: the environment wins, then the saved file.
# Values are read with sed, never executed. Either may stay empty when neither source has it.
load_creds() {
  local key val
  for key in LIBERTY_PASSWORD LIBERTY_KEYSTORE_PASSWORD; do
    val="${!key:-}"
    if [ -z "$val" ] && [ -f "$CREDS_FILE" ]; then
      val="$(sed -n "s/^$key=//p" "$CREDS_FILE" | head -1)"
    fi
    [ -n "$val" ] && export "$key=$val"
  done
  return 0
}
