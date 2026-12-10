#!/usr/bin/env bash
# Ship api/ to the VPS and rebuild only that environment's api container, then check it answers.
#   npm run deploy:dev    -> DEV  stack, /opt/kairo-api-dev, https://kairo-dev-api.nitaraatech.com:8443, own database
#   npm run deploy:prod   -> PROD stack, /opt/kairo-api,     https://kairo-api.nitaraatech.com:8443 (only from a clean main)
# Dev and prod share the VPS and the HTTPS edge on :8443 (the edge picks the stack by hostname),
# nothing else: separate containers, separate Postgres, separate secrets. Zeni and nginx are never touched.
set -euo pipefail
ENV_NAME="${1:?usage: deploy-api.sh dev|prod}"
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/env-guard.sh"
HOST="root@173.212.201.56"
IP="173.212.201.56"
KEY="$HOME/.ssh/id_ed25519_personal"
SSH="ssh -i $KEY"
cd "$HERE/../api"

case "$ENV_NAME" in
  prod)
    require_prod_ready
    URL="https://$IP:8443"
    HOSTNAME_URL="https://kairo-api.nitaraatech.com:8443"
    ;;
  dev)
    note_dev_branch
    HOSTNAME_URL="https://kairo-dev-api.nitaraatech.com:8443"
    ;;
  *) echo "usage: deploy-api.sh dev|prod" >&2; exit 1 ;;
esac

if [ "$ENV_NAME" = "prod" ]; then
  echo "== Deploying API to PROD from main $(git rev-parse --short HEAD)"
  rsync -az -e "$SSH" \
    --exclude node_modules --exclude dist --exclude reports --exclude .git \
    --exclude .env --exclude deploy/backups --exclude deploy/certs/ca.key \
    ./ "$HOST:/opt/kairo-api/"
  # The runbooks travel with the server, so they are at hand over ssh when the Mac is not.
  rsync -az -e "$SSH" ../docs/backups.md ../docs/ops.md ../docs/environments.md "$HOST:/opt/kairo-api/docs/"

  $SSH "$HOST" 'sh -s' <<'REMOTE'
set -eu
cd /opt/kairo-api/deploy
mkdir -p edge.d certs/origin
# The hostnames (behind Cloudflare) are served only once the origin certificate is here.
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
  for _ in $(seq 1 30); do curl -ksf "$URL/health" >/dev/null && break; sleep 2; done
  echo "GET  /health            -> $(curl -ks "$URL/health")"
  # Without a token this should be 401 (route is live); 404 or 5xx means something is wrong.
  echo "POST /v1/report/daily   -> HTTP $(curl -ks -o /dev/null -w '%{http_code}' -X POST -H 'content-type: application/json' -d '{}' "$URL/v1/report/daily")"
  echo "GET  hostname /health   -> $(curl -s --max-time 10 "$HOSTNAME_URL/health" || echo 'not reachable (DNS or Cloudflare SSL mode?)')"
  exit 0
fi

# ---------------- DEV ----------------
echo "== Deploying API to DEV from $(git rev-parse --abbrev-ref HEAD) $(git rev-parse --short HEAD)"
$SSH "$HOST" 'mkdir -p /opt/kairo-api-dev'
# Dev never gets the certificates: the edge (which belongs to the prod stack) serves its hostname.
rsync -az -e "$SSH" \
  --exclude node_modules --exclude dist --exclude reports --exclude .git \
  --exclude .env --exclude deploy/backups --exclude deploy/certs \
  ./ "$HOST:/opt/kairo-api-dev/"

$SSH "$HOST" 'sh -s' <<'REMOTE'
set -eu
cd /opt/kairo-api-dev/deploy

# First run: dev secrets. Same API keys as prod (AI, email, Google, RevenueCat) so features work,
# but its own database password, JWT secret, journal key and admin token, and no backups or webhooks.
if [ ! -f .env ]; then
  cp /opt/kairo-api/deploy/.env .env
  set_var() { grep -v "^$1=" .env > .env.tmp || true; echo "$1=$2" >> .env.tmp; mv .env.tmp .env; }
  set_var POSTGRES_PASSWORD "$(openssl rand -hex 24)"
  set_var JWT_SECRET "$(openssl rand -hex 32)"
  set_var JOURNAL_KEY "$(openssl rand -hex 32)"
  set_var ADMIN_TOKEN "$(openssl rand -hex 32)"
  set_var AI_MONTHLY_BUDGET_USD 5
  for v in R2_ACCOUNT_ID R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY BACKUP_PING_URL REVENUECAT_WEBHOOK_AUTH CLOUDFLARE_TUNNEL_TOKEN API_DOMAIN; do set_var "$v" ""; done
  chmod 600 .env
  echo "Created /opt/kairo-api-dev/deploy/.env (dev secrets)."
fi

# The dev api joins the prod stack's network only so the shared edge can reach it as api-dev:4000.
# Its database (db-dev) sits on the dev network alone.
docker network inspect kairo_default >/dev/null 2>&1 || { echo "Prod network kairo_default not found; is the prod stack up?" >&2; exit 1; }
docker compose -f docker-compose.dev.yml up -d --build

# Route kairo-dev-api.nitaraatech.com:8443 on the shared edge. Reload is graceful: a bad config is
# rejected and the old one keeps running, so prod is never interrupted.
PROD=/opt/kairo-api/deploy
if [ -s "$PROD/certs/origin/origin.crt" ]; then
  if ! cmp -s Caddyfile.dev-host "$PROD/edge.d/kairo-dev-api.caddy"; then
    cp Caddyfile.dev-host "$PROD/edge.d/kairo-dev-api.caddy"
    if (cd "$PROD" && docker compose -f docker-compose.prod.yml --profile ip exec -T edge caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile); then
      echo "Edge: dev hostname on"
    else
      rm -f "$PROD/edge.d/kairo-dev-api.caddy"
      echo "WARNING: edge did not accept the dev block; removed it, prod untouched." >&2
    fi
  fi
else
  echo "WARNING: no origin certificate in $PROD/certs/origin, dev hostname not served." >&2
fi
REMOTE

echo "Waiting for the dev API to come up..."
# --resolve goes straight to the VPS, so this works before the DNS record exists.
CHECK=(curl -ks --max-time 10 --resolve "kairo-dev-api.nitaraatech.com:8443:$IP")
for _ in $(seq 1 40); do "${CHECK[@]}" -f "$HOSTNAME_URL/health" >/dev/null && break; sleep 3; done
echo "GET  /health (direct)   -> $("${CHECK[@]}" "$HOSTNAME_URL/health")"
echo "GET  /health (public)   -> $(curl -s --max-time 10 "$HOSTNAME_URL/health" || echo 'not reachable yet: add the kairo-dev-api DNS record in Cloudflare (docs/environments.md)')"
