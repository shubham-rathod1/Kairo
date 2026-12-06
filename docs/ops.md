# Kairo ops: uptime, health, analytics, load tests (all free)

One page for "is Kairo up, is it healthy, are people using it, can it take more".
Also on the server at `/opt/kairo-api/docs/ops.md`. Backups have their own runbook: [backups.md](backups.md).

| Need | Tool | Where you look | Cost |
| --- | --- | --- | --- |
| Alarm when the API is down | Better Stack Uptime monitor | email + Better Stack app | free |
| Alarm when a nightly backup is missed | Better Stack heartbeat | same place | free |
| Public status page (optional) | Better Stack status page | a betteruptime.com link | free |
| API health, latency per endpoint, server errors | Kairo admin dashboard | https://kairo-api.nitaraatech.com:8443/admin | built in |
| App crashes | Kairo admin dashboard ("Latest app errors") + server log | same page | built in |
| Sign-ups, daily/weekly/monthly actives, return rate, feature use, AI use and cost | Kairo admin dashboard | same page | built in |
| Stress / load testing | `pnpm load-test` on a local copy | terminal | free |

Why this stack: Better Stack's free plan allows commercial use and covers both alarms (uptime monitors and heartbeats) in one account; UptimeRobot's free plan is for non-commercial use only. Analytics come from Kairo's own database, so there is **no tracking SDK in the app**, nothing new is collected, and nothing leaves our server.

## 1. Uptime alarm (Better Stack, 5 minutes, one time)

1. Sign up at https://betterstack.com (free, no card). Open **Uptime**.
2. **Monitors** > **Create monitor**.
   - Alert us when: **URL doesn't contain keyword**, keyword `"ok":true` (catches a dead database too, not only a dead server).
   - URL to monitor: `https://kairo-api.nitaraatech.com:8443/health`
   - Check frequency: **3 minutes** (the free minimum). On-call: **Email** (also install the Better Stack phone app and turn on push).
   - Save. It goes green within a few minutes.
3. Optional second monitor for the site: `https://nitaraatech.com`, alert when unavailable.
4. Optional status page: **Status pages** > **Create status page**, add the API monitor, subdomain `kairo` (or your own `status.nitaraatech.com` with the CNAME it shows in Cloudflare DNS, grey cloud).
5. The backup heartbeat is set up in the same account: [backups.md, "Missed-backup alarm"](backups.md#missed-backup-alarm-better-stack-heartbeat-free-one-time).

`/health` checks the API **and** the database (`select 1`), so a dead Postgres also triggers the alarm.

## 2. Admin dashboard (API health + product analytics)

One page served by the API: `https://kairo-api.nitaraatech.com:8443/admin`. It is off until a token is set.

**Turn it on (one time, on the server):**
```sh
cd /opt/kairo-api/deploy
echo "ADMIN_TOKEN=$(openssl rand -hex 32)" >> .env
grep ADMIN_TOKEN .env          # copy this value into your password manager ("Kairo server .env" note)
docker compose -f docker-compose.prod.yml --profile ip up -d --no-deps api
```
Open the page, paste the token, done. The token stays only in that browser tab (sessionStorage). Wrong token = 401, no token set = 404.

**What it shows:**
- **People**: accounts, new today / 7 days, active today / 7 days / 30 days, Pro count, week-2 return rate (of people who signed up 8 to 37 days ago, how many used the app in the last 7 days), bar charts of sign-ups and active people for 30 days. "Active" = opened the app with a valid sign-in or synced anything that day (UTC). Counted from sign-in sessions and synced logs the server already has.
- **Feature use (30 days)**: people and items for meals, workouts, transactions, journal, plans built, progress state.
- **AI this month**: calls, fallbacks (provider failed or limit hit), people, cost per job.
- **API since last restart**: requests, 5xx errors, error rate, requests and average latency per hour (last 24 h), every endpoint with calls, 4xx, 5xx and p50/p95/p99 latency, and the latest 50 app crash reports. These live in memory and reset when the API restarts (each deploy). Only route patterns, status codes and times are kept: no user ids, IPs or bodies.
- JSON version for scripts: `curl -s -H "authorization: Bearer $ADMIN_TOKEN" https://kairo-api.nitaraatech.com:8443/v1/admin/stats`

**When to worry:** error rate above 1 %, a p95 above 1000 ms on `POST /v1/sync` or `GET /v1/me`, the same crash showing many times, AI fallbacks above half the calls (free provider limits hit).

**Full crash details** (stack traces) are in the server log:
```sh
cd /opt/kairo-api/deploy
docker compose -f docker-compose.prod.yml logs --since 24h api | grep client_error
docker compose -f docker-compose.prod.yml logs --since 1h api | grep '"level":50'   # server errors
```

## 3. Stress / load testing

`api/scripts/load-test.ts` simulates people signing up, signing in, syncing and opening Status. It **refuses to run against anything but a local address**, on purpose: never load test the VPS, which real users and Zeni share.

Run it on a local copy (Mac, or ask Claude in a thread to run it in its cloud copy):
```sh
cd api
pnpm db:up                                                    # local Postgres on 5544
pnpm db:migrate && pnpm build && NODE_ENV=production node --env-file=.env dist/index.js
# second terminal:
pnpm load-test --users 1000 --duration 120 --ramp 60 --think 2000
```
Clean up the test accounts afterwards: `docker exec -it kairo-db psql -U kairo -c "delete from users where email like 'load-%@kairo.test'"`.

Latest results (2026-12-06, cloud copy, 4 cores, Postgres 16 on the same machine, 0 errors in both):

| Test | Throughput | Sync p95 | Errors |
| --- | --- | --- | --- |
| 200 users, sync every ~1 s, 60 s | 233 req/s | 6 ms | 0 |
| 1000 users signing up over 20 s, sync every ~1 s, 60 s | 1015 req/s | 32 ms | 0 |

A phone makes about 2 to 3 requests a minute while the app is open, so 1000 req/s is roughly 20,000 people using Kairo at the same moment. Older single-core numbers and what to scale first: [scalability.md](scalability.md).

## 4. Privacy and Play Data safety

- No new SDK, no third-party analytics, nothing new collected: the dashboard counts data the app already stores for its features.
- The privacy policy now says so in "Why we use it" (aggregate counts on our own server, no third-party analytics). Run `npm run sync:legal` in nitara-site and deploy it so the website matches the app.
- Play Console > App content > **Data safety**: for the data types you already declared (App activity, App info and performance / crash logs), also tick the purpose **Analytics**. Still "not shared", "processed on your server".

## 5. Weekly 2-minute look

- [ ] Better Stack: API monitor and backup heartbeat green, no incidents.
- [ ] /admin: sign-ups and actives look sane, error rate under 1 %, no new crash repeating.
- [ ] AI this month: cost within budget (`AI_MONTHLY_BUDGET_USD`), fallbacks low.
