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
  --exclude .env --exclude deploy/backups --exclude deploy/certs/ca.key \
  ./ "$HOST:/opt/kairo-api/"
# The runbooks travel with the server, so they are at hand over ssh when the Mac is not.
rsync -az -e "ssh -i $KEY" ../docs/backups.md ../docs/ops.md "$HOST:/opt/kairo-api/docs/"

ssh -i "$KEY" "$HOST" 'sh -s' <<'REMOTE'
set -eu
cd /opt/kairo-api/deploy
mkdir -p edge.d certs/origin
# The hostname (kairo-api.nitaraatech.com behind Cloudflare) is served only once its origin certificate is here.
if [ -s certs/origin/origin.crt ] && [ -s certs/origin/origin.key ]; then
  cp Caddyfile.host edge.d/kairo-api.caddy
  echo "Hostname block: on"
else
  rm -f edge.d/kairo-api.caddy
  echo "Hostname block: off (no certs/origin/origin.crt and origin.key yet)"
fi
docker compose -f docker-compose.prod.yml --profile ip up -d --build --no-deps api
# Check the edge config before touching the running edge, so a typo cannot take the IP address down.
if docker compose -f docker-compose.prod.yml --profile ip run --rm --no-deps edge caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  docker compose -f docker-compose.prod.yml --profile ip up -d --no-deps --force-recreate edge
else
  echo "WARNING: new edge config did not validate, edge left as it was." >&2
fi
REMOTE

echo "Waiting for the API to come up..."
for _ in $(seq 1 30); do
  curl -ksf "$URL/health" >/dev/null && break
  sleep 2
done

echo "GET  /health            -> $(curl -ks "$URL/health")"
# Without a token this should be 401 (route is live); 404 or 5xx means something is wrong.
echo "POST /v1/report/daily   -> HTTP $(curl -ks -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{}' "$URL/v1/report/daily")"

if ssh -i "$KEY" "$HOST" 'test -f /opt/kairo-api/deploy/edge.d/kairo-api.caddy'; then
  echo "GET  hostname /health   -> $(curl -s --max-time 10 https://kairo-api.nitaraatech.com:8443/health || echo 'not reachable yet (DNS or Cloudflare SSL mode?)')"
fi
