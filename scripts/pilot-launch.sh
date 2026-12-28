#!/usr/bin/env bash
set -euo pipefail
id=de.familienfunke.app.beta
sleep 15
adb shell input keyevent 82
adb install "pilot-output/Familienfunke-$FF_ANDROID_PILOT.apk"
adb shell am start -W -n "$id/.MainActivity"
trap 'adb exec-out screencap -p > pilot-final.png' EXIT
xml="$RUNNER_TEMP/window.xml"
see() {
 for i in {1..15}; do
   sleep 2
   adb shell uiautomator dump /sdcard/window.xml >/dev/null || continue
   adb exec-out cat /sdcard/window.xml > "$xml"
   if grep -Fq "package=\"$id\"" "$xml" && grep -Fq "$1" "$xml"; then return 0; fi
 done
 echo "Missing label: $1"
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
adb shell input keyevent KEYCODE_BACK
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
