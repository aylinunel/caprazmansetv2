# ADR 0004: CI hardening — lint gates, state backups, failure alerts, masked collection

**Status:** Accepted · **Date:** 2026-12-17 · **Feature:** tech-debt-2026-12
**Plan:** `.10x/specs/2026-12-17-tech-debt-plan.md` (reviewed by Staff Engineer, DevOps, SRE, QA, Security)

## Context
A code-quality review found no lint gate, a `pipeline-state` branch that is force-pushed with no way back,
AI review files that are dropped silently, CI test commands listed by hand, floating dependencies,
failures that nobody is told about, and unmasked national ID numbers in the collected data on `backfill-data`.
GitHub Actions is blocked by billing, so workflow changes can only be checked locally for now.

## Decision
1. **Lint gates in existing jobs.** `ruff check` with `select = ["F", "E9"]` (pinned, mesa lab excluded) in the `repo` job;
   ESLint `no-undef` over the inline scripts of the built page in the `site` job, with the 8 known globals allowed.
   Both block from day one.
2. **State backups without history.** `pipeline-state` stays a single orphan commit (ADR 0003: ≈7 MB/day of gzip would
   grow the pack by ≈2.5 GB/year). After every check passes, the `analyse` job uploads `state/` as artifact `state`
   (14 days). A separate `save-state` job, the only one with `contents: write`, downloads it and pushes with
   `scripts/push-state.sh`. The `analyse` job runs with `contents: read`, so `npm`/`pip` install scripts never share a job with the token.
3. **Bad review files fail loudly.** `biasguard news apply` counts invalid selection/explain files apart from missing ones,
   logs file name, exception class and problem code (never the message or quotes) to stderr, and exits 2 on any invalid file
   unless `--allow-invalid`.
4. **Failure alerts.** A `notify` job (`issues: write` only) opens or comments on one open issue per workflow when the
   daily or collector workflow fails. `scripts/freshness.sh` covers the case where Actions does not run at all.
5. **Masked collection.** `scraper/export_compact.py` masks national IDs with `pipeline/capraz_pipeline/privacy.py`
   (one implementation) before anything is committed to `backfill-data`.
6. **Locked dependencies.** `pipeline/` and `scraper/` install from hash-locked files (`--require-hashes`);
   Playwright and ESLint come from a root `package.json` + `package-lock.json` via `npm ci`.
7. **Collector split (phase 2).** `scraper-collect-recent.yml` runs at `contents: read`. The `collect` job scrapes,
   exports and uploads artifact `recent` (export + database, 2 days). The `push` job, the only one with `contents: write`,
   runs no scraper code or installs: it commits the export to `backfill-data`, then trims the database and saves the cache.
   The cache is saved only after a successful push, as before, because the export takes only stories fetched in this run.
   Unfinished publishers (exit code 3) are listed in the job summary by `scraper/status_summary.py`, counts only.

## Alternatives considered
| Alternative | Why not |
|---|---|
| Ordinary commits or rotating tags on `pipeline-state` | ≈2.5 GB/year of history; tags keep the objects alive just the same; any leak would stay forever (Security) |
| `pipeline-state-prev` branch | Bounded, but only one step back |
| Ruff default rule set / mypy / a JS framework linter | 136 mostly-noise hits; no type annotations to check; the site is plain browser JS with globals |
| Lint as a new job | Each job costs a billed minute and setup time |
| Only logging invalid review files | A broken committed review would still ship without a word |
| Copy the masking regex into the scraper | Two implementations drift |

## Consequences
- **Positive:** renames that break cross-file calls fail in seconds; up to 14 restore points at no repo cost; the owner hears about
  failures; collected data is masked from now on; installs are reproducible.
- **Negative:** one more job hop (artifact download) in the daily and collector runs; lock files must be regenerated to upgrade a dependency.
- **Risks:** the workflow changes cannot run until billing is fixed — verify with one `workflow_dispatch` run each. IDs already
  committed to `backfill-data` stay in its history until the owner decides on a rewrite.

## Runbook: restore `pipeline-state`
Use when a run that passed its checks turns out to be bad (wrong event ids, missing outlets).
1. Find the last good run: `gh run list -R aylinunel/caprazmansetv2 -w daily-analysis.yml --status success`.
2. `scripts/restore-state.sh <run-id>` — downloads that run's `state` artifact and force-pushes it to `pipeline-state`.
3. Start a run: `gh workflow run daily-analysis.yml -R aylinunel/caprazmansetv2`. It compares against the restored state.
Artifacts are kept 14 days; past that, the fallback is deleting `pipeline-state`, which reseeds from the 8.2 snapshot and loses event ids since then.
