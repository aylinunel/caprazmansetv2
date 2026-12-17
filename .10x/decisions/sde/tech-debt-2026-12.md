# SDE — tech-debt-2026-12 phase 1 (2026-12-17)
Built on `claude/tech-debt-phase1`, per `.10x/specs/2026-12-17-tech-debt-plan.md` and ADR 0004.

| Task | Files |
|---|---|
| 1 CI guard | `tests_repo/test_ci.py` (runner map for every test folder, write-token jobs install nothing, locked installs, failure issue, actions pinned to SHAs, locks match requirements), `tests_repo/test_state_scripts.py` |
| 2 Biasguard discovery | `checks.yml`: `python -m unittest discover -s biasguard -t . -v` (67 tests) |
| 3 Lint gates | `ruff.toml` (F, E9; mesa/public/runs excluded), `repo` job runs ruff 0.17.7; `site/tests/lint-page.cjs` (ESLint `no-undef` on the built page) in `site-smoke` |
| 4 Invalid review files | `biasguard/news.py`: `invalid` count, stderr log (file, error class, problem code), `apply`/`pack` exit 2 unless `--allow-invalid`; 3 tests |
| 5 Masked collection | `scraper/export_compact.py` masks titles and summaries via `pipeline/capraz_pipeline/privacy.py`; test with a synthetic checksum-valid number |
| 6 Locked deps | `pipeline/requirements.lock`, `scraper/requirements.lock` (hashes) for jobs that push; scraper pinned exactly; `validation/requirements.txt` = `-r mesa_bias_expanded/requirements.txt`; root `package.json` + lock (eslint 10.17.0, globals 17.15.0, playwright 1.63.0), `npm ci` |
| 7 State backups | `daily-analysis.yml`: workflow `contents: read`; `state` artifact (14 d); `save-state` job (only writer) runs `scripts/push-state.sh`; `scripts/restore-state.sh`; runbook in ADR 0004 |
| 8 Failure alerts | `notify` job (`issues: write`) in daily-analysis and collect-recent |
| 9 Freshness | `scripts/freshness.sh`; README and `runs/narr/WEEKLY.md` step 0 |

Deviations: ESLint pinned at 10.17.0, not 10.1.0 (npm audit: moderate minimatch advisory in 10.1.0, fixed in 10.17.0).
Ruff pinned at 0.17.7 (staff verified it; 0.16.9 also clean).
Tech debt created: the failure-issue step is duplicated in two workflows (5 lines); collector push is still in the collecting job (phase 2).

# SDE — tech-debt-2026-12 phase 2 (2026-12-17)
Built on `claude/tech-debt-phase2` (on top of phase 1).

| Item | Files |
|---|---|
| 4 Vendor source | `site/vendor/` is the source; `site.py` `VENDOR = SITE / "vendor"`; `assemble()` still copies to `public/vendor/` (same blobs, no repo growth); test that the committed copy does not drift; README |
| 8 Mesa lab label | README: separate vendored lab, synthetic, used only by the offline biaslab simulation, own checksums and `mesa` job |
| Smoke polling | `site/tests/smoke.cjs`: `until(page, fn)` polls the condition the next assertion checks (13 places); on timeout the assertion still reports. Waits kept on purpose: animation/scroll/hover dwell, the delayed URL-pack route, the per-route boot wait, and the settle before the staged hero checks (polling it failed 3 visibility checks at 390 px). Bug found by the polling: the touch test's "tap elsewhere" hit the sticky nav and went to `#/`, so the next check (a non-navigating row keeps the hash) ran on the home page. The heading is now centred before the tap |
| Collector summary | `scraper/status_summary.py` (+ 3 tests): unfinished publishers, counts only; `backfill.py` exit 3 uses the same `UNFINISHED` tuple |
| Collector split | `scraper-collect-recent.yml`: workflow `contents: read`; `collect` uploads artifact `recent` (export + db, 2 d); `push` (only writer, no scraper code) commits, trims the db, saves the cache after the push; `tests_repo/test_ci.py` guard; ADR 0004 decision 7 |

Verified locally: push + trim steps extracted from the workflow and run against a bare repo (first run and normal run).
Not changed: the per-route boot wait in smoke (9 s first / 2.5 s after) — charts animate in after data load, and no single
DOM signal marks "done"; README still names the old collector repo in three places (owner is archiving it).
