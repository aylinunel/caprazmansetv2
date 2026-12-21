# Turkish newsroom behaviour lab (`validation/turkishlab`)

Date: 2026-12-20 · Status: lab v1 built; nothing on the site or in the rules changes until a measure passes its check.

## What it is
`python -m validation.turkishlab [--boun-dir DIR] [--parl-dir DIR]` runs eight measures of how Turkish newsrooms word
the same story, over the 388,760 headlines in `public/data`. It writes aggregates and single words only to
`validation/reference/turkishlab.json`, never headline text. Term lists live in `validation/turkishlab/lexicon.py`
(version 1, hand-written hypotheses to review).

**Method shared by every measure:** compare inside events. For each event with both left- and right-placed outlets
(6,003 events), take each outlet's share of headlines with the feature, average per bloc, and report right minus left
with a bootstrap 95% interval over events. Blocs use the configured registry thresholds (`config.PARAMS`; left < 45,
right > 55). Outlets count once per event, so one outlet's house style counts once. Headlines repeated word for word
inside an event (wire copies: 8,290) count once. Kurmanji headlines are taken out of every Turkish measure.

## The eight measures and v1 results (right minus left, inside events)
| # | Measure | Data | v1 result |
|---|---|---|---|
| 1 | Word choice within events (log-odds with an informative Dirichlet prior, Monroe et al. 2008) | own; UD Turkish-BOUN lemmas (CC BY-SA 4.0) | Left-leaning favours *kayyım*, *gazeteci*, *gözaltı*, *vurgun*, *imamoğlu*; right-leaning favours *darbe*, *vefat*, *canlı izle*, *cumhurbaşkan*. SEO formats still show; see backlog. |
| 2 | Agency and evidentiality | own | Agentless death phrases −7.5 pts [−11.3, −3.7], 434 events; sacred (*şehit*, *vefat*) +9.2 [+2.2, +15.8], 100; attribution markers −5.4 [−10.0, −0.6], 418 |
| 3 | Quoted spans: outlet's own voice vs reported | own | own voice −7.0 [−10.5, −3.9], 834; reported −18.5 [−21.9, −15.0], 827 |
| 4 | Groups named, and threat cues | own; TurkishHateMap is the next step | Too few shared events (≤ 17 per group) for a conclusion |
| 5 | Whose deaths, which frame | own | Worker deaths agentless −27.5 [−41.6, −14.2], 31 events; soldier/police "accident" −29.9 [−55.4, −5.2], 11 |
| 6 | One source, two languages | own; Bianet ku–tr (CC BY-SA 4.0) next | 1,182 Kurmanji headlines: AA 1,123, Bianet 48; only 6 sit inside events |
| 7 | Parliament language echoed by outlets | ParlaMint-TR (CC BY 4.0) or TBMM transcripts (CC BY-NC 4.0) | Code ready, not run: needs `--parl-dir` with one `<party>.txt` per party |
| 8 | Deference: a title before a power holder's name | own | Erdoğan titled +44 pts [+33, +56], 86 events (left 17%, right 68%); Bahçeli +26 [+11, +40], 21; İmamoğlu's title almost never used by any bloc |

Read 8 with care: pro-government outlets write "Başkan Erdoğan", not "Cumhurbaşkanı Erdoğan" (A Haber, Sabah, Takvim near
0% for the full title); the measure counts both. Style books differ, which is the deference choice itself, but a split
by title form is in the backlog.

## On the site (2026-12-20, branch claude/wording-site)
Three backlog items moved onto the page, computed in the browser from the headlines it already loads, so they work on
the current data without a pipeline run:
- **Kurum: titles before names** (measure 8). For each person the outlet names in 20+ headlines: its share with a title,
  against the outlets' median. Same rule as the lab, now allowing two words between title and name ("Cumhurbaşkanı
  Recep Tayyip Erdoğan"), which moved the lab's Erdoğan gap from +46 to +44 pts.
- **Olay: AA headline comparison** (backlog 1, first step). AA's first headline, the outlets with the same text, and the
  words each other outlet's first headline adds. "Same text" is not called copying: times cannot show who was first.
- **Batch publication times out of "who was first"** (Opus data finding). An outlet's minute of the day holding 1% (and
  20) of its headlines is a publishing slot (Yeni Asya 00:00, Sabah 07:00): 6.1% of headlines. The Olay timing text,
  the spread chart and the pipeline's lead-lag figures skip them. Court-notice events were already kept out of the
  event lists by the notice filter (turkish-layer.js `notices`), so they needed no change.

## Corrections found while building it (they change earlier numbers)
- A pack's `s` indexes `core["meta"]["packs"]["sources"]` (51 names), not `core["FD"]`. Every per-outlet figure given
  before 2026-12-20 used FD and named the wrong outlet: the Kurmanji headlines are AA's, not A Haber's.
- Earlier bloc figures used thresholds 40/60, not the configured 45/55. "Yaşamını yitirdi 22.4 right vs 4.5 left per
  10,000" does not hold; inside events the gap is about zero (senior-engineer report: +0.5 pts [−3.8, +4.3]).
- Python's `str.lower()` breaks the Turkish İ; the lab uses `tr_lower`. Typographic apostrophes (’) are normalised.

## Outside review
Four independent reviewers had the same brief; reports in `.10x/reviews/2026-12-20-turkishlab/`:
`journalism.md` (a journalism MA group), `senior-engineer.md`, `big4.md` (a consultancy data-science team),
`opus-council.md` (visionary, using four agentic-council skills). Three of them first used the wrong index, as the
brief did, and corrected their reports in place. Opus used thresholds 40/60.

Where they agree, and the lab already follows it: outlets are the unit; wire copy and house style must be removed before
any wording claim; Kurmanji needs a language gate; timestamps are batch slots, so no claim about who published first.

## Backlog: to tackle together
1. **Wire delta** (Opus, senior engineer, Big 4): measure each outlet's edit against the AA headline of the same event.
2. **Outlet effects with event fixed effects** (senior engineer): outlets, not blocs, as the unit; places the 43%
   unplaced sources on a learned government–opposition axis (with 7).
3. **Silence and omission per event** (journalism, Opus, senior engineer): which outlets did not cover an event.
4. **Measure 1 clean-up:** drop SEO formulas ("son dakika", "canlı izle", "kimdir") with a stop-list learned per outlet.
5. **Measure 8 split** by title form ("Cumhurbaşkanı" vs "Başkan") and a headline-length control.
6. **Hand checks** before any public claim: 200 headlines each for measures 2, 3 and 5 (two coders).
7. **TurkishHateMap classifier** for measure 4, kept only if AUC ≥ 0.75 on 300 hand-coded headlines naming a group.
8. **Bianet ku–tr** term map for measure 6; then compare AA's Kurdish and Turkish services on matched stories.
9. **ParlaMint-TR** run for measure 7 (check its date range first; TBMM transcripts are non-commercial).
10. **Paired annotation** (senior engineer, Big 4) to replace the 11-way frame labels.
11. **Products** (Big 4, Opus): brand-safety feed, a citable event benchmark, an opposed-headline benchmark for Turkish
    framing.

## Checks
`python -m unittest validation.tests.test_turkishlab` (12 tests: casing, quotes, Kurmanji, deference, outlet-as-unit,
log-odds sign, lemmas, parliament, pack-source index, wire copies, no headline text in output). Removing the title
pattern, the wire-copy step, the outlet unit, the language gate, the pack-source index or the log-odds sign each fails a test.

## Rollback
Delete `validation/turkishlab/`, its test, `validation/reference/turkishlab.json` and this file. Nothing imports them.
