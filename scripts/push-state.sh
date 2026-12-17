#!/usr/bin/env bash
# Push a checked state folder as the single commit of the pipeline-state branch (ADR 0003, ADR 0004).
# One orphan commit, force-pushed, so history never grows; earlier states live in the runs' `state` artifacts.
#   scripts/push-state.sh <state dir> <remote> [commit message]
# The caller provides git auth (the daily workflow sets a step-scoped header; locally: gh auth setup-git).
set -euo pipefail
dir="${1:?usage: push-state.sh <state dir> <remote> [message]}"
remote="${2:?usage: push-state.sh <state dir> <remote> [message]}"
msg="${3:-Checked state}"
[ -f "$dir/core.bin" ] || { echo "push-state: $dir/core.bin missing: refusing to push an incomplete state" >&2; exit 1; }
work="$(mktemp -d)"
trap 'rm -rf "${work:?}"' EXIT
cp -r "$dir"/. "$work"/  # commit a copy: the state folder itself never gets a .git
cd "$work"
git init -q -b pipeline-state
git add -A
git -c user.name="github-actions[bot]" -c user.email="41898285+github-actions[bot]@users.noreply.github.com" \
  commit -qm "$msg"
git push -qf "$remote" pipeline-state
