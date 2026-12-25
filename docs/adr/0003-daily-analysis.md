# ADR-0003: Daily analysis job; the site stays the Final CM Claude artifact

**Status:** Accepted (owner decisions recorded 2026-12-13; hosting revised 2026-12-14)
**Date:** 2026-12-13
**Deciders:** Aylin Unel
**Spec:** `.10x/specs/2026-12-13-daily-analysis-design.md`

## Context

The collector runs every 6 hours in this (private) repository and commits compact exports to the
`backfill-data` branch. The analysis (ADR-0002) is only run by hand, so the public site stops at
the frozen 8.2 snapshot (1 Sep – 13 Nov). The owner's requirement: *the scraper pulls data every
day and it is analysed automatically.*

Measured on 2026-12-13 with the full `backfill-data` contents (`python -m capraz_pipeline run
--since 2026-09-01 --no-validate`, one core):

| | |
|---|---|
| collected rows read | 1,369,406 |
| unique headlines | 731,622 over 104 days (≈12,000/day in December, ≈3,000/day in September) |
| events | 18,922 (140 hand-checked) |
| cold run (empty store, no caches) | 46 min wall clock |
| warm run (store and caches present) | 44 min: the build recomputes everything, so caches save little |
| peak memory | 6.4 GB (GitHub's private-repo runners have about 7–8 GB plus swap: little headroom) |
| day store + caches (`--root`) | 150 MB |
| published site | 100 MB (largest file 15.3 MB, `l-2026-11.bin`) |
| state needed for stable ids | `core.bin` 3.9 MB + `events-members.json` 3.2 MB |

The architecture plan (`.10x/decisions/architect/scalable-architecture.md` §5, step 0) assumed a
daily full rebuild stays workable to about **500k headlines**. The corpus is already at 731k,
because the collector now reads far more sitemaps (including official-notice pages) than when the
plan was written. Full rebuilds still finish well inside a 150-minute job, so step 0 is still
the right next step, but step 4 (incremental clustering) is closer than the plan expected.

## Decision

One scheduled workflow, `.github/workflows/daily-analysis.yml`, at 01:41 UTC (after the 00:17
collection), also runnable by hand:

```
backfill-data ──┐
pipeline-state ─┼─▶ capraz_pipeline run ─▶ publish checks ─▶ smoke render ─▶ run artifact `site` (7 days)
Actions cache ──┘   (ingest new days,      (all must pass)                    │
 (day store)         full rebuild)                                            ▼
                                                                 force-push pipeline-state
```

- **Hosting: the Final CM Claude artifact, refreshed on request** (owner decision, 2026-12-14; replaces
  the 2026-12-13 Cloudflare Pages decision). GitHub cannot publish a Claude artifact, so the job keeps
  each checked build as the run's `site` artifact for 7 days, and a Claude session republishes Final CM
  from the newest one when the owner asks. `public/` on `main` stays the frozen 8.2 snapshot pinned by
  the provenance tests (decision 4); the job never writes to `main`.
- **State is split by whether it can be rebuilt.**
  - *Durable, small, not derivable:* the last checked `core.bin` and `events-members.json`
    (they keep event ids, and therefore links and reviews, stable), `events-gone.json` (retired ids and their headlines,
    so an old link leads to the event that took them; first filled from `data/reference/events-gone.json`) and the carried-forward
    BiasGuard results. They live on the private `pipeline-state` branch as one force-pushed
    commit (≈7 MB), written only after every check passed, so each run compares against a good
    build.
  - *Large, derivable:* the day store, embeddings and models (150 MB). They live in the Actions
    cache. A cache miss only costs a cold run.
  - The first run seeds the state from the frozen 8.2 `core.bin`, so 8.2's event ids and its
    BiasGuard reviews carry over.
- **AI review off** (decision 2). The BiasGuard results in the state are carried forward unchanged;
  new events show "henüz incelenmedi".
- **Publish checks** (`capraz_pipeline/publish_checks.py`, unit-tested). Any failure fails the job,
  keeps no `site` artifact and saves no state:
  - freshness: the newest collected day is at most yesterday (the collector has not stalled);
  - volume: the newest complete day is at most 40 % below the lower, or above the higher, of the medians of the 14 and the 28 days before it (one 7-day median until 2026-12-23: the half-collected 15–21 Dec failed the normal days after it);
  - outlets: every active outlet has stories from the last two days;
  - event ids: under 2 % of the last checked build's ids disappear. The first run, against the frozen 8.2 seed, allows
    10 %: moving from 8.2's corpus to the full backfill dissolved 287 borderline 5-outlet events and
    re-identified 268 grown ones (555 of 9,230, 6.0 %; none had a BiasGuard review);
  - validation: the section, political, event-grouping and event-topic accuracy figures are present (since 25 Dec 2026 the job
    no longer passes `--no-validate`; the classifier's cross-validation runs once per model and is cached with it);
  - sizes: every file ≤ 24 MiB (32 MiB once base64-encoded for the artifact), the site ≤ 250 MiB;
  - privacy: no checksum-valid national ID number in any title or lede;
  - smoke render of the built page (the CI smoke test).
- `concurrency: daily-analysis`: two runs never overlap. Collection and analysis do not block
  each other.

## Options considered

- **Commit the build to `public/` on `main` daily.** Rejected: about 100 MB a day of history, and it
  breaks the provenance pins of the frozen snapshot.
- **Keep the whole store on a state branch.** Rejected: 150 MB force-pushed daily for data that can
  be rebuilt from `backfill-data`; the cache is the right home for it.
- **A self-updating website** (Cloudflare Pages, or a small public repo on GitHub Pages; the data
  repository itself must stay private). Deferred by the owner: Final CM stays the site for now.
  Switching later changes only the step after the checks.
- **A scheduled Claude session republishing Final CM daily.** Rejected for now: about 130 MB of
  base64 data per refresh over several uploads, and a session a day, for an update the owner can ask
  for when needed.
- **Incremental clustering now (plan step 4).** Deferred: a full rebuild fits the time budget today,
  and step 4 is marked risky in the plan.

## Consequences

- The analysis runs daily without anyone running anything; Final CM changes only when refreshed. A failed check emails the owner (GitHub's
  failed-workflow notice) and no build is kept.
- Cost: about 45 minutes a day (≈1,400 minutes a month, growing with the corpus), plus about 900 a
  month for collection: about 2,300 Actions minutes a month.
- Final CM is visible only to the owner until shared from claude.ai.
- **To revisit:**
  - **memory first**: at 6.4 GB peak the job is the first thing to break as the corpus grows. If a run is
    killed for memory, add swap to the job or move to a larger runner, and bring plan step 4 forward;
  - when a cold run passes about 90 minutes, or the corpus passes about 1.5 M headlines: do plan
    step 4 (incremental clustering with weekly and monthly rebuilds);
  - when a month's pack nears 24 MiB (November's lede pack is 15.3 MB): split packs by half-month;
  - the volume band if weekend dips or new sitemaps trip it falsely.
