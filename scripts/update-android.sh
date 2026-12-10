#!/usr/bin/env bash
# Push an over-the-air (JS-only) update to every Android build people have installed:
#   preview channel    = the test APK (npm run build:android)
#   production channel = the Play Store build (npm run release:internal)
# Usage:  npm run update:android -- "what changed"
#         npm run rollback:android            (both channels back to the JS inside the installed build)
#
# EXPO_PUBLIC_* values are baked into the JS bundle when the update is made. `eas update` does NOT
# read the "env" block of eas.json (only `eas build` does), so we load each profile's env from
# eas.json here. Without this the update ships with an empty Google client id and the
# "Continue with Google" button disappears from the app. Values kept in EAS (eas env:create, such
# as EXPO_PUBLIC_REVENUECAT_ANDROID_KEY) come in through --environment.
#
# runtimeVersion is a fingerprint of the native code, so an update only reaches builds with the
# same native code. After a native change (new package, app.json plugin, sound file) build first.
set -euo pipefail
cd "$(dirname "$0")/../app"

if [ "${1:-}" = "--rollback" ]; then
  for CH in preview production; do
    npx eas-cli@latest update:roll-back-to-embedded --channel "$CH" --platform android
  done
  exit 0
fi

MSG="${1:-${MSG:-update}}"
for PROFILE in preview production; do
  (
    eval "$(PROFILE="$PROFILE" node -e '
      const env = require("./eas.json").build[process.env.PROFILE].env || {};
      for (const [k, v] of Object.entries(env)) console.log(`export ${k}=${JSON.stringify(String(v))}`);
    ')"
    if [ -z "${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-}" ]; then
      echo "[$PROFILE] EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is empty: Google sign-in would vanish. Stopping." >&2
      exit 1
    fi
    echo "== $PROFILE channel  API: $EXPO_PUBLIC_API_URL  Google client: ${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:0:12}..."
    npx eas-cli@latest update \
      --channel "$PROFILE" --environment "$PROFILE" --platform android \
      --message "$MSG" --non-interactive
  )
done
