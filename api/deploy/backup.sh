#!/usr/bin/env bash
# Nightly Postgres dump: kept 14 days on this server, and copied to Cloudflare R2 (last 14 kept there).
# Installed by kairo-backup.cron (03:30 every night). Run by hand any time:  /opt/kairo-api/deploy/backup.sh
# R2 is on when deploy/.env has R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET (see docs/backups.md).
set -euo pipefail
cd "$(dirname "$0")"
. ./r2.sh

KEEP=14
mkdir -p backups
chmod 700 backups
name="kairo-$(date -u +%F-%H%M).sql.gz"
tmp="backups/.${name}.part"
ping_url="$(env_get BACKUP_PING_URL)"
# Any failure: tell the monitor straight away (<url>/fail) instead of waiting for the missed-ping timeout.
trap 'rc=$?; rm -f "$tmp"; if [ "$rc" != 0 ] && [ -n "$ping_url" ]; then curl -fsS -m 10 --retry 3 "$ping_url/fail" >/dev/null || true; fi' EXIT

echo "$(date -u +%FT%TZ) dump -> backups/$name"
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U kairo -d kairo --no-owner --no-privileges | gzip > "$tmp"
gzip -t "$tmp"
# An empty or tiny file means pg_dump failed quietly: never let it replace good backups.
[ "$(gzip -dc "$tmp" | head -c 4096 | wc -c)" -ge 200 ] || { echo "dump looks empty, stopping" >&2; exit 1; }
mv "$tmp" "backups/$name"
find backups -name 'kairo-*.sql.gz' -mtime +"$KEEP" -delete

if r2_enabled; then
  echo "upload -> r2:$R2_BUCKET/$name"
  r2_rclone copyto "/backups/$name" "r2:$R2_BUCKET/$name"
  # Keep the newest $KEEP in the bucket (names sort by date).
  r2_rclone lsf --files-only --include 'kairo-*.sql.gz' "r2:$R2_BUCKET" | sort | head -n "-$KEEP" | while read -r old; do
    [ -n "$old" ] && echo "prune r2:$R2_BUCKET/$old" && r2_rclone deletefile "r2:$R2_BUCKET/$old"
  done
  echo "in R2: $(r2_rclone lsf --files-only --include 'kairo-*.sql.gz' "r2:$R2_BUCKET" | wc -l) dumps"
else
  echo "R2 not configured in .env: local copy only" >&2
fi

# Dead-man switch (a free Better Stack heartbeat, docs/backups.md): pinged only when everything above worked.
[ -n "$ping_url" ] && curl -fsS -m 10 --retry 3 "$ping_url" >/dev/null || true
echo "$(date -u +%FT%TZ) done"
