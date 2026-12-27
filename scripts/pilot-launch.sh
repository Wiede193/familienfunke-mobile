#!/usr/bin/env bash
set -euo pipefail
id=de.familienfunke.app.pilot
pattern='Willkommen zurück|Anmelden|Familienfunke'
if [[ $FF_ANDROID_PILOT == demo ]]; then id=de.familienfunke.app.demo; pattern='Alles mit einer Suche finden|Testfamilie'; fi
sleep 15
adb shell input keyevent 82
adb install "pilot-output/Familienfunke-$FF_ANDROID_PILOT.apk"
adb shell am start -W -n "$id/.MainActivity"
trap 'adb exec-out screencap -p > pilot-start.png' EXIT
for i in {1..15}; do
 sleep 3
 adb shell uiautomator dump /sdcard/window.xml >/dev/null || continue
 adb exec-out cat /sdcard/window.xml > "$RUNNER_TEMP/window.xml"
 if grep -Fq "package=\"$id\"" "$RUNNER_TEMP/window.xml" && grep -Eq "$pattern" "$RUNNER_TEMP/window.xml"; then
   adb shell pidof "$id"
   exit 0
 fi
done
exit 1
