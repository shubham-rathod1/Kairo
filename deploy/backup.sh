#!/bin/sh
# Nightly Postgres dump, keeps 14 days. Cron: 30 3 * * * /opt/kairo-api/deploy/backup.sh
set -eu
cd "$(dirname "$0")"
mkdir -p backups
docker compose -f docker-compose.prod.yml exec -T db pg_dump -U kairo -d kairo | gzip > "backups/kairo-$(date +%F).sql.gz"
find backups -name 'kairo-*.sql.gz' -mtime +14 -delete
