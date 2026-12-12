#!/usr/bin/env bash
# Over-the-air (JS-only) update for ONE environment:
#   dev  -> EAS channel "preview"    = the test APK (npm run build:dev), talks to the DEV API
#   prod -> EAS channel "production" = the Play Store build (npm run release:prod), talks to the PROD API
# Usage:  npm run update:dev  -- "what changed"
#         npm run update:prod -- "what changed"      (only from a clean main; normally `npm run promote` does it)
#         npm run rollback:dev | rollback:prod       (back to the JS inside the installed build)
#
# EXPO_PUBLIC_* values are baked into the JS bundle when the update is made. `eas update` does NOT
# read the "env" block of eas.json (only `eas build` does), so we load the profile's env from
# eas.json here. Without this the update ships with an empty Google client id (button vanishes) and
# the wrong API URL. Values kept in EAS (eas env:create, such as EXPO_PUBLIC_REVENUECAT_ANDROID_KEY)
# come in through --environment.
#
# runtimeVersion is a fingerprint of the native code, so an update only reaches builds with the
# same native code. After a native change (new package, app.json plugin, sound file) build first.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/env-guard.sh"

ROLLBACK=0
if [ "${1:-}" = "--rollback" ]; then ROLLBACK=1; shift; fi
ENV_NAME="${1:-}"; shift || true
case "$ENV_NAME" in
  dev)  PROFILE=preview ;;
  prod) PROFILE=production ;;
  *) echo "usage: update-android.sh [--rollback] dev|prod \"message\"" >&2; exit 1 ;;
esac
cd "$HERE/../app"

# APP_VARIANT comes from here too (dev = "Kairo Dev", see app.config.ts). Clear it first so one left in
# your shell can't turn a prod update into a dev one.
unset APP_VARIANT
eval "$(PROFILE="$PROFILE" node -e '
  const env = require("./eas.json").build[process.env.PROFILE].env || {};
  for (const [k, v] of Object.entries(env)) console.log(`export ${k}=${JSON.stringify(String(v))}`);
')"

if [ "$ROLLBACK" = 1 ]; then
  npx eas-cli@latest update:roll-back-to-embedded --channel "$PROFILE" --platform android
  exit 0
fi

if [ "$ENV_NAME" = prod ]; then require_prod_ready; else note_dev_branch; fi
MSG="${1:-${MSG:-update}}"
MSG="$MSG ($(git rev-parse --abbrev-ref HEAD) $(git rev-parse --short HEAD))"

if [ -z "${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-}" ]; then
  echo "[$PROFILE] EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is empty: Google sign-in would vanish. Stopping." >&2
  exit 1
fi
echo "== $(echo "$ENV_NAME" | tr a-z A-Z): channel $PROFILE  API: $EXPO_PUBLIC_API_URL  Google client: ${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:0:12}..."
npx eas-cli@latest update \
  --channel "$PROFILE" --environment "$PROFILE" --platform android \
  --message "$MSG" --non-interactive
