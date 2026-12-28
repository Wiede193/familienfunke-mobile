#!/usr/bin/env bash
set -euo pipefail
id=de.familienfunke.app.beta
sleep 25
adb shell input keyevent 82
adb logcat -c
adb install "pilot-output/Familienfunke-$FF_ANDROID_PILOT.apk"
adb shell am start -W -n "$id/.MainActivity"
trap 'adb exec-out screencap -p > pilot-final.png' EXIT
xml="$RUNNER_TEMP/window.xml"
see() {
 for i in {1..15}; do
   sleep 2
   adb shell uiautomator dump /sdcard/window.xml >/dev/null || continue
   adb exec-out cat /sdcard/window.xml > "$xml"
   if grep -q 'Quickstep' "$xml" && grep -q 'android:id/aerr_close' "$xml"; then
     echo 'Dismiss emulator launcher warning'
     tap 'Close app'
     continue
   fi
   if grep -Fq "package=\"$id\"" "$xml" && grep -Fq "$1" "$xml"; then echo "PASS: $1"; return 0; fi
 done
 echo "Missing label: $1"
 grep -oE '(package|resource-id)="[^"]+"' "$xml" | sort -u | head -30 || true
 adb logcat -d -s AndroidRuntime:E ReactNativeJS:E | grep -E "FATAL EXCEPTION|TypeError|ReferenceError|Invariant Violation|SyntaxError" | cut -c 1-160 | tail -10 || true
 return 1
}
tap() {
 local point
 point=$(python3 - "$xml" "$1" <<'PY'
import re,sys,xml.etree.ElementTree as ET
for el in ET.parse(sys.argv[1]).iter('node'):
 if sys.argv[2] in [el.get('content-desc'),el.get('text')] and el.get('clickable')=='true':
  x,y,r,b=map(int,re.findall(r'\d+',el.get('bounds')))
  print((x+r)//2,(y+b)//2)
  break
else: sys.exit('Missing clickable element: '+sys.argv[2])
PY
 )
 adb shell input tap $point
}
see 'Code anfordern'
grep -q 'E-Mail-Adresse' "$xml"
adb exec-out screencap -p > pilot-start.png
tap 'Code anfordern'
see 'gültige E-Mail-Adresse'
adb exec-out screencap -p > pilot-error.png
tap 'E-Mail-Adresse'
adb shell input text 'familie@example.invalid'
if adb shell dumpsys input_method | grep -qE "mInputShown=true|mIsInputViewShown=true"; then adb shell input keyevent KEYCODE_BACK; fi
see 'Ich habe einen Code'
tap 'Ich habe einen Code'
see 'Code bestätigen'
grep -q 'E-Mail-Code' "$xml"
adb exec-out screencap -p > pilot-code.png
tap 'Code bestätigen'
see 'Ziffern aus der E-Mail'
tap 'Adresse ändern'
see 'Code anfordern'
adb shell settings put system font_scale 2.0
sleep 5
see 'E-Mail-Adresse'
adb exec-out screencap -p > pilot-large.png
adb shell input swipe 500 1800 500 280 700
see 'Hilfe zur Anmeldung'
adb shell pidof "$id"
