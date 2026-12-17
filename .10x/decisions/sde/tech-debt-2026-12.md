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
