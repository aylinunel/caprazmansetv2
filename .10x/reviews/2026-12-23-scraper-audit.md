# News scraper audit (2026-12-23)

**Scope:** `scraper/` and the two `scraper-*.yml` workflows at `616bc56`; the older `turkish-news-scraper` repo for comparison.
**Lenses:** audit-as-backend-eng, audit-as-prod-readiness, audit-as-perf-eng, audit-as-structural-eng, audit-as-repo-maintainer, security-discipline.
The audit-suite skills assume a Rust/Tauri app; only their general checks were applied.
**Verdict: approve with changes.** The audit changed no code. Findings 1 (alert) and 2 were fixed afterwards on the same branch;
the publishers in finding 1 still yield nothing.

**Evidence:** 97 of 97 tests pass on Python 3.13 (91% line coverage including test files; `backfill.py` 85%, `news.py` 83%); ruff clean;
pip-audit finds no known vulnerabilities; 96 six-hourly exports and 255 article files (1,461,165 rows, 807,508 unique) on `backfill-data`.
No live publisher requests were made.

## Findings

| # | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| 1 | High | **22 of 69 active publishers yield nothing, and the run is still green.** 17 refuse `robots.txt` with 403; the others are nowhaber, szctv, mezopotamya, sendika, teyit. Exit 3 is accepted (`scraper-collect-recent.yml:71`) and is the normal state, so a newly lost publisher looks like the usual ones and `notify` does not fire. | run 51195205780: 45 ok, 22 partial, 2 no_articles | Keep a list of known-blocked slugs; alert when any other publisher finds 0 stories in N runs in a row |
| 2 | High (latent) | **One bad date ends a publisher's run.** `extract.date()` raises `OverflowError` on `0001-01-01T00:00:00+03:00` (`extract.py:134`); so does `parse_day` on `9999-12-31T23:59:59Z` (`backfill.py:128`). Callers catch only `ValueError`, `TypeError` and lxml errors. | Reproduced with 40 stories, one bad: 5 saved, status `error`. Without it: 40 saved. Not seen in any stored status file | Return `None` on `OverflowError` in both functions; add a test |
| 3 | Medium | **The six-hourly schedule runs about twice a day.** Feed-only publishers can lose stories that leave the feed between runs. | Exports per day since 5 Nov: mostly 2, range 1–4; none 16–21 Dec (outage) | Measure feed depth against the gaps; trigger from outside GitHub's scheduler if stories are lost |
| 4 | Medium | **Robots rules can be broken on Python 3.11 and 3.12**, which `README.md:3` says are supported. With `Allow: /` before `Disallow: /private/`, both allow `/private/`. CI uses 3.13 and is correct. | Run on 3.11.18, 3.12.3, 3.13.18 | State 3.13+ and refuse to start on older versions |
| 5 | Medium | **The quick-backfill `collect` job parses publisher pages in a job with `contents: write`** (`scraper-backfill.yml:140-145`). The token reaches only the last step, but that step runs files the earlier steps could have altered. SECURITY.md B2 says write tokens exist only in jobs that run no scraper code. | Read from the workflow | Split into collect and push jobs, as in `scraper-collect-recent.yml` |
| 6 | Medium | **`news.py` reports a 403 `robots.txt` as a timeout.** It waits 60 + 180 s (`news.py:37`) inside a 180 s default budget (`news.py:690`), so the real error is lost and the wait repeats every round. CI uses `backfill.py` and a 900 s budget, so it is not affected. | Reproduced with scaled times | Do not wait longer than the remaining budget |
| 7 | Medium | **Some large publishers use the whole 900 s budget.** haberler and evrensel did in the last run; over all 96 runs mynet, sondakika and aa did in 94. The remainder waits for the next run, about 12 h later. | `seconds` in status files | Check the request spacing and `--dated-only` effect for these two before raising the budget |
| 8 | Medium | **Two copies of the scraper.** `turkish-news-scraper` lacks later fixes (hash locks, split push job, `status_summary.py`). Its schedule is disabled, but its backfill workflow is active. | File diff; Actions API | Archive the old repo |
| 9 | Low | `Retry-After` is capped at 15 s and its date form is ignored (`news.py:447-448`), so a publisher asking for 60 s is retried early, once. | Code | Skip the retry when the wait is over the cap |
| 10 | Low | Redirects are followed before the same-publisher check (`news.py:443-459`), and the target's robots rules are not checked. | Code | Follow redirects by hand, checking each hop |
| 11 | Low | `Backfill.collect` is about 390 lines of nested functions sharing `nonlocal` state (`backfill.py:278-668`). Hard to test in parts. | Code | Extract sitemap discovery and page checking when next changed |
| 12 | Low | Stale docs: README calls the workflow "Test and backfill" and says `--per-day` is sequential (line 141; line 94 and the code say concurrent); the workflow comment says "12 at a time" (default is 48); SECURITY.md S1 calls `caprazmansetfinal` public (it is now private). | Code; GitHub API | Correct the text |

## What is sound
- XML entities and network access are off; response and decompressed sizes are capped; SQL values are parameterized.
- An unreadable `robots.txt` blocks the origin, except for reading Internet Archive copies under `--wayback` (documented, off in the six-hourly run).
- The database is cached only after a successful push, so a failed run's stories are collected again.
- Exported titles, summaries, URLs and status files: 0 values that the national-ID mask would still change.
- No URL variants (http/https, www, trailing slash) of one story among the 807,508 unique rows.
- `url_dates` and sitemap parsing take about 0.7 s each per 20,000 URLs: parsing is not the bottleneck, request spacing is.

## Google News
No Google News scraper API is used, now or in the stored data.

1. **Tried and removed.** From 14 Dec the scraper read `news.google.com/publications/<id>` pages directly (no API, no key) for 17 outlets
   that refuse it. Five pages gave 10 stories each, but 9 of the 11 distinct stories appeared under all five outlets, so they could not be
   credited to an outlet. It was switched off on 15 Dec (`b02a8b7`) and deleted on 19 Dec (`6e941f8`). No row in `backfill-data` has that method or a Google URL.
2. **Still used: publishers' own "Google News sitemaps".** These are XML files on the publisher's site in Google's format, listing recent
   stories with title and publication time. `sources.json` pins eight with Google in the name (Mynet, Sözcü, Son Dakika, Bloomberg HT, Yeni Akit,
   TGRT, Türkiye, Haberler.com); common paths such as `/sitemap_google_news.xml` are also tried. No request goes to Google.
3. **Not in the pipeline:** `check_apis.py` is a manual coverage check for NewsAPI and World News API. Neither is Google, and it stores no articles.

## Not checked
Live publisher responses; whether stories were actually lost to findings 3 and 7; Actions cache size (API access denied).
