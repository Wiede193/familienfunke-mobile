#!/usr/bin/env bash
# Read-only local verification of an age-encrypted backup; no extraction.
set -euo pipefail
umask 077
fail(){ printf '%s\n' "$1" >&2; exit 1; }
case "${CI:-}" in ''|false|0) ;; *) fail 'Do not decrypt backups in CI.' ;; esac
[[ -z "${GITHUB_ACTIONS:-}" && -z "${RUNNER_ENVIRONMENT:-}" && -z "${GITLAB_CI:-}" && -z "${BUILD_BUILDID:-}" && -z "${JENKINS_URL:-}" ]] || fail 'Do not decrypt backups in CI.'
[[ "${FF_VERIFY_CONFIRM:-}" == LOCAL_NO_EXTRACTION ]] || fail 'Confirm local verification without extraction.'
case "${FF_VERIFY_REF:-}" in trzficaeaczqpizgydbz|cycqdhjvbikrlzgliloo) ;; *) fail 'Unknown project.' ;; esac
for cmd in age python3; do command -v "$cmd" >/dev/null || fail "Missing tool: $cmd"; done
[[ -n "${FF_VERIFY_ARCHIVE:-}" && -f "$FF_VERIFY_ARCHIVE" && -r "$FF_VERIFY_ARCHIVE" ]] || fail 'Encrypted archive not readable.'
[[ -n "${FF_VERIFY_AGE_IDENTITY:-}" && -f "$FF_VERIFY_AGE_IDENTITY" && -r "$FF_VERIFY_AGE_IDENTITY" ]] || fail 'Local age identity not readable.'
# Use absolute arguments so names cannot be interpreted as command options.
archive="$(cd "$(dirname "$FF_VERIFY_ARCHIVE")" && pwd -P)/$(basename "$FF_VERIFY_ARCHIVE")"
identity="$(cd "$(dirname "$FF_VERIFY_AGE_IDENTITY")" && pwd -P)/$(basename "$FF_VERIFY_AGE_IDENTITY")"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
if ! age --decrypt -i "$identity" "$archive" 2>/dev/null | python3 -B "$script_dir/backup_integrity.py" verify-tar "$FF_VERIFY_REF"; then
 fail 'Backup verification failed. No restore was attempted.'
fi
printf '%s\n' 'Encrypted archive and internal checksums verified. Database/Storage restore still required.'
