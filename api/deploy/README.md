# Deploying kairo-api to a VPS

One small Linux VPS runs three containers: Caddy (HTTPS on 80/443, automatic Let's Encrypt),
the API, and Postgres (not exposed to the internet). Migrations run on every API start.

## 1. Server (Ubuntu 24.04, once)

```bash
apt update && apt -y upgrade
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 2. Code

From the Mac: `rsync -az --exclude node_modules --exclude .env --exclude reports ./ root@<ip>:/opt/kairo-api/`
(or `git clone` once the repo is on GitHub).

## 3. Secrets

```bash
cd /opt/kairo-api/deploy
cp .env.example .env
# API_DOMAIN: your domain with an A record to the VPS, or <ip-with-dashes>.sslip.io
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/; s/^JWT_SECRET=.*/JWT_SECRET=$(openssl rand -hex 32)/" .env
chmod 600 .env
```

## 4. Start / update

```bash
docker compose -f docker-compose.prod.yml --profile caddy up -d --build
curl https://$API_DOMAIN/health   # {"ok":true}
```

Update = copy new code, run the same `up -d --build`. Logs: `docker compose -f docker-compose.prod.yml logs -f api`.

## 5. Backups

Nightly dump at 03:30, kept 14 days here and copied to Cloudflare R2 (newest 14 kept there).
Install: `cp /opt/kairo-api/deploy/kairo-backup.cron /etc/cron.d/kairo-backup`. Restore: `./restore.sh latest` (scratch DB).
Emergency runbook (verify, restore, rebuild on a new server): [docs/backups.md](../../docs/backups.md). Monitoring and the admin dashboard: [docs/ops.md](../../docs/ops.md).
