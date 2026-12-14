# ADR-0003: Daily analysis job, published to Cloudflare Pages

**Status:** Accepted (owner decisions recorded 2026-12-13)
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
pipeline-state ─┼─▶ capraz_pipeline run ─▶ publish checks ─▶ smoke render ─▶ wrangler pages deploy
Actions cache ──┘   (ingest new days,      (all must pass)                    │
 (day store)         full rebuild)                                            ▼
                                                                 force-push pipeline-state
```

- **Hosting: Cloudflare Pages** (owner decision 1). Every file is under its 25 MiB limit; the
  checks enforce that. `public/` on `main` stays the frozen 8.2 snapshot pinned by the provenance
  tests (decision 4); the job never writes to `main`.
- **State is split by whether it can be rebuilt.**
  - *Durable, small, not derivable:* the last published `core.bin` and `events-members.json`
    (they keep event ids, and therefore links and reviews, stable) and the carried-forward
    BiasGuard results. They live on the private `pipeline-state` branch as one force-pushed
    commit (≈7 MB), written only after a successful deploy, so the state always matches the live
    site.
  - *Large, derivable:* the day store, embeddings and models (150 MB). They live in the Actions
    cache. A cache miss only costs a cold run.
  - The first run seeds the state from the frozen 8.2 `core.bin`, so 8.2's event ids and its
    BiasGuard reviews carry over.
- **AI review off** (decision 2). The BiasGuard results in the state are carried forward unchanged;
  new events show "henüz incelenmedi".
- **Publish checks** (`capraz_pipeline/publish_checks.py`, unit-tested). Any failure stops the
  publish and leaves the last good site live:
  - freshness: the newest collected day is at most yesterday (the collector has not stalled);
  - volume: the newest complete day is within ±40 % of the median of the 7 days before it;
  - outlets: every active outlet has stories from the last two days;
  - event ids: under 2 % of the last published ids disappear;
  - sizes: every file ≤ 25 MiB, the site ≤ 250 MiB;
  - privacy: no checksum-valid national ID number in any title or lede;
  - smoke render of the built page (the CI smoke test).
- `concurrency: daily-analysis`: two runs never overlap. Collection and analysis do not block
  each other.

## Options considered

- **Commit the build to `public/` on `main` daily.** Rejected: about 100 MB a day of history, and it
  breaks the provenance pins of the frozen snapshot.
- **Keep the whole store on a state branch.** Rejected: 150 MB force-pushed daily for data that can
  be rebuilt from `backfill-data`; the cache is the right home for it.
- **GitHub Pages.** On a private repository it needs a paid GitHub plan; the owner chose Cloudflare
  Pages, which deploys from the job and needs no public copy of the repository.
- **Incremental clustering now (plan step 4).** Deferred: a full rebuild fits the time budget today,
  and step 4 is marked risky in the plan.

## Consequences

- The site updates daily without anyone running anything. A failed check emails the owner (GitHub's
  failed-workflow notice) and nothing is published.
- Cost: about 45 minutes a day (≈1,400 minutes a month, growing with the corpus), plus about 900 a
  month for collection: about 2,300 Actions minutes a month.
- The owner must create the Cloudflare Pages project and add the `CLOUDFLARE_API_TOKEN` and
  `CLOUDFLARE_ACCOUNT_ID` repository secrets (and, if the project is not called `caprazmanset`, the
  `CLOUDFLARE_PAGES_PROJECT` repository variable). Until then the job can run as a dry run
  (`publish` off), which keeps the built site as a run artifact for 3 days.
- **To revisit:**
  - **memory first**: at 6.4 GB peak the job is the first thing to break as the corpus grows. If a run is
    killed for memory, add swap to the job or move to a larger runner, and bring plan step 4 forward;
  - when a cold run passes about 90 minutes, or the corpus passes about 1.5 M headlines: do plan
    step 4 (incremental clustering with weekly and monthly rebuilds);
  - when a month's pack nears 25 MiB (November's lede pack is 15.3 MB): split packs by half-month;
  - the volume band if weekend dips or new sitemaps trip it falsely.
