# QA results — tech-debt-2026-12 phase 1 (2026-12-17)
All run locally (GitHub Actions is blocked by billing), each exit code read separately:
pipeline 0 · biasguard discovery 0 (67 tests) · validation 0 · tests_repo 0 (22) · scraper 0 (90) · site logic 0 · mesa 0 ·
ruff 0.17.7 0 · page lint 0 · actionlint 0 · smoke ×3: see `.10x/reviews/2026-12-17-qa-report.md`.
Mutation checks: renaming `trCmp` makes the page lint fail (22 call sites); removing the mask makes the mask test fail.
Pipeline and scraper tests also pass on clean venvs installed with `--require-hashes` from the new locks.
Not verifiable until billing is fixed: artifact upload/download between jobs, the `save-state` push auth, `notify` issue creation, pip/npm caches.
