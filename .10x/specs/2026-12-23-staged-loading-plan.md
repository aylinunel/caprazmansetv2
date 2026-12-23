# Staged loading (Hard 1, C5, rest of R9)

Status: **release 1 approved and built (2026-12-23), not published; release 2 waits for the owner** · 2026-12-23 · Slug: `staged-loading` · Decision record: `docs/adr/0005-staged-loading.md`
What was built, and where it differs from this plan: `.10x/decisions/senior-engineer/staged-loading.md`. Sizes are measured on the 23 December data (820,411 headlines, 20,903 events) unless marked *estimate*.
"Raw" is the gzip pack; Final CM serves it as base64, one third larger, before any compression by the host.

## 1. Why (CTO, Product Manager)

**Problem.** Nothing appears until every headline has arrived and been processed.

| Today | Value |
|---|---|
| Download before the first screen | 39.4 MB raw, 52.5 MB on Final CM |
| Time to first screen with the files already local, normal processor | about 6 s |
| Same, processor slowed 4× to imitate a phone | about 25 s |
| Page memory | about 380 MB |

- The archive grew by 233,252 headlines in the first 23 days of December, so all four numbers keep rising.
- 598,625 headlines (73%) belong to no event. Readers download them for search, the notice list and a few totals.
- One missing month file blocks the whole site (C5).

**Success**
1. The home page needs at most 1.5 MB raw of data (2 MB on Final CM). Today: 39.4 MB.
2. First screen in at most 5 s at 4× slowdown with local files.
3. A missing file leaves the rest of the site working, and the page says what is missing.
4. Every number equals today's. A number that is not ready is shown as loading, never as a smaller number.

**First test (2026-12-23, throwaway):** today's page, given only the last 7 days of events and their headlines, opened the home page with
its hero and six cards and no script errors:

| | Today | Last 7 days only |
|---|---|---|
| Data | 39.4 MB raw, 52.5 MB on Final CM | 1.35 MB raw, 1.8 MB on Final CM |
| First screen, normal processor | 5.8 s | 0.8 s |
| First screen, 4× slowdown | 25.4 s | 1.9 s |
| Page memory | 383 MB | 25 MB |

One run each, files local, so network time comes on top. Totals on that page were wrong, because the test had no build-time totals.

**Not in scope:** new event addresses, a back end, splitting the code per page, new findings, any change to the look.

**Verdict: do it now, in two releases.** Readers feel the first; the second makes the heavier pages light.

## 2. Options (Principal Architect)

| Option | Home page data | Effort | Verdict |
|---|---|---|---|
| A. Keep loading everything, only speed up processing | 39.4 MB | Small | No: C5 and growth stay |
| **B. Split the packs into stages, totals computed at build time** | **1.35 MB (first test)** | **Medium** | **Recommended** |
| C. The full `/api/v1` design approved on 6 November | under 0.1 MB (its budget) | Large: new addresses, schemas, all findings moved to Python | Later: B is a step towards it |

B follows the approved principle "readers never download the archive". It leaves C's one-way doors (addresses, schemas) closed.

## 3. Design (Principal Architect, Staff Engineer, DBA)

| Stage | File | Holds | Raw size | Loads |
|---|---|---|---|---|
| 1 | `start.bin` | totals, outlets, small analyses, last 7 days of events with their headlines | 1.35 MB in the first test, before removing older analyses and adding totals | before the first screen |
| 2 | `index.bin` | one light row per event, the remaining analyses | about 2.6 MB | in the background, right after the first screen |
| 3 | `w-YYYY-Www.bin` | one ISO week: event members and their headlines | 0.2–1.1 MB; 9.5 MB for all 17 | when an event or page needs that week |
| 4 | `r-YYYY-MM.bin` | headlines in no event | 3.4–11.2 MB; 26.7 MB in all | only when the reader asks |

URL and spot packs (`u-`, `l-`) stay monthly. They are fetched for the month in view, not all at once.

