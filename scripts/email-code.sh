#!/usr/bin/env bash
# Synthetic, isolated Auth + PostgreSQL + Mailpit. No staging, secrets or internet mail.
set -euo pipefail
[[ "$RUNNER_ENVIRONMENT" == github-hosted ]]
work=$(mktemp -d)
network=ff-mail-$GITHUB_RUN_ID
db=ffdb-$GITHUB_RUN_ID
auth=ffauth-$GITHUB_RUN_ID
mail=ffmail-$GITHUB_RUN_ID
web=ffweb-$GITHUB_RUN_ID
docker network create "$network" >/dev/null
cleanup(){
  docker rm -fv "$auth" "$mail" "$web" "$db" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
}
trap cleanup EXIT
localpass=$(openssl rand -hex 20)
localjwt=$(openssl rand -hex 36)
docker run -d --name "$db" --network "$network" --network-alias db -e POSTGRES_PASSWORD="$localpass" postgres:17-alpine
docker run -d --name "$mail" --network "$network" --network-alias mail -p 127.0.0.1:54324:8025 axllent/mailpit:v1.27.4
for i in {1..45}; do docker exec "$db" pg_isready -U postgres -h 127.0.0.1 >/dev/null && break; sleep 1; done
sql(){ docker exec -i "$db" psql -v ON_ERROR_STOP=1 -U postgres -d postgres; }
sql <<'SQL'
create schema auth;
create schema private;
create role anon;
create role authenticated;
create role service_role;
create role supabase_auth_admin;
create extension if not exists pgcrypto;
SQL
docker run -d --name "$auth" --network "$network" --network-alias auth \
 -e GOTRUE_API_HOST=0.0.0.0 -e GOTRUE_API_PORT=9999 -e API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 \
 -e GOTRUE_SITE_URL=http://localhost:3000 -e GOTRUE_DB_DRIVER=postgres -e GOTRUE_DB_NAMESPACE=auth \
 -e GOTRUE_DB_DATABASE_URL="postgres://postgres:$localpass@db:5432/postgres?search_path=auth&sslmode=disable" \
 -e GOTRUE_JWT_SECRET="$localjwt" -e GOTRUE_JWT_AUD=authenticated -e GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated \
 -e GOTRUE_DISABLE_SIGNUP=false -e GOTRUE_EXTERNAL_EMAIL_ENABLED=true -e GOTRUE_MAILER_AUTOCONFIRM=false \
 -e GOTRUE_MAILER_TEMPLATES_CONFIRMATION=http://templates/confirmation.html \
 -e GOTRUE_MAILER_TEMPLATES_MAGIC_LINK=http://templates/magic_link.html \
 -e GOTRUE_MAILER_SUBJECTS_CONFIRMATION='Familienfunke confirmation' \
 -e GOTRUE_MAILER_SUBJECTS_MAGIC_LINK='Familienfunke magic_link' \
 -e GOTRUE_MAILER_OTP_LENGTH=8 -e GOTRUE_SMTP_MAX_FREQUENCY=1s -e GOTRUE_RATE_LIMIT_EMAIL_SENT=15 \
 -e GOTRUE_SMTP_HOST=mail -e GOTRUE_SMTP_PORT=1025 -e GOTRUE_SMTP_ADMIN_EMAIL=beta@example.invalid \
 -e GOTRUE_SMTP_SENDER_NAME=Familienfunke supabase/gotrue:v2.200.0
cat > "$work/default.conf" <<'NGINX'
server {
  listen 80;
  server_name _;
  location /auth/v1/ { proxy_pass http://auth:9999/; }
  location / { root /usr/share/nginx/html; }
}
NGINX
docker run -d --name "$web" --network "$network" --network-alias templates -p 127.0.0.1:54321:80 \
 -v "$PWD/supabase/templates:/usr/share/nginx/html:ro" -v "$work/default.conf:/etc/nginx/conf.d/default.conf:ro" nginx:alpine
for i in {1..50}; do
 if curl -fsS http://127.0.0.1:54321/auth/v1/health >/dev/null 2>&1; then break; fi
 sleep 1
done
curl -fsS http://127.0.0.1:54321/auth/v1/health >/dev/null
sql <<'SQL'
create table public.profiles(user_id uuid primary key references auth.users, moderation_status text default 'pending', is_discoverable boolean default false);
create table public.verifications(user_id uuid primary key references auth.users, status text default 'unverified');
create table public.memberships(user_id uuid primary key references auth.users, status text default 'beta');
SQL
sql < database/ff_confirmed_email_profile.sql
node scripts/email-code.mjs "$db"
