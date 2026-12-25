#!/usr/bin/env bash
# Is the data fresh? Run before refreshing CM_Final_v2 (ADR 0004). Works when GitHub Actions does not,
# which is exactly when the workflows' own failure alerts cannot fire.
#   scripts/freshness.sh      exit 0 fresh, 1 stale, 2 could not check
set -uo pipefail
repo="${REPO:-aylinunel/caprazmansetv2}"
now=$(date -u +%s)
stale=0
check() {  # branch, max age in hours, what it means
  local when
  when=$(gh api "repos/$repo/commits/$1" --jq .commit.committer.date) || { echo "could not read $1" >&2; exit 2; }
  local age=$(( (now - $(date -u -d "$when" +%s)) / 3600 ))
  if [ "$age" -gt "$2" ]; then echo "STALE  $1: last commit ${age} h ago (limit $2 h): $3"; stale=1
  else echo "ok     $1: last commit ${age} h ago (limit $2 h)"; fi
}
check backfill-data 12 "the collector has not committed; check the collect-recent runs and GitHub billing"
check pipeline-state 36 "the daily analysis has not saved a checked state; check the daily-analysis runs and GitHub billing"
exit "$stale"
