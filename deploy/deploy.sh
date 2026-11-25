#!/bin/sh
# Run from the Mac:  ./deploy/deploy.sh root@173.212.201.56
# First run installs Docker, firewall, swap, creates secrets; later runs just update the code and restart.
set -eu
HOST="${1:?usage: deploy.sh user@ip}"
IP="${HOST#*@}"
DOMAIN="$(echo "$IP" | tr . -).sslip.io"
KEY="$HOME/.ssh/id_ed25519_personal"
cd "$(dirname "$0")/.."

rsync -az -e "ssh -i $KEY" --exclude node_modules --exclude dist --exclude reports --exclude .git --exclude '.env' --exclude 'deploy/backups' ./ "$HOST:/opt/kairo-api/"

ssh -i "$KEY" "$HOST" DOMAIN="$DOMAIN" sh -s <<'REMOTE'
set -eu
if ! command -v docker >/dev/null; then curl -fsSL https://get.docker.com | sh; fi
if command -v ufw >/dev/null && ! ufw status | grep -q "Status: active"; then
  ufw allow OpenSSH; ufw allow 80/tcp; ufw allow 443; ufw --force enable
fi
if [ ! -f /swapfile ] && [ "$(free -m | awk '/Mem:/{print $2}')" -lt 4000 ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
cd /opt/kairo-api/deploy
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s/^API_DOMAIN=.*/API_DOMAIN=$DOMAIN/; s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
  chmod 600 .env
fi
docker compose -f docker-compose.prod.yml --profile caddy up -d --build
(crontab -l 2>/dev/null | grep -q backup.sh) || (crontab -l 2>/dev/null; echo "30 3 * * * /opt/kairo-api/deploy/backup.sh") | crontab -
sleep 20
docker compose -f docker-compose.prod.yml ps
curl -fsS "https://$DOMAIN/health" && echo "  <- API is live at https://$DOMAIN"
REMOTE
