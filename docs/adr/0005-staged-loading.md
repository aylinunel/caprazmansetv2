# ADR-0005: Load the site's data in stages

**Status:** Accepted (owner, 2026-12-23: release 1, with the button for searching all headlines)
**Date:** 2026-12-23
**Plan:** `.10x/specs/2026-12-23-staged-loading-plan.md`

## Context
The page downloads `core.bin` and every monthly headline pack before it shows anything: 39.4 MB of gzip on 23 December 2026, 52.5 MB as
base64 on Final CM. ADR-0002 said to revisit this "once the corpus passes roughly 500k articles"; it holds 820,411. Only 27% of the
headlines belong to an event. One missing month blocks the site. A partial total must never be shown as final.

## Decision
- `site.assemble()` splits the build's packs (`pipeline/capraz_pipeline/stage.cjs`): `start.bin` (small analyses, totals, the events the
  home page shows), `index.bin` (a light row per event, official notices, the remaining totals), `w-YYYY-Www.bin` (one week of events
  with their headlines) and `r-YYYY-MM.bin` (headlines in no event). URLs (`wu-`, `ru-`) and spots (`wl-`, `rl-`) follow the same split.
- Totals that need every headline are computed at build time by the site's own JavaScript, run in Node (`site/js/stage.js`, `stageBuild`).
- `start.bin` lists every file with a stamp of its content; the page refuses a file whose stamp differs and offers a reload.
- Reading something that has not arrived throws a `StageMiss` that names its files. `route()` loads them and draws again, so a page
  that forgets to say what it needs costs a second draw, never a wrong number.
- `core.bin` and `a-*.bin` stay as build outputs for BiasGuard, the labs and the checks, but are no longer sent to readers.

## Alternatives considered
| Alternative | For | Against |
|---|---|---|
| Only speed up processing | small | download, growth and the missing-month problem stay |
| The full `/api/v1` contract (`.10x/decisions/architect/scalable-architecture.md`) | smallest pages, ready for a back end | new addresses and schemas are one-way doors; every finding moves first |
| Load months newest first, with today's packs | small | 73% of each month is headlines most pages never show; totals would be partial |

## Consequences
- **Easier:** the home page stops growing with the archive; one missing file affects only its own pages.
- **Harder:** a new scan over every headline needs `wholeTotal()` and a line in `stageBuild()`; there are more files to publish, in a fixed
  order; assembling the page needs Node.
- **Changes for readers:** searching every headline needs an extra download (owner decision, plan §9).
- **Next:** `/api/v1` files can replace the staged files one by one. Event addresses stay as they are until that work decides otherwise.
