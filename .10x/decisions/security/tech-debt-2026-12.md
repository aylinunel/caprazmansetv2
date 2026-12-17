# Security — tech-debt-2026-12 (2026-12-17)
Verdict: approve with changes. Counts only, no IDs printed.
- `backfill-data` holds unmasked national IDs (101 next to "kimlik/T.C.", 458 more checksum-valid). Mask in `export_compact.py`; history rewrite = owner decision.
- `runs/`, `data/`, `public/`: no national IDs (55 checksum-valid hits are all-digit event hash ids).
- Push in its own job with `contents: write`; the analyse job with `contents: read` (install scripts never share a job with the token). Collector: phase 2.
- Hash-locked requirements for write-access jobs; `npm ci` from a lock file.
- Log file name, exception class and problem code only; never `str(e)` (validators can echo quotes/model output).
- All `uses:` already SHA-pinned. Owner: protect `main`.
