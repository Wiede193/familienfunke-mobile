#!/usr/bin/env bash
# Synthetic-only disaster recovery rehearsal. No input archive, remote host or secret.
set -euo pipefail
umask 077
[[ $# == 0 && "${CI:-}" == true && "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted && "${FF_SYNTHETIC_RESTORE:-}" == DISPOSABLE_FIXTURES_ONLY ]] || { echo 'Synthetic GitHub-hosted CI only'; exit 1; }
[[ "${GITHUB_RUN_ID:-}" =~ ^[0-9]+$ && "${GITHUB_RUN_ATTEMPT:-}" =~ ^[0-9]+$ ]] || exit 1
[[ -z "${FF_BACKUP_DB_URL:-}${FF_BACKUP_S3_ACCESS_KEY:-}${FF_BACKUP_S3_SECRET_KEY:-}${FF_VERIFY_ARCHIVE:-}${FF_VERIFY_AGE_IDENTITY:-}" ]] || exit 1
unset DOCKER_HOST DOCKER_CONTEXT
docker_cmd=(docker --host unix:///var/run/docker.sock)
work="$(mktemp -d)"
source="ff-fixture-source-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
target="ff-fixture-target-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
created_source=false
created_target=false
cleanup(){
 if "$created_target"; then "${docker_cmd[@]}" rm -f -v "$target" >/dev/null 2>&1 || true; fi
 if "$created_source"; then "${docker_cmd[@]}" rm -f -v "$source" >/dev/null 2>&1 || true; fi
 rm -rf -- "$work"
}
trap cleanup EXIT
ref=trzficaeaczqpizgydbz
start=$(date +%s)
"${docker_cmd[@]}" run -d --network none --name "$source" -e POSTGRES_USER=ff_source_admin -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17 >/dev/null
created_source=true
"${docker_cmd[@]}" run -d --network none --name "$target" -e POSTGRES_USER=ff_target_admin -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17 >/dev/null
created_target=true
wait_db(){
 for i in $(seq 1 60); do
  if "${docker_cmd[@]}" exec "$1" pg_isready -h 127.0.0.1 -U "$2" -d postgres >/dev/null 2>&1; then return 0; fi
  sleep 1
 done
 return 1
}
wait_db "$source" ff_source_admin
wait_db "$target" ff_target_admin
for name in "$source" "$target"; do
 [[ "$("${docker_cmd[@]}" inspect --format '{{.HostConfig.NetworkMode}}' "$name")" == none ]] || exit 1
done
src(){ "${docker_cmd[@]}" exec -i "$source" "$@"; }
dst(){ "${docker_cmd[@]}" exec -i "$target" "$@"; }
src createdb -U ff_source_admin ff_fixture
src psql -X -v ON_ERROR_STOP=1 -U ff_source_admin -d ff_fixture <<'SQL'
CREATE ROLE ff_reader NOLOGIN;
CREATE TABLE fixture_record(id integer PRIMARY KEY, owner_label text NOT NULL, body text NOT NULL);
INSERT INTO fixture_record VALUES (1,'A','synthetic A'),(2,'B','synthetic B');
ALTER TABLE fixture_record ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_fixture ON fixture_record FOR SELECT TO ff_reader USING (owner_label=current_setting('ff.fixture_owner',true));
GRANT SELECT ON fixture_record TO ff_reader;
SQL
mkdir -p "$work/input/storage/familienfunke-photos" "$work/input/storage/ff-market-photos"
printf 'synthetic profile file\n' >"$work/input/storage/familienfunke-photos/fixture.jpg"
printf 'synthetic market file\n' >"$work/input/storage/ff-market-photos/fixture.jpg"
src pg_dumpall --roles-only --no-role-passwords -U ff_source_admin >"$work/input/roles.sql"
src pg_dump --schema-only -U ff_source_admin ff_fixture >"$work/input/schema.sql"
src pg_dump --data-only -U ff_source_admin ff_fixture >"$work/input/data.sql"
printf 'project=%s\nutc=%s\nstorage_check=download_compare\nconsistency=non_atomic\nfixture_only=true\n' "$ref" "$(date -u +%Y%m%dT%H%M%SZ)" >"$work/input/manifest.txt"
python3 -B scripts/backup_integrity.py manifest "$work/input"
age-keygen -o "$work/key" 2>/dev/null
age-keygen -o "$work/wrong-key" 2>/dev/null
recipient="$(age-keygen -y "$work/key")"
tar -C "$work/input" -cf - roles.sql schema.sql data.sql storage manifest.txt checksums.json | age -r "$recipient" -o "$work/fixture.tar.age"
age --decrypt -i "$work/key" "$work/fixture.tar.age" | python3 -B scripts/backup_integrity.py verify-tar "$ref"
echo 'PASS encrypted archive and manifest'
if age --decrypt -i "$work/wrong-key" "$work/fixture.tar.age" 2>/dev/null | python3 -B scripts/backup_integrity.py verify-tar "$ref" 2>/dev/null; then exit 1; fi
echo 'PASS wrong key rejected'
python3 - "$work/fixture.tar.age" "$work/truncated.age" <<'PY'
from pathlib import Path
import sys
data=Path(sys.argv[1]).read_bytes()
Path(sys.argv[2]).write_bytes(data[:-32])
PY
if age --decrypt -i "$work/key" "$work/truncated.age" 2>/dev/null | python3 -B scripts/backup_integrity.py verify-tar "$ref" 2>/dev/null; then exit 1; fi
echo 'PASS truncated encrypted archive rejected'
# Extract ONLY the freshly generated synthetic archive, never a supplied backup.
mkdir "$work/restored"
age --decrypt -i "$work/key" "$work/fixture.tar.age" | tar -C "$work/restored" --no-same-owner --no-same-permissions -xf -
dst psql -X -v ON_ERROR_STOP=1 -U ff_target_admin -d postgres <"$work/restored/roles.sql"
dst createdb -U ff_target_admin -O ff_source_admin ff_fixture
dst psql -X -v ON_ERROR_STOP=1 -U ff_target_admin -d ff_fixture <"$work/restored/schema.sql"
dst psql -X -v ON_ERROR_STOP=1 -U ff_target_admin -d ff_fixture <"$work/restored/data.sql"
[[ "$(dst psql -XAt -U ff_target_admin -d ff_fixture -c "SELECT string_agg(id||':'||owner_label||':'||body,',' ORDER BY id) FROM fixture_record")" == '1:A:synthetic A,2:B:synthetic B' ]]
echo 'PASS roles, schema, data restored'
for who in A B; do
 result="$(dst psql -XAtq -v ON_ERROR_STOP=1 -U ff_target_admin -d ff_fixture -c "SET ROLE ff_reader; SET ff.fixture_owner='$who'; SELECT string_agg(owner_label,',') FROM fixture_record;")"
 [[ "$result" == "$who" ]]
done
[[ "$(dst psql -XAtq -v ON_ERROR_STOP=1 -U ff_target_admin -d ff_fixture -c "SET ROLE ff_reader; SELECT count(*) FROM fixture_record;")" == 0 ]]
echo 'PASS restored RLS separates fixture accounts and rejects missing identity'
if dst psql -Xq -v ON_ERROR_STOP=1 -U ff_target_admin -d ff_fixture -c "SET ROLE ff_reader; UPDATE fixture_record SET body='unexpected';" >/dev/null 2>&1; then exit 1; fi
echo 'PASS read-only role cannot write'
diff -qr "$work/input/storage" "$work/restored/storage" >/dev/null
echo 'PASS both fixture files byte-identical'
printf 'Synthetic restore rehearsal completed in %s seconds (not production RTO).\n' "$(( $(date +%s) - start ))"

# Run the actual staged procedures with synthetic auth helpers, in a rolled-back transaction.
python3 - <<'PY' | src psql -X -v ON_ERROR_STOP=1 -U ff_source_admin -d ff_fixture
from pathlib import Path
sql = Path('database/ff_admin_mfa_staged.sql').read_text()
procedures = []
for name in ['approve_photo', 'market_decide']:
    start = sql.index('CREATE OR REPLACE FUNCTION public.familienfunke_admin_' + name + '(')
    end = sql.index('$function$;', start) + len('$function$;')
    procedures.append(sql[start:end])
print(Path('tests/moderation-fixture.sql').read_text().replace('-- PROCEDURES', '\n'.join(procedures)))
PY
echo 'PASS isolated moderation decisions and audit records with simulated identity and MFA'