- **An event belongs to the week of its first headline** (`e.f`). No headline is in two events, so each is in exactly one file.
- **Consumers stay as they are.** The build keeps writing `core.bin` and `a-*.bin`: BiasGuard, the validation labs, `aix`, `lens` and
  `publish_checks` read them. A new `pipeline/capraz_pipeline/stage.py` derives the staged files, like `urlpack.py` does for URLs.
- **One source per number.** Totals that need every headline are computed at build time by the site's own JavaScript, run in Node
  as `score_bridge.cjs` already does. No second version of the rules in Python.
- **Every file carries the build id.** If a republish lands while someone is reading, a mismatched file is refused and the page
  offers a reload. Today's all-at-once load hides this problem; staged loading would expose it.
- **`D.A` is locked until everything is loaded.** Reading it earlier throws an error. Any scan we missed then fails a test instead of
  showing a wrong total. This is the main protection against critical issue C1 coming back.

### What each page needs

| Page | Needs | Release 1 | Release 2 |
|---|---|---|---|
| Home | `start` | instant | same |
| Olaylar, Konu, quick search | `start`, then `index` | list fills after about 2.6 MB | same |
| Event page | its week | 0.2–1.1 MB; nothing extra for the last 7 days | same |
| Kurumlar, Kurum, Örüntüler, Anlatı, Benim | totals, `index`, some or all weeks | up to 9.5 MB, with progress | build-time totals; weeks only for lists |
| Search in all headlines, notice list, review desk | everything | on request, size shown | same |

### Hidden dependencies on the full archive
Found by reading every use of `D.A`; each needs a build-time total or it will show a wrong number:

| Where | What it needs |
|---|---|
| `STAT`, `POLBY` (app.js 21–41) | per-outlet counts, daily counts, mean and spread of the score |
| `notices()` (turkish-layer.js) | which events and headlines are official notices; also the slowest step after unpacking (1.2 s, about 5 s on a phone) |
| `batchMinutes()` (logic.js 776) | **event pages**: which publication minutes are batch times, for "who was first" |
| `kuKeys`, `kuMean`, `topicHeat`, `deviceStats`, `timingProfile` | rates per outlet, bloc and technique |
| `respectCounts`, `grammarCounts` | text patterns over every headline of an outlet |
| `parti.js` 34 | the text of all political headlines, not a total: precompute its rows |
| `corpusExample`, "12 most loaded", latest notices per outlet | the chosen headlines themselves |

## 4. Tasks (Engineering Manager, Senior Engineer)

Sizes: S = one file and its test, M = a few files, L = many call sites. Each task ends with all checks green.

**Release 1: fast home page, events and failures**

| # | Task | Files | Size | After |
|---|---|---|---|---|
| 0 | **Done:** throwaway test of the home page (§1); both targets met | scratch | S | – |
| 1 | Parity recorder: save the visible text and numbers of about 30 addresses from today's version | `site/tests/` | M | – |
| 2 | `stage.py`: `start`, `index`, `w-`, `r-` files, build id, tests that every headline lands in exactly one file | pipeline | M | 0 |
| 3 | Build-time totals in Node, compared with the browser's values on the full data | pipeline, `site/js` | L | 1 |
| 4 | Loader: `cmNeed(kind, key)`, retry for one file, build-id check, locked `D.A` | `loader.js` | M | 2 |
| 5 | `route()` waits for what the page needs: progress line, size, inline error with "Yeniden dene" | `app.js` | L | 3, 4 |
| 6 | Home, Olaylar, Konu, event page and quick search on stages 1–3; remaining pages load the weeks or everything | `app.js`, `v7/` | L | 5 |
| 7 | "Tüm başlıklarda ara" on request | `app.js` | S | 5 |
| 8 | Publish checks, size budgets, `final_cm.py`, runbook | pipeline, scripts, docs | M | 2 |

Release after 8.

**Release 2: light outlet and pattern pages**

