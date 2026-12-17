# Security — architecture-docs (2026-12-17)
Threat model and trust boundaries documented in `docs/architecture/SECURITY.md` (B1–B5, STRIDE table).
Verified in code: lxml `resolve_entities=False, no_network=True`; response cap 5 MB / 40 MB; no secrets in any workflow;
`persist-credentials: false` on checkouts; BiasGuard schema validation and redacted provider errors.
Open risks:
- S1 HIGH: `caprazmansetfinal` public with unmasked IDs in history (owner: make private).
- S2 MEDIUM: `main` unprotected (owner: Settings → Branches).
- S3 FIXED 2026-12-17: SRI on all five CDN fallbacks (`CDN_SRI` + `scriptTag()` in `site/js/v7/core.js`); browser-verified: genuine files load, tampered files are refused. G6 fallback pins 5.0.51 while local is 5.1.1 (pre-existing).
- S4 LOW: no CSP. S5 LOW: Google Fonts sees reader IPs. S6 LOW: unreachable objects on GitHub. S7 LOW: `esc()` leaves `'`.
