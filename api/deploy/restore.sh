#!/usr/bin/env bash
# Restore a Kairo dump. By default into a SCRATCH database (kairo_restore_test), never the live one.
#   ./restore.sh latest                      newest dump in R2 -> kairo_restore_test, then prints row counts
#   ./restore.sh list                        list dumps in R2 and on this server
#   ./restore.sh kairo-2026-12-06-0330.sql.gz   that dump (local copy if present, else fetched from R2)
#   ./restore.sh <dump> --db NAME            restore into another scratch database
#   ./restore.sh <dump> --live               DISASTER ONLY: replaces the live database (asks you to type the name)
#   ./restore.sh --drop-scratch              delete kairo_restore_test when you are done
#   ./restore.sh verify                      newest R2 dump -> scratch, rows side by side with live, scratch removed
#   ./restore.sh counts [DB]                 row counts per table (default: the live database)
set -euo pipefail
cd "$(dirname "$0")"
. ./r2.sh

COMPOSE=(docker compose -f docker-compose.prod.yml)
psql_as() { "${COMPOSE[@]}" exec -T db psql -v ON_ERROR_STOP=1 -U kairo "$@"; }

counts() {
  psql_as -d "$1" -At -F ' ' -c "
    SELECT table_name,
      (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
    FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
}

target="kairo_restore_test"; live=0; src=""
while [ $# -gt 0 ]; do
  case "$1" in
    --db) target="$2"; shift 2 ;;
    --live) live=1; target="kairo"; shift ;;
    --drop-scratch) psql_as -d postgres -c 'DROP DATABASE IF EXISTS kairo_restore_test'; exit 0 ;;
    counts) counts "${2:-kairo}"; exit 0 ;;
    verify)
      "$0" latest >/dev/null
      join -a1 -a2 -e '-' -o 0,1.2,2.2 <(counts kairo | sort) <(counts kairo_restore_test | sort) |
        awk 'BEGIN { printf "%-22s %10s %10s\n", "TABLE", "LIVE", "BACKUP" }
          { printf "%-22s %10s %10s%s\n", $1, $2, $3, ($2 == $3) ? "" : "  <- differs (fine if people used the app since the dump)" }'
      psql_as -d postgres -c 'DROP DATABASE IF EXISTS kairo_restore_test' >/dev/null
      echo "Backup restored cleanly and was removed again. The live database was not touched."
      exit 0 ;;
    list)
      echo "On this server:"; ls -1 backups/kairo-*.sql.gz 2>/dev/null | xargs -n1 basename || true
      if r2_enabled; then echo "In R2 ($R2_BUCKET):"; r2_rclone lsl --include 'kairo-*.sql.gz' "r2:$R2_BUCKET"; fi
      exit 0 ;;
    *) src="$1"; shift ;;
  esac
done
[ -n "$src" ] || { sed -n '2,11p' "$0"; exit 1; }
[[ "$target" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "bad database name: $target" >&2; exit 1; }
if [ "$live" = 0 ] && [ "$target" = "kairo" ]; then echo "use --live to restore over the live database" >&2; exit 1; fi

mkdir -p backups
if [ "$src" = "latest" ]; then
  r2_enabled || { echo "R2 is not configured in .env" >&2; exit 1; }
  src="$(r2_rclone lsf --files-only --include 'kairo-*.sql.gz' "r2:$R2_BUCKET" | sort | tail -n 1)"
  [ -n "$src" ] || { echo "no dumps in R2" >&2; exit 1; }
fi
src="$(basename "$src")"
if [ ! -s "backups/$src" ]; then
  r2_enabled || { echo "backups/$src not found and R2 is not configured" >&2; exit 1; }
  echo "fetch r2:$R2_BUCKET/$src"
  r2_rclone copyto "r2:$R2_BUCKET/$src" "/backups/$src"
fi
gzip -t "backups/$src"

if [ "$live" = 1 ]; then
  echo "This REPLACES the live Kairo database with $src. Every change since that dump is lost."
  read -r -p "Type kairo to continue: " ok; [ "$ok" = "kairo" ] || exit 1
  ./backup.sh   # safety copy of the current state first
  "${COMPOSE[@]}" stop api
fi

echo "restore $src -> $target"
psql_as -d postgres -c "DROP DATABASE IF EXISTS $target WITH (FORCE)" -c "CREATE DATABASE $target OWNER kairo"
gzip -dc "backups/$src" | psql_as -q -d "$target" >/dev/null
[ "$live" = 1 ] && "${COMPOSE[@]}" start api

echo "Restored. Row counts in $target:"
counts "$target"
[ "$live" = 1 ] || echo "Done. Remove it with: ./restore.sh --drop-scratch"
