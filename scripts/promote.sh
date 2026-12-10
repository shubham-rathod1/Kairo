#!/usr/bin/env bash
# Promote what you tested on DEV to PROD:
#   1. merge dev into main
#   2. deploy the API to prod (database migrations run on start)
#   3. send the JS update to the Play build (production channel)
#   4. bring dev level with main and push both branches to GitHub
# Usage (on dev or main, clean tree):  npm run promote -- "what changed"
#   --api-only / --app-only  skip the other half.
# A native change (new package, app.json, plugin, sound, icon) can't go over the air:
# after promote, run `npm run release:prod` for a new Play build.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/env-guard.sh"
cd "$HERE/.."

DO_API=1; DO_APP=1; MSG=""
for a in "$@"; do
  case "$a" in
    --api-only) DO_APP=0 ;;
    --app-only) DO_API=0 ;;
    *) MSG="$a" ;;
  esac
done
MSG="${MSG:-promote}"

if ! tree_is_clean; then echo "Commit or stash your changes first (git status)." >&2; exit 1; fi
git rev-parse --verify -q dev >/dev/null || { echo "No 'dev' branch yet: git checkout -b dev" >&2; exit 1; }

echo "Going to PROD (main <- dev):"
git --no-pager log --oneline main..dev | sed 's/^/  /'
[ -n "$(git log --oneline main..dev)" ] || echo "  (dev has nothing new; main ships as it is)"
printf 'Ship this to real users? Type yes: '
read -r ok
[ "$ok" = "yes" ] || { echo "Stopped, nothing changed."; exit 1; }

git checkout -q main
git merge --ff-only -q dev 2>/dev/null || git merge --no-edit dev
echo "main is now $(git rev-parse --short HEAD)"

[ "$DO_API" = 1 ] && bash "$HERE/deploy-api.sh" prod
[ "$DO_APP" = 1 ] && bash "$HERE/update-android.sh" prod "$MSG"

git checkout -q dev
git merge --ff-only -q main
echo "Pushing main and dev to GitHub..."
git push origin main dev || echo "Push failed; run: git push origin main dev" >&2
echo "Done: PROD runs main $(git rev-parse --short main). You are back on dev."
