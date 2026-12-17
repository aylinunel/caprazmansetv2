# QA — tech-debt-2026-12 (2026-12-17)
Verdict: approve with changes.
- Change `tests_repo/test_ci.py` first; it pins exact commands and already missed `test_explain_rules`.
- `python -m unittest discover -s biasguard -t .` = same 64 tests as the 4 named modules.
- Add: every test folder has a CI runner (scraper tests run only in scraper-backfill.yml, path-filtered).
- Item 5 tests: `assertLogs` for invalid selection and invalid/malformed explain files.
- Push script tested twice against a `file://` bare repo.
- Gate: smoke 3/3 green locally before merge. Phase 2: replace fixed sleeps before async assertions with polling.
