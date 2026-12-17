# Tech-debt remediation plan — revised after team review

**Date:** 2026-12-17 · **Feature slug:** `tech-debt-2026-12` · **Base:** main 4696e7c · **ADR:** docs/adr/0004-ci-hardening.md
**Sources:** tech-debt pass, system map (`/home/user/analysis/caprazmansetv2/TOPOLOGY.html`), senior-engineer-guardrails review,
then a 10x review by Staff Engineer, DevOps, SRE, QA and Security (all five: *approve with changes*).
**Baseline:** all 11 test suites green; smell scan 3 hits, all benign; `actionlint` clean; `ruff --select F,E9` clean outside the mesa lab.
**Constraint:** GitHub Actions is blocked by a billing problem. Workflow changes are verified locally only
(actionlint, `tests_repo`, scripts run against a local bare repo) and need one `workflow_dispatch` run once billing is fixed.

## What the review changed

| Draft | Review finding | Change |
|---|---|---|
| 1 Lint job | A new job costs billed minutes (DevOps); ruff defaults give 136 mostly-noise hits, F+E9 gives 0 (Staff); gate from day one (QA) | Lint runs inside the existing `repo` job, blocking, ruff pinned, `select = ["F", "E9"]` set explicitly, mesa lab excluded |
| 3 Cross-file call check (phase 2) | ESLint `no-undef` on the built page does it today with 8 allowed globals (Staff) | Merged into item 1, moved to phase 1 |
| 2 Ordinary commits/tags on `pipeline-state` | ≈7 MB/day of non-delta gzip = ≈2.5 GB/year, against item 9 (DevOps, SRE); risk is lower than scored because state is saved only after every check (DevOps, Staff); the push job holds `contents: write` while `npm i`/`pip install` run (Security) | Keep the orphan force-push. Upload `state/` as an Actions artifact (14 days) after the checks; a separate `save-state` job (only job with `contents: write`) pushes it. Restore = one script + runbook in ADR-0004. R 4→2 |
| 5 Log skipped files | Invalid ≠ missing: invalid means a committed review is broken (SRE); never log `str(e)` or quotes (Security); needs `assertLogs` tests incl. malformed JSON (QA) | Count `invalid` separately, log file name + exception class + problem code to stderr, `apply` exits non-zero on invalid unless `--allow-invalid` |
| 6 Test discovery | `tests_repo/test_ci.py` pins the exact commands and already misses `test_explain_rules` (QA, DevOps, Staff) | `discover -s biasguard -t .`; change `test_ci.py` first; add a test that every test folder has a CI runner |
| 7 Pin dependencies | Description was wrong (validation also uses ranges; mesa file is identical); top-level pins leave transitive deps floating (Staff, Security) | Hash-locked requirements for the jobs with write access (pipeline, scraper) with `--require-hashes`; `validation/requirements.txt` becomes `-r mesa_bias_expanded/requirements.txt`; a root `package.json` + lock pins Playwright and ESLint, installed with `npm ci` |
| — | Failures are noticed only by hand (15 Dec smoke failure, billing block) (SRE) | **New 10:** a `notify` job opens or comments on one GitHub issue when the daily or collector workflow fails |
| — | Actions-based alerts cannot fire while Actions is down (SRE) | **New 11:** `scripts/freshness.sh` checks the age of `pipeline-state` (36 h) and `backfill-data` (12 h); run before every Final CM refresh |
| — | `backfill-data` holds unmasked national ID numbers: 559 checksum-valid 11-digit numbers, the scraper never masks (Security) | **New 12:** `export_compact.py` masks with the pipeline's `privacy.py` before anything is committed; test. Rewriting the branch history is an owner decision |

Security also confirmed: all `uses:` are pinned to commit SHAs (keep it that way); `runs/`, `data/`, `public/` hold no national IDs (the 55 checksum-valid numbers are all-digit hash event ids).

## Phase 1 (this PR, guard first)
1. `tests_repo/test_ci.py` asserts the new commands (lint, discovery, state artifact, save-state job, notify job, every test folder has a runner).
2. Item 6 — biasguard test discovery.
3. Items 1+3 — ruff F,E9 + ESLint `no-undef` on the built page, in existing jobs.
4. Item 5 — invalid review files counted, logged safely, fail `apply`.
5. Item 12 — mask national IDs in the compact export.
6. Item 7 — hash-locked pipeline/scraper requirements, one validation requirements file, `package.json` + lock.
7. Item 2 — state artifact + `save-state` job + `scripts/push-state.sh` / `scripts/restore-state.sh` (tested against a local bare repo) + runbook.
8. Item 10 — `notify` job in daily-analysis and collect-recent.
9. Item 11 — `scripts/freshness.sh`, wired into `runs/narr/WEEKLY.md` and the README.

**Quality gates:** all 11 suites green; `actionlint` clean; ruff + ESLint gates green; smoke 3/3 green locally (Actions cannot confirm it).
**Verify after billing is fixed:** one `workflow_dispatch` run each of daily-analysis and collect-recent (artifact, save-state push, notify path).

## Phase 2
- Smoke: replace fixed `sleep()` before async assertions with polling (59 sleeps, 7 waits) (QA).
- Collector: list partial publishers (exit code 3) in the job summary (SRE); split its push into its own job like daily-analysis (Security).
- Move vendor libraries from `public/vendor` to `site/vendor` (item 4).
- Label `validation/mesa_bias_expanded` as a separate lab in the README (item 8).
- Owner: protect `main` (decided 2026-12-17: yes — require a PR, block force pushes and deletion, no required checks while Actions is blocked). The session's proxy cannot change repository settings, so the owner applies it in Settings → Branches.

## Phase 3 (owner decision)
- Repo size: move `runs/` and `public/data` to release assets or LFS (item 9).
- ~~History rewrite of `backfill-data`~~ **Done 2026-12-17 (owner delegated the decision):** the 291 commits were replaced by one
  commit (71b706d) of the same 759 files and 1,400,231 rows with the 559 ID numbers masked (308 summaries in 28 files); verified
  0 left. Nothing read the branch history. Left for the owner: delete the Actions caches `recent-db-*` and `pipeline-root-*`
  (they hold unmasked copies) and, if wanted, ask GitHub Support to purge unreachable objects.

## Standing constraints
Branch + PR, merge only when the owner asks. No secrets in env vars or scripts. No live network scraping in tests. Every `uses:` pinned to a SHA.