| # | Task | Size |
|---|---|---|
| 9 | Kurumlar and Kurum from build-time totals | L |
| 10 | Örüntüler, partiler and Anlatı from build-time totals | L |
| 11 | Remove what no page reads any more | S |

**Order and parallel work:** 1 and 2 can run side by side, and 8 can start once 2 is done. 3 → 5 → 6 run
one after another, because they touch the same code in `app.js`.

**Tricky parts**
- `v3scrub()` rewrites the section of notice headlines after loading. It must also run on headlines that arrive later.
- `ART[id]` is used without a check in many places; a missing headline currently breaks the page. Pages must wait first.
- `EV`, search order and `D.E.length` are built once at start and must be rebuilt when `index.bin` arrives.
- `Benim` keeps saved event ids. An old one needs `index` before the page may say it no longer exists. The same goes for
  "Haber bulunamadı": an unknown id may only be declared missing after `index` has loaded.

## 5. Verification (QA)

| Check | Passes when |
|---|---|
| Parity | the 30 saved addresses show the same text and numbers as today, after loading completes |
| No partial totals | with `D.A` locked, a full browser test raises no error, on a cold open of each address |
| Missing file | with each kind of file removed in turn: the home page still opens (except `start.bin`), the page names what is missing, retry works |
| Slow network | on a throttled connection a page shows progress, never an empty page or a zero |
| Cold shared link | an old event opens from its own link with only `start`, `index` and its week |
| Quick navigation | leaving a page while it loads never draws the old page over the new one |
| Mixed versions | a file from another build is refused, and the page offers a reload |
| Budget | `start.bin` at most 1.5 MB, a week at most 2 MB, checked in `publish_checks` |

No existing smoke check may be removed. Smoke reads full-archive numbers in places; those checks wait for loading instead.

## 6. Security

- **Must fix with task 2: the national ID check only reads `a-*.bin` and `l-*.bin`.** Titles in the new files would pass unchecked.
  It must cover `start`, `w-` and `r-`, with a test that plants a fake number in each.
- The build's masking (`privacy.py`) runs before packing, so the new files hold already masked text.
- No new data becomes public, no new outside host, no new permission in the workflows.
- File names built from the address (`#/olay?e=`) come from the event row, never from the reader's text.

## 7. Delivery and operations (DevOps, SRE)

- **Files:** Final CM goes from 19 files to about 40; the limit in the approved design is 511.
- **Publishing order:** new data files first, `index.html` last. Old files stay until the next publish, then are removed.
  `final_cm.py` must say so, because its batches are not published in one step.
- **`final_cm.py` reads the run's `site` artifact.** An artifact built before this change has no staged files: the script must stop
  with a clear message.
- **Rollback:** republish the previous version's page and files. Release 1 keeps the old files for one publish, so this works at once.
- **Daily run:** staging adds a build step. Its time is not measured yet; task 2 records it (the build took 37 minutes on 23 December).
- **Watch after release:** the budgets in `publish_checks`, and one real phone test before the owner calls it done.

## 8. Risks

| Risk | Protection |
|---|---|
| A partial count looks final (C1) | locked `D.A`, build-time totals, parity check |
| Build-time and browser rules drift apart | one JavaScript source, compared on the full data |
| Pages that need all weeks still feel slow in release 1 | progress and size shown; release 2 |
| Weeks grow with more outlets | the 2 MB budget fails the build before readers notice |
| `start.bin` outgrows its target | met in the first test; the 1.5 MB budget guards it from then on |

## 9. Owner decision

**Search in all headlines.** Today `#/ara` searches 820,411 headlines because everything is already loaded.
- **Recommended:** events, outlets and topics are searched at once. A button "Tüm başlıklarda ara (yaklaşık N MB)" loads the rest.
- **Alternative:** load the rest in the background on every search. No extra tap, but up to about 48 MB of mobile data each visit.

Everything else above is an engineering choice and follows the recommendation unless the owner objects.
