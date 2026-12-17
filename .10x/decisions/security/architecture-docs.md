# Security — architecture-docs (2026-12-17)
Threat model and trust boundaries documented in `docs/architecture/SECURITY.md` (B1–B5, STRIDE table).
Verified in code: lxml `resolve_entities=False, no_network=True`; response cap 5 MB / 40 MB; no secrets in any workflow;
`persist-credentials: false` on checkouts; BiasGuard schema validation and redacted provider errors.
Open risks:
- S1 HIGH: `caprazmansetfinal` public with unmasked IDs in history (owner: make private).
- S2 MEDIUM: `main` unprotected (owner: Settings → Branches).
- S3 MEDIUM: CDN fallback scripts load without SRI (`site/js/v7/motion.js`, `graph.js`, `aiimza.js`).
- S4 LOW: no CSP. S5 LOW: Google Fonts sees reader IPs. S6 LOW: unreachable objects on GitHub. S7 LOW: `esc()` leaves `'`.
