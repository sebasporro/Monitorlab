#!/bin/bash
# One-time setup: builds "Liberty Demo Launcher.app" next to this script and registers the libertydemo://
# link type with macOS. After that, index.html works straight from disk (file://), no server needed.
#
#   ./landing-page/install-launcher.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$HERE/Liberty Demo Launcher.app"
chmod +x "$HERE/launcher.sh"
rm -rf "$APP"

osacompile -o "$APP" -e '
on open location theURL
  set known to {"libertydemo://start-monitor", "libertydemo://start-liberty", "libertydemo://stop-demo"}
  repeat with k in known
    if theURL is (k as text) or theURL is ((k as text) & "/") then
      set action to text 15 thru -1 of (k as text)
      set myDir to do shell script "dirname " & quoted form of POSIX path of (path to me)
      set launcherScript to myDir & "/launcher.sh"
      do shell script "nohup /bin/bash " & quoted form of launcherScript & " " & action & " >/dev/null 2>&1 &"
      return
    end if
  end repeat
end open location
on run
  display dialog "Liberty Demo Launcher is ready. Use the buttons on the landing page." buttons {"OK"} default button 1
end run'

PLIST="$APP/Contents/Info.plist"
P=/usr/libexec/PlistBuddy
$P -c "Add :CFBundleIdentifier string com.ibm.demo.liberty-launcher" "$PLIST" 2>/dev/null || $P -c "Set :CFBundleIdentifier com.ibm.demo.liberty-launcher" "$PLIST"
$P -c "Add :LSUIElement bool true" "$PLIST" 2>/dev/null || true
$P -c "Delete :CFBundleURLTypes" "$PLIST" 2>/dev/null || true
$P -c "Add :CFBundleURLTypes array" "$PLIST"
$P -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
$P -c "Add :CFBundleURLTypes:0:CFBundleURLName string Liberty demo launcher" "$PLIST"
$P -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
$P -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string libertydemo" "$PLIST"

codesign --force --deep -s - "$APP" >/dev/null 2>&1 || true
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP"
echo "Installed: $APP"
echo "The first click on a landing page button may ask to allow opening it: tick 'remember' / always allow."
