#!/usr/bin/env bash
# Push an over-the-air update to the Android preview channel.
# Usage:  pnpm update:android "what changed"   (or MSG="what changed" pnpm update:android)
set -euo pipefail
MSG="${1:-${MSG:-update}}"
cd "$(dirname "$0")/../app"
EXPO_PUBLIC_API_URL=https://173.212.201.56:8443 npx eas-cli@latest update \
  --channel preview --environment preview --platform android \
  --message "$MSG" --non-interactive
