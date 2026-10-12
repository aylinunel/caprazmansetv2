# Validation record

Checked at 2026-10-12T19:39:18.831580+00:00 (UTC).

## Automated checks

`python -m unittest -v`: all 5 tests passed.

Covered RSS/Atom, invalid dates, UTF-8 Turkish text, article/feed/sitemap discovery, URL validation, 53-source/117-feed configuration, HTTP 304 reuse, restart persistence, independent publisher failures, and partial-feed preservation on timeout.

The original XLSX loaded through `--sources` was verified to match the complete JSON configuration: 53 publishers and 117 valid feed URLs. A prose note in the workbook's RSS address column is ignored as a non-URL.

## Live run

Command:

```bash
python news.py --limit 2 --timeout 8 --site-timeout 120 --db final_check.sqlite3 --status live_source_status.json > live_sample.jsonl
```

- Attempted all 53 publishers.
- 50 returned recognizable news; 100 unique stories were stored.
- Slowest publisher completed in 111.40 seconds with 16 concurrent requests allowed across publishers.
- Unsupported or inaccessible responses: Anadolu Ajansı, Instacp, GazetelerdeBugün.
- All three unsuccessful publishers produced gateway errors or failed endpoint attempts. This does not establish that those sites are globally unavailable. Their per-request diagnostics are preserved in `live_source_status.json`.
- HTML fallback was exercised on dha, memurlar, nefes, oksijen, sondakika, t24, vatan.
- A second BirGün run against the same database found stories and emitted zero duplicates.

## Full-text checks

A separate run using `--full-text --limit 1 --only hurriyet,t24,oksijen` returned bodies from all three publishers:

| Publisher | Extracted body characters |
| --- | ---: |
| Hürriyet | 981 |
| T24 | 7232 |
| Oksijen | 1678 |

This verifies those examples, not full-text extraction for every publisher. Body extraction can be incomplete or empty on other layouts, paywalls, or dynamically rendered pages. No access-control bypass is implemented.

The dated status report is included for reproducibility. Raw article bodies and local test databases are omitted from this code package. The first user run therefore starts with an empty deduplication database. RSS endpoint availability and page layouts can change; this package cannot guarantee permanent coverage or capture every article between polling rounds.
