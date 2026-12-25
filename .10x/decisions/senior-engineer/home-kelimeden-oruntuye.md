# Home page: from one word to the pattern (2026-12-24)

| Decision | Why not the alternative |
|---|---|
| `homeStories()` picks every story by rule during the build and stores ids in `D.T.home` | A hand-written page goes stale the next day; picking in the browser would need the whole archive |
| Pairs only from headlines at most 12 hours apart, each outlet's first | Later headlines describe a later state of the event, so the difference would not be the outlet's |
| The twin pair prefers one-word differences; the copy changes when none exists (`one`, `share`) | Most weeks have none, and the page must not claim one |
| Headlines grouped by their last two words | Turkish puts the verb last; no model is needed, and the reader can check it |
| Service pages (match times, applications, exam results, prices) are left out by `serviceEvent()`: half of the outlets' headlines, or a third and the event's title | A title test alone also drops real matches and deaths whose title happens to be a guide; the notice rule (`isIlan`) covers official notices only |
| Steps scroll by script; the address stays `#/` | Hashes are routes in this site |
| Removed: `fog.js`, the weekly feed, the foil strip and their CSS | The new page replaces them |

## To know when changing this
- A new week can lack a twin, a grouped event, a gap or any big event. Each section is left out or says so (`smoke.cjs` checks the empty week).
- Anything the home page reads must be in `start.bin` (`stage.js`, `recent` and the `home` key), or it throws `StageMiss`.
- The two dark squares in the week's field sit at fixed places; the text says so.
