#!/usr/bin/env bash
# Shared checks for the release scripts. Source it:  . "$(dirname "$0")/env-guard.sh"
# Prod only ships from a clean main. Dev ships from anywhere (normally the dev branch).

branch_now() { git -C "$(dirname "${BASH_SOURCE[0]}")/.." rev-parse --abbrev-ref HEAD; }

# Tracked files only: untracked scratch files in the repo root do not block a release.
tree_is_clean() { [ -z "$(git -C "$(dirname "${BASH_SOURCE[0]}")/.." status --porcelain --untracked-files=no)" ]; }

require_prod_ready() {
  local b; b="$(branch_now)"
  if [ "$b" != "main" ]; then
    echo "PROD ships only from main (you are on '$b'). Test on dev, then: npm run promote -- \"what changed\"" >&2
    exit 1
  fi
  if ! tree_is_clean; then
    echo "PROD needs a clean main: commit or stash your changes first (git status)." >&2
    exit 1
  fi
}

note_dev_branch() {
  local b; b="$(branch_now)"
  if [ "$b" != "dev" ]; then
    echo "Note: shipping to DEV from branch '$b' (normally 'dev'). Fine for a quick try." >&2
  fi
}
