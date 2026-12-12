# Intent — caprazmansetv2 (2026-12-12)
Goal: **review** (no stack change, no rewrite). Owner's words: "use /code-modernization:modernize to review it"
— "it" = the 10x audit `.10x/reviews/2026-12-12-code-audit.md`. Then Karpathy final review.
Must stay true: behaviour unchanged; the site and pipeline keep running (funding-round freeze). No pop-ups asked: the
request was explicit; recorded here as defaults.

## Target versions
| Component | Version | Support ends | Checked (source, date) | Status |
|---|---|---|---|---|
| Python (CI jobs, local) | 3.12 (local 3.13) | 2028-10-31 (3.12) | endoflife.date, 2026-12-12 | supported |
| Python (scraper test matrix) | 3.11 | 2027-10-31 | endoflife.date, 2026-12-12 | ends soon |
| Python newest stable | 3.15 | 2031-10-31 | endoflife.date, 2026-12-12 | supported |
| Node.js (CI) | 22 LTS | 2027-04-30 | endoflife.date, 2026-12-12 | ends soon |
| Node.js newest LTS | 26 | 2029-04-30 | endoflife.date, 2026-12-12 | supported |
| GitHub Actions (checkout, setup-*, cache, artifacts) | v4 lines, SHA-pinned | — | releases API refused in this session | unverified (check github.com/actions/<name>/releases) |
