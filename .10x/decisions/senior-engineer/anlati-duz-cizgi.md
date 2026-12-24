# Anlatı "Düz çizgi" (2026-12-24)

Design: `docs/superpowers/specs/2026-12-24-anlati-duz-cizgi-design.md`. Audit: `.10x/reviews/2026-12-24-ponytail-audit.md`.

| Decision | Why not the alternative |
|---|---|
| One component, `site/js/v7/cizgi.js` (`czBuild(el, P)`), fed by `czExample()` and `czFindings()` | Two inline copies would repeat about 200 lines of geometry |
| D3 through the existing `d3Load`; no new dependency | A hand-written version would rebuild the approved motion |
| Example headlines chosen by rule in `logic.js` | A hand-kept list goes stale every Saturday when new weeks are coded |
| Every open text is measured once, and the tallest sets the stage height | Fixed heights cut off long live headlines |

## To know when changing this
- `go()` calls `classes()` before `target()`: `target()` measures text whose visibility `classes()` decides.
- `CZ_EX` holds the fixed wording for the Girne example. If `D.N.girne` disappears, the first coded event is used with neutral wording.
- `AN_SENSITIVE` is a word list, so an unusual phrasing can get through. An editor rejection removes the whole story.
- `AN_CACHE` must be cleared wherever `REV7` changes.
- `geom()` writes a copy of every text, then reads all heights at once. Reading a height between two writes brings the slow load back.
