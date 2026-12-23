# Staged loading, release 1 (2026-12-23)

Plan: `.10x/specs/2026-12-23-staged-loading-plan.md`. Decision record: `docs/adr/0005-staged-loading.md`.

## Where things are
- `pipeline/capraz_pipeline/stage.cjs`: splits `core.bin` and the month packs. Runs the page's own scripts in Node for the totals.
- `site/js/stage.js`: inlined at the top of `app.js`. Joins files, draws again when one arrives, and `stageBuild()` for the build.
- `site/js/loader.js`: `start.bin`, then `cmLoad(name, stamp)` for the rest.
- `site/tests/parity.cjs <siteA> <siteB> [route ...]`: do two builds show the same text and links?

## Rules for the next change
- A scan over every headline goes through `wholeTotal(key, fn)` and gets a line in `stageBuild()`. Without the line the page
  throws a `StageMiss` for `index` and, once that is loaded, a "dosya geldi, veri yok" error.
- Do not name a local variable after a stage helper: `ptMent` had a local `tot`, which is why the helper is `wholeTotal`.
- Do not catch a `StageMiss` in page code. `stageDo()` needs it.
- `CM.loadAll()` in the console loads everything; the exposed measures need it first.

## Differences from the plan
- An event page loads `index` and its week, not the week alone: other events, "who was first" and the notice rule need the index.
- `start.bin` holds only the week's events the home page can show (six outlets, both sides), not every event of the last 7 days.
- `BGM`, `BLIND` and `LENS` travel with the index; the home page does not read them.
- Official notices travel inside `index.bin` with their URLs (about 0.35 MB), so Resmî ilanlar opens without a week.
- URL and spot files follow the week split instead of staying monthly: an event's spots cost 0.2–1.2 MB instead of 47 MB.
- `stage.py` became `stage.cjs`: the totals run in Node anyway.
- The daily run uploads a new artifact, `data` (the build before the split). `final_cm.py` reads it.
- The reading log now also stores each headline's outlet and score, so "Haber dengem" needs no headline file. Old logs are filled in once.
