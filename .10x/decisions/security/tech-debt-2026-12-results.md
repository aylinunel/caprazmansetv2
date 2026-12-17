# Security results — tech-debt-2026-12 phase 1 (2026-12-17)
- Daily workflow: default `contents: read`; only `save-state` (no installs, sparse checkout, `persist-credentials: false`) holds `contents: write`; `notify` holds `issues: write` only. Guarded by tests_repo.
- Every `uses:` pinned to a 40-char SHA (new: download-artifact v4.3.0 d3f86a1); guarded by tests_repo.
- Jobs that push install from hash-locked files; npm tools from package-lock.json (`npm audit`: 0 vulnerabilities).
- Logs of invalid review files carry file name, exception class and problem code only (test asserts no quote leaks).
- New collection is masked before commit. `backfill-data` rewritten to one masked commit (71b706d, 0 IDs left).
- Open: delete Actions caches `recent-db-*`, `pipeline-root-*`; protect `main` (decided yes, owner applies); collector job split (phase 2).
