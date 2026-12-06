# Database backups (off-server, Cloudflare R2)

Every night at 03:30 (server time) `api/deploy/backup.sh`:

1. dumps Postgres (`pg_dump`, gzipped) to `/opt/kairo-api/deploy/backups/` and checks the file is valid and not empty,
2. keeps 14 days of local dumps,
3. uploads the dump to the private R2 bucket and keeps the **newest 14** there (count based, so if backups ever stop, old copies are not aged out),
4. optionally pings `BACKUP_PING_URL` (a free healthchecks.io check) so you get an email when a night is missed.

rclone runs in a throwaway Docker container (`rclone/rclone:1.76`), so nothing is installed on the VPS. Keys live only in `/opt/kairo-api/deploy/.env`; scripts read them from there and pass them to rclone through a private temp file. Log: `/var/log/kairo-backup.log`.

## One-time setup

**Cloudflare (dashboard)**
1. R2 Object Storage > Create bucket `kairo-backups` (location: Automatic). Leave public access off.
2. R2 > Manage API tokens > Create API token: permission **Object Read & Write**, apply to **only** `kairo-backups`, TTL forever. Copy the Access Key ID, Secret Access Key, and your Account ID (shown on the R2 overview page).

**VPS** (`ssh root@173.212.201.56`)
```sh
cat >> /opt/kairo-api/deploy/.env <<'ENV'
R2_ACCOUNT_ID=<account id>
R2_ACCESS_KEY_ID=<access key id>
R2_SECRET_ACCESS_KEY=<secret access key>
R2_BUCKET=kairo-backups
ENV
```
Then from the Mac: `npm run deploy:api` (ships the scripts). Back on the VPS:
```sh
crontab -l 2>/dev/null | grep -v backup.sh | crontab -            # drop the old local-only cron line
cp /opt/kairo-api/deploy/kairo-backup.cron /etc/cron.d/kairo-backup
/opt/kairo-api/deploy/backup.sh                                   # first run now: should end with "in R2: 1 dumps"
```

## Test restore (do once now, then every few months)

```sh
cd /opt/kairo-api/deploy
./restore.sh latest          # newest R2 dump -> scratch DB kairo_restore_test, prints row counts per table
./restore.sh --drop-scratch  # clean up
```
Compare the `users` count with the live app. The live database is never touched by this.

## Real disaster

- Lost a few rows / bad migration, server fine: `./restore.sh list`, then `./restore.sh <dump> --live` (asks you to type `kairo`, takes a fresh safety dump, stops the API, replaces the DB, starts the API).
- Server gone: rebuild per `api/deploy/README.md`, recreate `deploy/.env` (the R2 keys and `JOURNAL_KEY` are needed: **keep a copy of `.env` in your password manager**, without `JOURNAL_KEY` restored journal text cannot be decrypted), start the stack, then `./restore.sh latest --live`.

## Cost

R2 free tier: 10 GB stored, no egress fees. 14 dumps of a small app stay far below that.
