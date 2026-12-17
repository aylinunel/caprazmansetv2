# SRE — tech-debt-2026-12 (2026-12-17)
Verdict: approve with changes.
- Today a bad-but-passing run becomes the baseline and the previous state is gone; recovery = delete branch, reseed from 8.2, lose event ids. Fix: state artifact + `scripts/restore-state.sh` + runbook (ADR 0004).
- Failure alert: `notify` job opens/comments one issue per workflow.
- Actions-independent staleness check: `scripts/freshness.sh` (pipeline-state 36 h, backfill-data 12 h) before any Final CM refresh.
- Invalid review files fail `apply` (missing is normal, invalid is broken).
- Phase 2: report partial publishers (exit 3) in the collector summary.
