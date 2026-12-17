#!/usr/bin/env bash
# Put a past run's checked state back on pipeline-state (runbook: docs/adr/0004-ci-hardening.md).
#   scripts/restore-state.sh <run id>      # find one: gh run list -w daily-analysis.yml --status success
# Needs gh signed in with push access; state artifacts are kept 14 days.
set -euo pipefail
run="${1:?usage: restore-state.sh <run id>}"
repo="${REPO:-aylinunel/caprazmansetv2}"
work="$(mktemp -d)"
trap 'rm -rf "${work:?}"' EXIT
gh run download "$run" -R "$repo" -n state -D "$work/state"
"$(dirname "$0")/push-state.sh" "$work/state" "https://github.com/$repo.git" "Restored state from run $run"
echo "pipeline-state now holds run $run's state; start a run: gh workflow run daily-analysis.yml -R $repo"
