# Security review — tech-debt-2026-12 phase 1 (2026-12-17)
See `decisions/security/tech-debt-2026-12-results.md`. Write tokens only in jobs that install nothing; all actions SHA-pinned;
hash-locked Python for pushing jobs; npm lock with 0 audit findings; logs carry no review text; new collection masked.
Open, owner decisions: national IDs already in `backfill-data` history (rewrite), branch protection on `main`.
