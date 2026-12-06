# Kairo backups: emergency runbook

Plain steps for the day something goes wrong. Read "How it works" once; in an emergency jump to the section you need.
All server commands are run after `ssh root@173.212.201.56`, then `cd /opt/kairo-api/deploy`.
This file is also on the server at `/opt/kairo-api/docs/backups.md` (`npm run deploy:api` copies it).

| I want to... | Go to |
| --- | --- |
| Check last night's backup worked | [1. Daily check](#1-daily-check-30-seconds) |
| Prove a backup really restores | [2. Verify a backup](#2-verify-a-backup-5-minutes) |
| Look inside an old backup without touching the app | [3. Restore to scratch](#3-restore-to-a-scratch-database) |
| Undo a bad change / lost data, server still fine | [4. Restore live](#4-restore-the-live-database) |
| The server is gone | [5. Rebuild on a new server](#5-rebuild-on-a-brand-new-server) |

## How it works

- Every night at **03:30 server time** cron runs `api/deploy/backup.sh` (`/etc/cron.d/kairo-backup`).
- It dumps the whole Postgres database to one gzip file named `kairo-YYYY-MM-DD-HHMM.sql.gz`, checks the file is valid and not empty, and keeps **14 days** in `/opt/kairo-api/deploy/backups/` on the server.
- It uploads the same file to the private **Cloudflare R2** bucket `kairo-backups` and keeps the **newest 14** there. R2 is off the server, so a dead or wiped VPS does not take the backups with it.
- When everything worked it pings a **Better Stack heartbeat**. When a step fails it pings `<url>/fail`. If no ping arrives for a day, Better Stack emails you ("missed-backup alarm" below).
- Log of every run: `/var/log/kairo-backup.log`.
- rclone (the R2 uploader) runs in a throwaway Docker container, so nothing extra is installed on the VPS. R2 keys live only in `/opt/kairo-api/deploy/.env`.
- Journal text is encrypted with `JOURNAL_KEY` before it is stored, so the dumps hold it encrypted. **Without the same `JOURNAL_KEY` a restored journal cannot be read.**

Cost: R2 free tier is 10 GB stored and no download fees. 14 dumps of Kairo are a tiny fraction of that.

## Keep these in your password manager (do this once, update when they change)

If the server dies, these are the only things you cannot get back from the repo:

1. **The whole server `.env`**: `ssh root@173.212.201.56 cat /opt/kairo-api/deploy/.env`, paste it into a secure note called "Kairo server .env". The must-haves inside it:
   - `JOURNAL_KEY` (without it every journal entry is lost),
   - `JWT_SECRET` (keep it and nobody gets signed out after a rebuild),
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` (to fetch the backups),
   - `RESEND_API_KEY`, `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_AUTH`, `GOOGLE_CLIENT_IDS`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `ADMIN_TOKEN`, `BACKUP_PING_URL`.
2. **The certificates folder** from the Mac: `~/Downloads/personal/Kairo/api/deploy/certs/` (zip it and attach it to the same note). It holds the Cloudflare origin certificate and Kairo's own CA key for the old IP address. The origin certificate can also be made again in Cloudflare (SSL/TLS > Origin Server), the CA key cannot.
3. Logins: Cloudflare, Better Stack, the VPS provider, Expo, Google Play Console, RevenueCat.

Update the note whenever you add a key to `.env`.

## Missed-backup alarm (Better Stack heartbeat, free, one time)

Better Stack is also the uptime monitor in [ops.md](ops.md), so both alarms live in one place.

1. Sign up at https://betterstack.com (free plan, no card) and open **Uptime**.
2. Left menu **Heartbeats** > **Create heartbeat**.
3. Name: `Kairo nightly backup`. **Expect a heartbeat every**: `1 day`. **Grace period**: `3 hours`. Alert: email (add the mobile app too if you like). Save.
4. Copy the heartbeat URL it shows (looks like `https://uptime.betterstack.com/api/v1/heartbeat/AbCd...`).
5. On the server, put it in `.env` and test it:
   ```sh
   cd /opt/kairo-api/deploy
   sed -i '/^BACKUP_PING_URL=/d' .env && echo 'BACKUP_PING_URL=<paste the URL>' >> .env
   ./backup.sh
   ```
   The heartbeat turns green ("Up") within a minute. From now on you get an email if a night is missed or fails.

## 1. Daily check (30 seconds)

Nothing to do: no email from Better Stack means the backup ran. To look anyway:
```sh
tail -n 8 /var/log/kairo-backup.log      # last run should end with "in R2: N dumps" and "done"
./restore.sh list                         # backups on the server and in R2, newest last
```

## 2. Verify a backup (5 minutes)

Do this once a month (checklist at the end) and after any change to the backup scripts.
```sh
cd /opt/kairo-api/deploy
./restore.sh verify
```
It downloads the newest dump from R2, restores it into a **scratch** database `kairo_restore_test`, prints every table with the row count in the **live** database next to the count in the **backup**, then deletes the scratch database. The live database is never touched.

Reading the result:
- Same numbers, or the backup a little lower on busy tables (`records`, `refresh_tokens`, `ai_usage`): good. People used the app since 03:30.
- `users` in the backup far below live, a table missing (`-`), or an error: the backup is bad. Run `./backup.sh` by hand, read its output, then verify again.

## 3. Restore to a scratch database

To look at an older backup (for example to find one person's lost data) without changing the app:
```sh
./restore.sh list                                     # pick a file name
./restore.sh kairo-2026-12-05-0330.sql.gz             # -> scratch DB kairo_restore_test, prints row counts
docker compose -f docker-compose.prod.yml exec db psql -U kairo -d kairo_restore_test   # look around, \q to quit
./restore.sh --drop-scratch                           # always clean up afterwards
```
`./restore.sh latest` does the same with the newest dump in R2.

## 4. Restore the live database

Only when live data is wrong (bad migration, mass deletion) and the server itself works. **Everything written after that dump is lost**, so pick the newest dump from before the problem.
```sh
cd /opt/kairo-api/deploy
./restore.sh list
./restore.sh kairo-2026-12-05-0330.sql.gz --live      # type kairo when asked
```
What it does, in order: takes a fresh safety backup of the current (bad) state, stops the API, replaces the database, starts the API, prints row counts. Then:
```sh
curl -s https://kairo-api.nitaraatech.com:8443/health     # {"ok":true}
```
Open the app and check your own account. If you picked the wrong dump, run the command again with another one; the safety backup from step one is in `./restore.sh list` too.

## 5. Rebuild on a brand-new server

Use this when the VPS is gone or unusable. Takes about 30 to 45 minutes.

1. **New server**: Ubuntu 24.04, 2 GB RAM or more. Note its IP. Do step 1 of `api/deploy/README.md` on it (Docker, firewall, swap), and also open port 8443: `ufw allow 8443`.
2. **Code** (from the Mac, Kairo folder): edit `scripts/deploy-api.sh` and set `HOST="root@<new ip>"` and `URL="https://<new ip>:8443"`, then
   ```sh
   ssh root@<new ip> mkdir -p /opt/kairo-api/deploy/certs
   scp -r api/deploy/certs/* root@<new ip>:/opt/kairo-api/deploy/certs/
   ```
3. **Secrets**: on the new server, `nano /opt/kairo-api/deploy/.env`, paste the "Kairo server .env" note from your password manager, save, then `chmod 600 /opt/kairo-api/deploy/.env`. Keep the same `JOURNAL_KEY` and `JWT_SECRET`.
4. **Start**: from the Mac, `npm run deploy:api`. It ships the code and starts Postgres, the API and the HTTPS edge. The database starts empty.
5. **Restore the data** on the new server:
   ```sh
   cd /opt/kairo-api/deploy
   ./restore.sh latest --live          # type kairo; the "safety backup" of the empty DB is harmless
   ```
6. **Point the hostname at it**: Cloudflare > nitaraatech.com > DNS > record `kairo-api` > change the IP to the new one (keep the orange cloud on). Takes a minute or two.
7. **Backups again**: `cp /opt/kairo-api/deploy/kairo-backup.cron /etc/cron.d/kairo-backup && ./backup.sh` (should end with "in R2: N dumps").
8. **Check**: `curl -s https://kairo-api.nitaraatech.com:8443/health` gives `{"ok":true}`, sign in on the phone, Better Stack monitor is green, `./restore.sh verify` looks right.

The app talks to `kairo-api.nitaraatech.com`, so no app update is needed. Only very old installs that still use the bare IP would break; send them an app update.

## Monthly test (first Sunday of the month, 10 minutes)

- [ ] `tail -n 8 /var/log/kairo-backup.log` ends with "done" and today's date.
- [ ] `./restore.sh list` shows about 14 dumps in R2, newest from last night.
- [ ] `./restore.sh verify`: `users` and the other tables match live (busy tables may be slightly lower).
- [ ] Better Stack: the heartbeat and the API monitor are green.
- [ ] Password manager note still matches `cat /opt/kairo-api/deploy/.env` (same keys, nothing missing).
- [ ] Disk space fine: `df -h /` under 80 %.

## One-time setup (already done on 2026-12-06, kept for a rebuild)

Cloudflare dashboard: R2 > Create bucket `kairo-backups` (public access off). R2 > Manage API tokens > Create: **Object Read & Write**, only `kairo-backups`. Put `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET=kairo-backups` in `.env`. On the server: `cp /opt/kairo-api/deploy/kairo-backup.cron /etc/cron.d/kairo-backup`, then `./backup.sh` once.
