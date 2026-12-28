#!/usr/bin/env bash
# No secrets, no project link, no remote mailbox. Local Supabase only.
set -euo pipefail
root=$PWD
work=$(mktemp -d -t ffmailXXXXXXXX)
cd "$work"
supabase --version
supabase init --workdir "$work"
test -f supabase/config.toml
mkdir -p supabase/templates
cp "$root"/supabase/templates/*.html supabase/templates/
python3 - <<'PY'
import re, pathlib
p=pathlib.Path('supabase/config.toml')
s=p.read_text()
a=s.index('[auth.email]')
b=s.index('\n[',a+1)
section=s[a:b]
for k,v in [('enable_confirmations','true'),('max_frequency','"1s"'),('otp_length','8')]:
 if re.search('^'+k+' = ',section,re.M):
  section=re.sub('^'+k+' = .+$',k+' = '+v,section,flags=re.M)
 else: section+='\n'+k+' = '+v+'\n'
s=s[:a]+section+s[b:]
for t in ('confirmation','magic_link'):
 s+='\n[auth.email.template.'+t+']\nsubject = "Familienfunke '+t+'"\ncontent_path = "./supabase/templates/'+t+'.html"\n'
p.write_text(s)
PY
trap 'supabase stop --no-backup >/dev/null 2>&1 || true' EXIT
supabase start -x realtime,storage-api,imgproxy,edge-runtime,studio,postgres-meta,logflare,vector,supavisor > "$work/start.log"
supabase status -o json > "$work/local.json"
db=$(docker ps --format '{{.Names}}' | grep '^supabase_db_' | head -n 1)
docker exec -i "$db" psql -v ON_ERROR_STOP=1 -U postgres -d postgres <<'SQL'
create schema if not exists private;
create table public.profiles(user_id uuid primary key references auth.users, moderation_status text default 'pending', is_discoverable boolean default false);
create table public.verifications(user_id uuid primary key references auth.users, status text default 'unverified');
create table public.memberships(user_id uuid primary key references auth.users, status text default 'beta');
SQL
docker exec -i "$db" psql -v ON_ERROR_STOP=1 -U postgres -d postgres < "$root/database/ff_confirmed_email_profile.sql"
node "$root/scripts/email-code.mjs" "$work/local.json" "$db"
