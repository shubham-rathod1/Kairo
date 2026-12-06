# Shared by backup.sh and restore.sh: reads R2 settings from deploy/.env and runs rclone in a throwaway container.
# Keys go to rclone through a private temp env file, never on the command line (so they never show in `ps`).

# .env holds values like "Kairo <noreply@...>" that break `source`, so read single keys instead.
env_get() { sed -n "s/^$1=//p" .env 2>/dev/null | tail -n 1 | sed -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'$/\1/"; }

R2_ACCOUNT_ID="$(env_get R2_ACCOUNT_ID)"
R2_ACCESS_KEY_ID="$(env_get R2_ACCESS_KEY_ID)"
R2_SECRET_ACCESS_KEY="$(env_get R2_SECRET_ACCESS_KEY)"
R2_BUCKET="$(env_get R2_BUCKET)"
# Normally empty; only for testing against another S3 service.
R2_ENDPOINT="$(env_get R2_ENDPOINT)"
R2_ENDPOINT="${R2_ENDPOINT:-https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com}"
RCLONE_IMAGE="rclone/rclone:1.76"

r2_enabled() { [ -n "$R2_ACCOUNT_ID" ] && [ -n "$R2_ACCESS_KEY_ID" ] && [ -n "$R2_SECRET_ACCESS_KEY" ] && [ -n "$R2_BUCKET" ]; }

r2_rclone() {
  local envf rc=0
  envf="$(mktemp)"
  chmod 600 "$envf"
  cat > "$envf" <<ENV
RCLONE_CONFIG_R2_TYPE=s3
RCLONE_CONFIG_R2_PROVIDER=Cloudflare
RCLONE_CONFIG_R2_ACCESS_KEY_ID=$R2_ACCESS_KEY_ID
RCLONE_CONFIG_R2_SECRET_ACCESS_KEY=$R2_SECRET_ACCESS_KEY
RCLONE_CONFIG_R2_ENDPOINT=$R2_ENDPOINT
RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
ENV
  docker run --rm ${R2_DOCKER_NET:+--network "$R2_DOCKER_NET"} --env-file "$envf" -v "$PWD/backups:/backups" "$RCLONE_IMAGE" "$@" || rc=$?
  rm -f "$envf"
  return "$rc"
}
