#!/usr/bin/env bash
set -euo pipefail
[[ "$RUNNER_ENVIRONMENT" == github-hosted && "$EXPO_PUBLIC_FF_PILOT" == "$FF_ANDROID_PILOT" ]]
case "$FF_ANDROID_PILOT" in
  test)
    export EXPO_PUBLIC_FF_STAGING_ONLY=1
    export EXPO_PUBLIC_SUPABASE_URL="$(node -p "require('./eas.json').build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_URL")"
    export EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$(node -p "require('./eas.json').build['mfa-staging'].env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY")"
    id=de.familienfunke.app.beta
    ;;
  demo)
    cp qa-fixtures/supabase-member.js supabase.js
    id=de.familienfunke.app.demo
    ;;
  *) exit 1 ;;
esac
npx --no-install expo prebuild --platform android --no-install --clean
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64 --no-daemon)
tools=$(find "$ANDROID_HOME/build-tools" -name apksigner | sort -V | tail -1)
mkdir -p pilot-output
apk="pilot-output/Familienfunke-$FF_ANDROID_PILOT.apk"
# Replace the template signature with an ephemeral pilot-only key. No credentials in artifacts.
umask 077
keystore="$RUNNER_TEMP/ff-pilot.p12"
trap 'rm -f "$keystore"' EXIT
export FF_PASS="$(openssl rand -hex 24)"
keytool -genkeypair -keystore "$keystore" -storepass:env FF_PASS -keypass:env FF_PASS -alias pilot -keyalg RSA -keysize 3072 -validity 365 -dname "CN=Familienfunke Internal Pilot"
"$tools" sign --ks "$keystore" --ks-pass env:FF_PASS --v4-signing-enabled false --out "$apk" android/app/build/outputs/apk/release/app-release.apk
unset FF_PASS
"$tools" verify --verbose --print-certs "$apk" | tee pilot-output/signature.txt
"$(dirname "$tools")/aapt" dump badging "$apk" > pilot-output/manifest.txt
grep -F "package: name='$id'" pilot-output/manifest.txt
grep 'native-code:' pilot-output/manifest.txt | grep arm64-v8a | grep x86_64
if grep -E 'application-debuggable|android.permission.(RECORD_AUDIO|SYSTEM_ALERT_WINDOW)' pilot-output/manifest.txt; then exit 1; fi
if [[ $FF_ANDROID_PILOT == demo ]]; then
  ! grep -F 'android.permission.INTERNET' pilot-output/manifest.txt || exit 1
else
  unzip -p "$apk" assets/index.android.bundle > "$RUNNER_TEMP/pilot.bundle"
  grep -aFq "$EXPO_PUBLIC_SUPABASE_URL" "$RUNNER_TEMP/pilot.bundle"
  grep -aFq "$EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY" "$RUNNER_TEMP/pilot.bundle"
  grep -aFq 'signInWithOtp' "$RUNNER_TEMP/pilot.bundle"
  grep -aFq 'verifyOtp' "$RUNNER_TEMP/pilot.bundle"
  grep -F 'android.permission.INTERNET' pilot-output/manifest.txt
  if grep -aEq 'cycqdhjvbikrlzgliloo|QA fixture: unsupported' "$RUNNER_TEMP/pilot.bundle"; then exit 1; fi
fi
git rev-parse HEAD > pilot-output/checkout.txt
sha256sum "$apk" | tee pilot-output/checksum.txt
