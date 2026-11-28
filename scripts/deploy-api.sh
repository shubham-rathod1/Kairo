#!/usr/bin/env bash
# Ship api/ to the test VPS and rebuild only the api container, then check it answers.
# Run from the repo root:  pnpm deploy:api   (or npm run deploy:api)
set -euo pipefail
HOST="root@173.212.201.56"
URL="https://173.212.201.56:8443"
KEY="$HOME/.ssh/id_ed25519_personal"
cd "$(dirname "$0")/../api"

rsync -az -e "ssh -i $KEY" \
  --exclude node_modules --exclude dist --exclude reports --exclude .git \
  --exclude .env --exclude deploy/backups \
  ./ "$HOST:/opt/kairo-api/"

ssh -i "$KEY" "$HOST" \
  "cd /opt/kairo-api/deploy && docker compose -f docker-compose.prod.yml --profile ip up -d --build --no-deps api"

echo "Waiting for the API to come up..."
for _ in $(seq 1 30); do
  curl -ksf "$URL/health" >/dev/null && break
  sleep 2
done

echo "GET  /health            -> $(curl -ks "$URL/health")"
# Without a token this should be 401 (route is live); 404 or 5xx means something is wrong.
echo "POST /v1/report/daily   -> HTTP $(curl -ks -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{}' "$URL/v1/report/daily")"
