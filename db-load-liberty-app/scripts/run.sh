#!/usr/bin/env bash
set -e

# Script to run Database Load Generator on Open Liberty (Server 2 port 9082)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

cd "${APP_DIR}"

echo "============================================================"
echo " Starting Database Load Generator on Open Liberty (9082)... "
echo "============================================================"

# Auto-detect or adjust JAVA_HOME for Java 17+
if command -v /usr/libexec/java_home &> /dev/null; then
    DETECTED_JAVA=$(/usr/libexec/java_home -v 17 2>/dev/null || /usr/libexec/java_home -v 21 2>/dev/null || true)
    if [ -n "${DETECTED_JAVA}" ]; then
        export JAVA_HOME="${DETECTED_JAVA}"
    fi
fi

if [ -z "${JAVA_HOME}" ] || [ ! -d "${JAVA_HOME}" ]; then
    if [ -d "$HOME/.sdkman/candidates/java/17.0.15-sem" ]; then
        export JAVA_HOME="$HOME/.sdkman/candidates/java/17.0.15-sem"
    elif [ -d "$HOME/Library/Java/JavaVirtualMachines/jdk-21.0.13.0/Contents/Home" ]; then
        export JAVA_HOME="$HOME/Library/Java/JavaVirtualMachines/jdk-21.0.13.0/Contents/Home"
    elif [ -d "/Library/Java/JavaVirtualMachines/ibm-semeru-open-21.jdk/Contents/Home" ]; then
        export JAVA_HOME="/Library/Java/JavaVirtualMachines/ibm-semeru-open-21.jdk/Contents/Home"
    fi
fi
export PATH="${JAVA_HOME}/bin:$HOME/Maven/apache-maven-3.9.6/bin:${PATH}"
echo "Using JAVA_HOME: ${JAVA_HOME}"

echo "Running mvn liberty:run..."
mvn liberty:run
