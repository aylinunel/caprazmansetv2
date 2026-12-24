# Ponytail audit (2026-12-24)

Read fully: `build.py`, `narratives.py`, the event builder, the Anlatı pages, `logic.js` season functions, the review loader. Scanned whole tree: unused
functions, unused CSS classes, copied Python functions. Assumed load: one build a day; many readers of a static page.

| # | Group | Finding | Case | Status |
|---|---|---|---|---|
| 1 | Must | Rejected stories still counted on the season page (`app.js` `rev7Init`) | Reader opens Sezon haritası directly; reviews arrive after `AN_CACHE` is filled | Fixed, smoke test |
| 2 | Must | A build that leaves out a whole hand-checked event crashes (`events.py` `build_events`) | `--since` after that event: empty title list | Fixed, unit test. Second pass: topic training also crashed when the window held no labelled story (`topics.event_topic_model`); those events now have no topic |
| 3 | Should | A clear repeat could be hidden by a very rare value (`logic.js` `narrFindings`) | z -4.5 in one dimension, +4 in another: no finding. The two charts already compared correctly. 0 outlets affected today | Fixed, unit test |
| 4 | Should | The new line chart measured its layout twice on load | 1.4 s blocked on a 4x slower CPU, then 0.6 s, now 0.4 s | Fixed; second pass measures every text in one layout |
| 5 | Should | `narratives._words` lower-cased with English rules | "KIZIL" and "kızıl" counted as different words when choosing stories to code | Fixed |
| 6 | Should | The new chart repeated the side names, side colours and fill/skip counts | Two places to change | Fixed: reuses `V7_BL`, `AN_SC`, `czCounts` |
| 7 | Nice | Code nothing calls: `scanForbidden`, `ownerShadow`, `rankFlows`, `pairedLoading`, `suffixOnly`, `mean`, `nearestParty`, `reviewCountsLine`; CSS for `.masthead`, `#acid`, `.ncard .story`, `.p-no` | Repo-wide search | Deleted |

Not a finding: the functions on `window.CM` look unused but are published on purpose so readers can recompute numbers.
Not read again: `scraper/` (audited 2026-12-23) and security (reviewed 2026-12-17); most of `app.js`, `validation/` and `biasguard/` were only scanned.
