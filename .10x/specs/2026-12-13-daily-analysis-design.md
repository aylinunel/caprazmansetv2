# Daily analysis job — design (2026-12-13)

Status: **draft, awaiting owner approval**. Implements architecture step 0
(`.10x/decisions/architect/scalable-architecture.md` §4.5).

## Goal
Every day, without anyone running anything, the site reflects the newest collected news. The analysis
runs on the data `scraper-collect-recent` collects (every 6 h, into the private `backfill-data` branch),
and only a build that passes every publish check goes live. The last good build stays live otherwise.

## Flow
```
cron, daily 01:41 UTC (04:41 Türkiye; after the 00:17 collection)  + manual workflow_dispatch
  1. checkout main; fetch backfill-data (collected exports) and pipeline-state (store, day caches,
     events-members.json, last core.bin)
  2. python -m capraz_pipeline run --from <exports> --since 2026-09-01 --no-validate
     (ingest only new days; clustering/topics recomputed, ~15 min at current size)
  3. publish checks (all must pass):
     - headline count within ±40 % of the previous build's last-7-day median
     - every active outlet present
     - < 2 % of existing event ids changed
     - pack size budgets
     - privacy: no checksum-valid national ID in titles or ledes
     - smoke render of the built page (the CI smoke test)
  4. pass  → save pipeline-state; publish the site (target: open decision 1)
     fail  → job fails, GitHub emails the owner; nothing is published; state is not saved
```
- `concurrency: daily-analysis` so two runs never overlap; collection and analysis do not block each other.
- Freshness: the job also fails if the newest collected story is more than 36 h old (the collector stalled).
- State branches are private (the repository is private) and are force-pushed as a single commit, so
  they do not grow git history by ~60 MB a day.

## Cost
About 15–20 Actions minutes a day for the analysis, plus about 900 a month for collection: roughly
1,500 minutes a month from the plan's included minutes.

## Open decisions (owner)
1. **Where the public site is published:**
   - GitHub Pages, which needs a paid plan for a private repo;
   - Cloudflare Pages, free, needs a deploy token as a repository secret;
   - the Final CM artifact, which cannot be updated from Actions, so it would be a manual snapshot.
2. **Daily AI review (BiasGuard):**
   - off at first, so new events show "henüz incelenmedi"; or
   - on, with an LLM API key as a repository secret and the approved $5/day cap.
3. **Time of day:** default 01:41 UTC.

## Tests
- Workflow linted (actionlint) and listed in `tests_repo/test_ci.py`.
- The publish checks are a small Python module with unit tests (synthetic builds that pass and fail each check).
- A first run is done by hand (`workflow_dispatch`) before the schedule is switched on.
