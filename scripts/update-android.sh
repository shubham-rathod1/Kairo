#!/usr/bin/env bash
# Push an over-the-air update to the Android preview channel.
# Usage:  npm run update:android "what changed"   (or MSG="what changed" npm run update:android)
#
# EXPO_PUBLIC_* values are baked into the JS bundle when the update is made. `eas update` does NOT
# read the "env" block of eas.json (only `eas build` does), so we load the preview profile's env
# from eas.json here. Without this the update ships with an empty Google client id and the
# "Continue with Google" button disappears from the app.
set -euo pipefail
MSG="${1:-${MSG:-update}}"
cd "$(dirname "$0")/../app"
eval "$(node -e '
  const env = require("./eas.json").build.preview.env || {};
  for (const [k, v] of Object.entries(env)) console.log(`export ${k}=${JSON.stringify(String(v))}`);
')"
if [ -z "${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-}" ]; then
  echo "EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is empty: Google sign-in would vanish. Stopping." >&2
  exit 1
fi
echo "API: $EXPO_PUBLIC_API_URL  Google client: ${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:0:12}..."
npx eas-cli@latest update \
  --channel preview --environment preview --platform android \
  --message "$MSG" --non-interactive
