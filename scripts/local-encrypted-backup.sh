#!/usr/bin/env bash
# Read-only backup from the explicitly chosen Supabase project.
# Run on a trusted LOCAL machine, never CI. Plaintext work must stay
# on an operator-provided encrypted, non-synced volume.
set -euo pipefail
umask 077
fail(){ printf '%s\n' "$1" >&2; exit 1; }
case "${CI:-}" in ''|false|0) ;; *) fail 'Do not run backups in CI.' ;; esac
[[ -z "${GITHUB_ACTIONS:-}" && -z "${RUNNER_ENVIRONMENT:-}" && -z "${GITLAB_CI:-}" && -z "${BUILD_BUILDID:-}" && -z "${JENKINS_URL:-}" ]] || fail 'Do not run backups in CI.'
: "${FF_BACKUP_REF:?Set project ref}"
: "${FF_BACKUP_DB_URL:?Set local database connection URL}"
: "${FF_BACKUP_ROOT:?Set encrypted local volume directory}"
: "${FF_BACKUP_AGE_RECIPIENT:?Set age public recipient}"
: "${FF_BACKUP_S3_ACCESS_KEY:?Set local S3 access key}"
: "${FF_BACKUP_S3_SECRET_KEY:?Set local S3 secret key}"
[[ "${FF_BACKUP_CONFIRM:-}" == "ENCRYPTED_LOCAL_VOLUME" ]] || fail 'Confirm encrypted, non-synced local volume.'
case "$FF_BACKUP_REF" in
 trzficaeaczqpizgydbz) ;;
 cycqdhjvbikrlzgliloo) [[ "${FF_BACKUP_PRODUCTION_CONFIRM:-}" == "READ_ONLY_PRODUCTION_BACKUP" ]] || fail 'Production backup needs explicit confirmation.' ;;
 *) fail 'Unknown project.' ;;
esac
for cmd in node python3 supabase rclone age tar git; do command -v "$cmd" >/dev/null || fail "Missing tool: $cmd"; done
# Validate exact project before any remote request. Do not print URL or credentials.
node --input-type=module - <<'JS'
const r=process.env.FF_BACKUP_REF;
try{
 const u=new URL(process.env.FF_BACKUP_DB_URL);
 if(!['postgresql:','postgres:'].includes(u.protocol)||u.port!=='5432'||u.pathname!=='/postgres'||!u.password)throw Error();
 const direct=u.hostname==='db.'+r+'.supabase.co'&&['postgres','postgres.'+r].includes(u.username);
 const pool=/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname)&&u.username==='postgres.'+r;
 if(!direct&&!pool)throw Error();
 if(u.hash||[...u.searchParams.keys()].some(k=>!['sslmode','sslrootcert'].includes(k))||u.searchParams.getAll('sslmode').length!==1||u.searchParams.getAll('sslrootcert').length!==1||u.searchParams.get('sslmode')!=='verify-full'||!u.searchParams.get('sslrootcert'))throw Error();
}catch{console.error('Database URL must match project and use TLS verification with root certificate.');process.exit(1);}
JS
[[ -d "$FF_BACKUP_ROOT" && -w "$FF_BACKUP_ROOT" ]] || fail 'Local backup directory not writable.'
root="$(cd "$FF_BACKUP_ROOT" && pwd -P)"
[[ "$root" != / ]] || fail 'Backup directory must not be filesystem root.'
if git -C "$root" rev-parse --is-inside-work-tree >/dev/null 2>&1; then fail 'Backup directory must be outside Git.'; fi
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
output="$root/familienfunke-$FF_BACKUP_REF-$stamp.tar.age"
[[ ! -e "$output" ]] || fail 'Backup already exists.'
work="$(mktemp -d "$root/.ff-work.XXXXXXXX")"
cleanup(){ rm -rf -- "$work"; }
trap cleanup EXIT
# Do not display dump logs; provider errors may contain private identifiers.
# CLI and S3 clients must be installed locally and version-checked by operator.
supabase db dump --db-url "$FF_BACKUP_DB_URL" -f "$work/roles.sql" --role-only >"$work/roles.log" 2>&1 || fail 'Role dump failed.'
supabase db dump --db-url "$FF_BACKUP_DB_URL" -f "$work/schema.sql" >"$work/schema.log" 2>&1 || fail 'Schema dump failed.'
supabase db dump --db-url "$FF_BACKUP_DB_URL" -f "$work/data.sql" --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes" >"$work/data.log" 2>&1 || fail 'Data dump failed.'
for f in roles schema data; do [[ -s "$work/$f.sql" ]] || fail 'Empty database dump.'; done
rm -f -- "$work/"*.log
# Explicit isolated rclone configuration, with credentials from local env only.
export RCLONE_CONFIG_FFBACKUP_TYPE=s3
export RCLONE_CONFIG_FFBACKUP_PROVIDER=Other
export RCLONE_CONFIG_FFBACKUP_ENDPOINT="https://$FF_BACKUP_REF.storage.supabase.co/storage/v1/s3"
export RCLONE_CONFIG_FFBACKUP_REGION=eu-central-1
export RCLONE_CONFIG_FFBACKUP_ACCESS_KEY_ID="$FF_BACKUP_S3_ACCESS_KEY"
export RCLONE_CONFIG_FFBACKUP_SECRET_ACCESS_KEY="$FF_BACKUP_S3_SECRET_KEY"
export RCLONE_CONFIG_FFBACKUP_FORCE_PATH_STYLE=true
mkdir -p "$work/storage"
for bucket in familienfunke-photos ff-market-photos; do
 mkdir -p "$work/storage/$bucket"
 rclone --config /dev/null copy "ffbackup:$bucket" "$work/storage/$bucket" --transfers 2 --checkers 2 --quiet >"$work/copy.log" 2>&1 || fail 'Storage download failed.'
 rclone --config /dev/null check "ffbackup:$bucket" "$work/storage/$bucket" --download --checkers 2 --quiet >"$work/check.log" 2>&1 || fail 'Storage verification failed; source may have changed.'
done
rm -f -- "$work/copy.log" "$work/check.log"
# Manifest contains no credentials. All object names and data stay inside archive.
printf 'project=%s\nutc=%s\nstorage_check=download_compare\nconsistency=non_atomic\n' "$FF_BACKUP_REF" "$stamp" >"$work/manifest.txt"
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
python3 -B "$script_dir/backup_integrity.py" manifest "$work" || fail 'Checksum manifest failed.'
tar -C "$work" -cf - roles.sql schema.sql data.sql storage manifest.txt checksums.json | age -r "$FF_BACKUP_AGE_RECIPIENT" -o "$work/archive.age" || fail 'Encryption failed.'
[[ -s "$work/archive.age" ]] || fail 'Empty encrypted archive.'
ln -- "$work/archive.age" "$output" || fail 'Backup publication failed or archive already exists.'
printf 'Encrypted archive created. Restore verification still required.\n'
