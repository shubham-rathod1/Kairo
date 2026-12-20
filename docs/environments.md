# Dev and prod

Two environments. You test on **dev**, then one command moves it to **prod**.

| | Dev (test) | Prod (real users) |
|---|---|---|
| Git branch | `dev` | `main` |
| API | https://kairo-dev-api.nitaraatech.com:8443 | https://kairo-api.nitaraatech.com:8443 |
| Server folder | `/opt/kairo-api-dev` (containers `api-dev`, `db-dev`) | `/opt/kairo-api` (containers `api`, `db`) |
| Database | its own Postgres (`kairo_dev`), empty to start | the real one, backed up nightly |
| App on the phone | **Kairo Dev**, amber icon marked DEV, `com.nitara.kairo.dev`, links `kairo-dev://` | **Kairo**, `com.nitara.kairo`, links `kairo://` |
| Build | test APK, EAS channel `preview` (`npm run build:dev`) | Play build, EAS channel `production` (`npm run release:prod`) |
| Secrets | `/opt/kairo-api-dev/deploy/.env` | `/opt/kairo-api/deploy/.env` |

Both run on the same VPS and share the HTTPS edge on port 8443 (it picks the stack by hostname). Nothing else is shared: dev can never read or write prod data. Zeni and nginx are not touched.

## Day to day

```bash
git checkout dev                       # work here (commit as usual)
npm run ship:dev -- "what changed"     # dev API + JS update to the test APK
#   ... test on the phone with the test APK ...
npm run promote -- "what changed"      # dev -> main, prod API + JS update to the Play build, push both branches
```

`promote` shows the commits it will ship and asks you to type `yes`. It then merges `dev` into `main`, deploys the prod API (migrations run on start), sends the OTA update to the Play build, brings `dev` level with `main` and pushes both to GitHub. You end up back on `dev`.

Smaller pieces when you only changed one side:

| Command | Does |
|---|---|
| `npm run deploy:dev` | API only, to dev |
| `npm run update:dev -- "msg"` | app JS only, to the test APK |
| `npm run promote -- --api-only "msg"` / `--app-only` | promote one half |
| `npm run deploy:prod`, `npm run update:prod -- "msg"` | prod pieces by hand (only from a clean `main`) |
| `npm run rollback:dev` / `rollback:prod` | that channel back to the JS inside the installed build |

The prod commands refuse to run unless you are on `main` with no uncommitted changes. Dev commands run from any branch (they warn if it isn't `dev`), so you can try a feature branch on dev too.

Old names still work: `deploy:api` = `deploy:prod`, `update:android` = `update:prod` (it no longer touches the test APK), `release:internal` = `release:prod`, `build:android` = `build:dev`.

## Native changes (new package, app.json, plugin, sound, icon)

An OTA update can't carry these (runtimeVersion is a fingerprint of the native code).

1. On `dev`: `npm run build:dev`, install the new APK, test.
2. `npm run promote -- "what changed"` (ships API and JS), then on `main`: `npm run release:prod` for a new Play build.

## Two apps on one phone

`app/app.json` is the production app. `app/app.config.ts` returns it untouched, unless `APP_VARIANT=dev`, when it swaps in the dev name, package, scheme and icon. `APP_VARIANT` is set in `app/eas.json` (`preview` profile; never in `production`), and `update-android.sh` reads it from there too. Change shared settings in `app.json`; both apps get them.

First time only:

1. `npm run build:dev`. EAS makes a new signing key for `com.nitara.kairo.dev`. Install the APK. It is a new app with no data, so sign in again. An older test APK (named plain Kairo) gets no more dev updates: uninstall it, then install Kairo from Play.
2. Google sign-in on Kairo Dev needs its own Android client: see step 6 in [google-sign-in.md](google-sign-in.md). Until then use email.

What differs in Kairo Dev:
- **Payments are off.** Google Play only sells inside `com.nitara.kairo`, so the Pro screen says subscriptions open soon. Test purchases with the Play internal testing build.
- **Updates don't cross over.** The two apps have different fingerprints and channels.
- Local run as Kairo Dev: `cd app && APP_VARIANT=dev npx expo run:android`.

## One-time setup

1. **DNS** (Cloudflare > nitaraatech.com > DNS > Add record): type `A`, name `kairo-dev-api`, IPv4 `173.212.201.56`, Proxy **on** (orange cloud). The existing origin certificate is `*.nitaraatech.com`, so it already covers this name.
2. **Dev branch**: already created from `main`. Push it once: `git push -u origin dev`.
3. **First dev deploy**: `git checkout dev && npm run deploy:dev`. The first run creates the dev secrets on the server (copies prod's API keys for AI, email, Google and RevenueCat; new database password, JWT secret, journal key and admin token; no backups). The check prints `{"ok":true}` even before DNS is live.
4. **Test APK onto dev**: `npm run update:dev -- "point test APK at dev"` (or `npm run build:dev` for a fresh APK). The test APK then talks to the dev API, so sign up again there: dev starts with an empty database.

Optional:
- Dev admin dashboard: https://kairo-dev-api.nitaraatech.com:8443/admin, token from `grep ADMIN_TOKEN /opt/kairo-api-dev/deploy/.env` on the server.
- Change a dev-only secret: edit `/opt/kairo-api-dev/deploy/.env` on the server, then `npm run deploy:dev`.
- Wipe dev data: on the server `cd /opt/kairo-api-dev/deploy && docker compose -f docker-compose.dev.yml down -v`, then `npm run deploy:dev`. (`-v` deletes the dev database only.)
- Stop dev to save memory: `cd /opt/kairo-api-dev/deploy && docker compose -f docker-compose.dev.yml down`.

## Why no GitHub Actions (yet)

Everything runs from the Mac with keys you already have (SSH key, EAS login, Play service account). CI would need those keys copied into GitHub secrets and adds a second place to debug, for no gain while one person ships. If you want it later, the same scripts can run in a workflow on push to `dev` and `main`.

## Play build updates (in-app)

A new Play build (native change) reaches phones through Google Play, not OTA. Kairo asks Play on launch and on
return to the app (Play app `com.nitara.kairo` only; Kairo Dev and web skip it):

- **Soft (default):** a newer build on Play shows "New version on Google Play" on Quests, and Play's own update
  sheet opens once per build (again after 3 days). It downloads in the background, then Kairo restarts into it.
- **Forced (critical fix):** set `ANDROID_MIN_BUILD=<versionCode>` in `/opt/kairo-api/deploy/.env` and restart the
  api (`npm run deploy:prod`). Phones on an older build get a full-screen "Update Kairo" screen until they update.
  Find the versionCode in Play Console > App bundle explorer. `0` (the default) forces nobody. Served at `GET /v1/app-config`.

Play only offers the in-app update to installs that came from Play, so test it with the internal testing track.

