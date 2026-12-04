# Backend speed and scale (branch `scalability`, 2026-12-04)

## What was checked
- **Indexes:** every query the API runs already has a matching index (records cursor, journal by day, plans latest, AI quota counts, refresh tokens by hash/user/family). No index migration needed. No N+1 loops outside sync.
- **Compression:** already on. Caddy (`encode zstd gzip`) compresses every response on both the domain and IP setups.
- **Sync** was the one hot spot: it wrote rows one statement at a time (up to 1000 round trips per request) and sent every pushed row straight back to the phone.

## What changed (all backward compatible, no migration, old app versions work)
1. **Sync writes in one go.** Pushed rows are de-duplicated and upserted in batches of 500 instead of one statement each. 1000 rows: about 55 ms instead of about 240 ms locally (bigger gain on the VPS, where each round trip costs more).
2. **Sync stops echoing.** Rows the phone just sent are no longer returned in the same response (about a third less data on that test). A row that lost last-write-wins still comes back with the server's newer copy.
3. **Database pool settings.** `PG_POOL_MAX` (default 10, same as before), idle connections closed after 30 s, a request waits at most 5 s for a connection, and a query is stopped after `PG_STATEMENT_TIMEOUT_MS` (default 15 s). Migrations use their own connection without that limit. A dropped idle connection no longer crashes the API.
4. **Rate limits per account.** Signed-in requests are counted per user, not per IP. Mobile carriers (Jio, Airtel) share one IP across many phones, so the old 300/min per IP would have throttled unrelated users together. Sign-in and sign-up stay per IP.
5. **Old tokens cleaned up.** Every token refresh added a row that was never deleted. The API now prunes refresh tokens 30 days past expiry and old reset codes every 6 hours.
6. **Docker logs capped** at 5 x 10 MB per container, so logs can never fill the disk shared with zeni.
7. **App: 60 s request timeout.** A request stuck on a bad connection used to hang forever, and background sync waits for it, so syncing stopped until the app was restarted. JS only, so it can go out with `npm run update:android`.

Tests: API typecheck clean, 151 of 151 tests pass (7 new in `api/test/scalability.test.ts`). App typecheck has no errors in `src/` (one existing error inside a node_modules icon package; the app's `node --test test/` runner already fails before this change).

## For later (your call, not needed now)
- **Redis:** not needed yet. Only needed when you run more than one API container (rate limits and the RevenueCat re-check cache live in memory).
- **Bigger VPS:** not needed yet. Watch `docker stats`; consider it if Postgres plus the API go over about 1.5 GB of RAM.
- **Paged first sync:** a phone signing in for the first time downloads every record in one response. Fine for thousands of rows (compressed). If heavy users reach tens of thousands, add paging (needs a server and app change together).
- **Postgres tuning** (`shared_buffers` and friends) once the database is over about 1 GB.

## Load test (`api/scripts/load-test.ts`)
Simulates many people signing up, signing in, then using the app: a sync every few seconds (every third one pushes 5 rows) and opening Status now and then. Each simulated user has its own IP, so sign-in limits behave as with real phones. It refuses to run against anything but a local address.

**Run it on the Mac** (never against the VPS):
1. `cd api && pnpm db:up` (local Postgres on 5544), then `pnpm build && NODE_ENV=production node --env-file=.env dist/index.js`
2. In a second terminal: `cd api && pnpm load-test --users 1000 --duration 120 --ramp 60 --think 2000`
3. Afterwards, remove the test accounts: `docker exec -it kairo-db psql -U kairo -c "delete from users where email like 'load-%@kairo.test'"`

Options: `--users`, `--duration` (s), `--ramp` (s over which they sign up), `--think` (ms between one user's requests), `--rows` (rows a sync), `--url`.

**Results (2026-12-04, API pinned to 1 CPU core, Postgres 16 on the same machine):**

| Test | Throughput | Sync p95 | Errors | Postgres connections |
|---|---|---|---|---|
| 200 users, sync every ~1 s | 222 req/s | 58 ms | 0 | 10 |
| 1000 users signing up over 60 s, sync every ~2 s | 465 req/s | 16 ms | 0 | 10 |
| 1000 users all signing up in 5 s, sync every ~1 s (overload) | 577 req/s | 1.4 s | 0.08% | 10 |

**What it means:** one CPU core handles about 450 to 550 requests a second. A real phone makes about 2 to 3 requests a minute while the app is open, so that is roughly 10,000 people using Kairo at the same moment, which is well over 100,000 daily users. The weak point is a burst of sign-ups: hashing passwords is deliberately slow (about 40 ms of CPU each), so 1000 sign-ups in 5 seconds pushed waits to several seconds, and a few requests failed fast after waiting 5 s for a database connection, which is the new safety limit doing its job. Extra CPU cores on the VPS help sign-ups directly. AI calls (chat, plans, insights) are limited by the free AI providers' rate limits long before the server.
