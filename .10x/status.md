# Status

## death-verbs-and-job-titles (2026-12-31)
Phase: **On `claude/kadin-and-death-words`** (`validation/turkishlab/naming.py`, Anlatım › Sözcük seçimi)
- [x] Measure 17: the verb of a death headline, each outlet against the others in the same events
- [x] Measure 18: "kadın" or "erkek" before a job, counted by story; the stories' subjects are AI labels (`data/woman_job_topics.tsv`)
- [x] Left and right: only "vefat etti" is stated. "yaşamını yitirdi" and "şehit oldu" also differ, but not without BirGün
- [ ] Hand check by two coders (`handcheck sample --measure 17|18`): both gates are closed
- [ ] New "kadın" headlines count as `unread` until labelled; refresh with `choices --only 17_death_verb 18_titles`

## data-refresh-25-dec (2026-12-27)
Phase: **On `claude/cool-noether-183sai`; not merged, not in CM_Final_v2**
- [x] Anlatı haritası week w17 (19–25 Dec): 20 events; s23877 left out because it mixes two different fires
- [x] AI reviews of the 35 most-covered events of 15–25 Dec, both catalogues (285 events in all)
- [x] Lens, AI against rules, and headline choices recomputed on the 27 Dec build (headlines from 1 Sep to 27 Dec)
- [x] Backfill of 16–21 Dec dispatched (run 52135279730): few stories found, the Internet Archive answers 503/504
- [ ] 16–21 Dec is still thin for about 18 outlets: retry the backfill when the Archive is back
- [ ] The weekly narrative coding schedule fails: its session has no access to this repository
- [ ] 357 of the 860 older media findings have no explanation text (as before); `explain_rules --catalog media` can write them

## five-headers (2026-12-25)
Phase: **Merged (PR 94); not in CM_Final_v2** (design: `docs/superpowers/specs/2026-12-25-five-headers-design.md`)
- [x] Olaylar, Gündem, Anlatım, Siyaset, Kurumlar and the method; Örüntüler is gone, its addresses redirect
- [x] One format for the question pages; duplicates merged
- [ ] Try on a real phone and with a screen reader
- [ ] The gated dataset analyses, once their hand checks pass (places are in the design)

## logo (2026-12-25)
Phase: **Merged (PR 82); live in CM_Final_v2 (version 1798176826-512f)** (spec and plan: `docs/superpowers/*/2026-12-25-logo*`)
- [x] Header, footer, compare mark, tab icon, clicked menu title and two thumbnails; `site/tests/logo.cjs` checks them in a browser

## siyaset-tab (2026-12-25)
Phase: **Merged (PR 80)** (`.10x/decisions/senior-engineer/siyaset-tab.md`)
- [x] Kurumlar › Siyaset with Partiler and Belediyeler; old addresses redirect
- [x] Word-choice summary redesigned: answer, two bars, whole row opens the finding
- [x] Live in CM_Final_v2 (version 1798176826-512f)

## audit-round-2 (2026-12-25)
Phase: **Merged (PR 79)** (`.10x/decisions/senior-engineer/audit-round-2.md`)
- [x] B1, B6, B10, B11 and the empty word rows; B4 came with PR 77
- [ ] Not started: A1 (measure on 100 events first), S1, S2, A4, B7, B9, B3 with S4, B8

## audit-round-1 (2026-12-24)
Phase: **Merged (PR 74)** (`.10x/decisions/senior-engineer/audit-round-1.md`)
- [x] A2 + S3, A5, B2, A3, B5 and the polish list of the 24 Dec audit

## headline-choices (2026-12-24)
Phase: **Merged (PR 72, b1d18fc) and live in CM_Final_v2 (version 1798156614-6a0e)**
- [x] Ideas 13, 15, 9, 11 and 5 from the owner's list: `validation/turkishlab/choices.py` and `edits.py`, `reference/headline-choices.json`
- [x] Site: Örüntüler › Hangi sözcüğü seçiyor (`site/js/v7/sozcuk.js`), shown as raw counts; the tab appears when the build has `D.HC`
- [x] Redesign for readers (2026-12-24): summary of five short answers, invented example lines, 100-dot grids, one-scale bars, "does it hold for the same story?" line; `test_choices.py` fails when refreshed numbers stop supporting the page's fixed sentences
- [ ] Hand check by two coders (`handcheck sample --measure 9|11|13|15`): the gates of all five are closed
- [ ] The numbers are a snapshot (1 September to 27 December 2026): rerun `choices` to refresh, no schedule does it
- [x] List of mayors who changed party completed and dated (2026-12-25, on `claude/nice-noether-khtexa`): `validation/turkishlab/data/municipality_changes.tsv`, report `docs/validation/mayor-party-changes-2024-2026.md`; `13_party` recounted by the side governing on the headline's day
- [x] New tab Örüntüler › Hangi belediye el değiştirdi (`#/oruntu?q=belediye`, `site/js/v7/belediye.js`): timeline, flow, province map and searchable list, from build key `MC` (`municipality_changes.tsv`; its check date is `changes_checked` in `municipalities.json`, set it when the list is refreshed)
- [x] CM_Final_v2 shows the recounted headlines and the municipality tab
- [x] Yeni Parti gap filled (2026-12-25): 196 rows added to `municipality_changes.tsv`, mostly from Doğruluk Payı's maps of 20 November 2026; about 30 towns still missing
- [ ] CM_Final_v2 still shows the municipality list from before that (204 rows)

## emphasis-framing-v5 (2026-12-24)
Phase: **Merged (PR 68, 2ed6071) and in CM_Final_v2; Final CM still shows the older 25 findings**
- [x] Diagnosis: the first live card found emphasis in 177 of 250 events, mostly detail-only cases (PR 63, PR 65)
- [x] Card v5: names the headlines' main verbs and excludes quoted speakers; lab run media-1224 found 16 of 16 positive cases and no finding on any of the 32 controls
- [x] Re-review of the 250 events (`runs/bgm82v5`): 75 emphasis findings, 353 media findings in 187 events
- [x] README table brought up to the 250-event runs (PR 70)
- [x] Second AI check of the 75 findings: 54 real, 13 not, 8 split; rate published (README, method page)
- [ ] Owner: review all 75 on the desk with `docs/validation/emphasis-review-2026-12.md`; every label so far is AI-only
- [ ] Owner: decide where the cards' public "Kaynak" link should point (`source_url` still names `caprazmansetfinal`)
- Branch `claude/fix-emphasis-card` is superseded by PR 65 and PR 68 and can be deleted

## home-kelimeden-oruntuye (2026-12-24)
Phase: **Merged (PR 69, 2026-12-24) and live in the new artifact CM_Final_v2**
(`.10x/decisions/senior-engineer/home-kelimeden-oruntuye.md`; the four proposals are in `.10x/reviews/2026-12-24-home-proposals/`)
- [x] Owner chose design D with C's opening headline, and a new artifact instead of a new Final CM version
- [x] Home page built from the data (`homeStories()` in `logic.js`), old hero, feed and foil strip removed
- [x] All checks and the full smoke test pass on the 24 Dec data with PR 67 and PR 68 merged
- [x] Pull request and merge (PR 69)
- [ ] Try on a real phone and with a screen reader

## anlati-duz-cizgi (2026-12-24)
Phase: **Merged (PR 67); live in CM_Final_v2, not in Final CM**
- [x] Worked example and key findings as lines through four stages (`site/js/v7/cizgi.js`)
- [x] Ponytail audit of the repo; its seven findings fixed (`.10x/reviews/2026-12-24-ponytail-audit.md`)
- [ ] Try on a real phone and with a screen reader

## staged-loading (2026-12-23)
Phase: **Release 1 merged (PR #64, d76db3e); publishing paused on 24 Dec 2026, see handoff** (`.10x/specs/2026-12-23-staged-loading-plan.md`, ADR 0005)
- [x] Plan by CTO, PM, Architect, Staff, DBA, EM, Senior, QA, Security, DevOps and SRE roles, in one file
- [x] Owner approved release 1 and the button for searching all headlines (2026-12-23)
- [x] Task 0: throwaway test; home page 1.35 MB instead of 39.4, first screen 1.9 s instead of 25.4 at 4× slowdown
- [x] Tasks 1–8. Final CM build, one run, local files: home page 1.0 MB instead of 52.5, 4.3 s instead of 23.6 at 4× slowdown;
  40 of 41 addresses show the same text and links as the live build, and the 41st is search with its new button
- [ ] Open a pull request, merge, let one daily run pass, publish to Final CM; then try it on a real phone
- [ ] Release 2 (tasks 9–11): not approved

## ux-fixes (2026-12-22)
Phase: **Done and published (PRs 36, 40 and 60); the remaining fixes are in `.10x/specs/2026-12-22-ux-remaining-fixes.md`**
- [x] Part 1: audit C1–C7 (C4 and C5 in part), R3, R6, N4; design-critique quick fixes 1–9 (7 in part)
- [x] Part 2: home order, event page order, grouped identical headlines, Olaylar filters, type scale
  (`tests_repo/test_type_scale.py`: 13px floor), R1 share links and filters in the address, R2, R4, R5, R7, N1, N2
- [x] Second round (2026-12-23, `claude/upbeat-fermat-nea4bw`, PR 60, published): R8, N6, R9 sizes, Hard 2–4
- [ ] Remaining fixes, owner decisions and live checks: see the file above
- [x] Event pages open with one side-by-side panel (`vsBlock`, `.xvs`): the two furthest narratives where coded, else the
  furthest-left and furthest-right outlet; the same panel leads the Anlatı event page. Published (PR 41).
- [x] "Ayrışan nokta" on event pages: a stage and cards (`pSplits` in `press.js`, `.ayn` in `styles.css`), replacing the split accordion.
  Published (PR 44).

## simbench (2026-12-19)
Phase: **Merged into main**
- [x] System design, QA, DevOps, guardrails review (`.10x/specs/2026-12-19-simbench-plan.md` §1–§4)
- [x] `validation/simbench/`, tests in the `lab` job, `validation/reference/simbench.json` from the real data
- Result: test F1 0.826 at the current 0.33; the train-tuned 0.37 gives 0.822, 95% CI of the gap [−0.023, +0.015]. Threshold unchanged.

## turkishlab (2026-12-20)
Phase: **Lab v1 merged into main; four outside reviews in `.10x/reviews/2026-12-20-turkishlab/`**
- [x] Eight within-event measures, tests, `validation/reference/turkishlab.json` (plan `.10x/specs/2026-12-20-turkishlab-plan.md`)
- [x] Fixed: pack `s` indexes `meta.packs.sources`, not `FD` (earlier per-outlet figures were misattributed)
- [x] On the site (`claude/wording-site`): Kurum titles chart, Olay AA comparison, batch times out of "who was first"
- [x] Remaining ideas (2026-12-21, same branch): silence and owners, wording panel and Kurum grammar, exports,
  axislab (gate fail: held-out Spearman 0.497), hand-check gate (0 / 11 open), hostility classifier (not validated,
  AUC 0.687), phrase spread, parliament phrases (ParlaMint-TR 4.1), AA Kurdish-Turkish pilot (11 pairs)
- [ ] Hand-check coding by two coders opens the gates (`validation/turkishlab/handcheck.py`)

## tech-debt-2026-12 (2026-12-17)
Phase: **Phase 1 and 2 merged; review fixes merged in PRs #27–#29 (2026-12-18)**
- [x] Tech-debt pass, system map, guardrails review
- [x] 10x review: Staff, DevOps, SRE, QA, Security — all "approve with changes"; plan revised (`.10x/specs/2026-12-17-tech-debt-plan.md`)
- [x] ADR 0004 (`docs/adr/0004-ci-hardening.md`)
- [x] Phase 1 tasks 1–9 (branch `claude/tech-debt-phase1`); QA report `.10x/reviews/2026-12-17-qa-report.md`, security `.10x/reviews/2026-12-17-security-review.md`
- [x] Phase 2: vendor source in `site/vendor`, mesa lab label, smoke polling, collector summary + push job (branch `claude/tech-debt-phase2`)
- [ ] Owner: protect `main` (Settings → Branches)
- [ ] Verify workflows with `workflow_dispatch` once billing is fixed

## code-audit-v2 (2026-12-12)
Phase: **Audit complete → modernize review → Karpathy final review → owner approval**
- [x] 10x audit: `.10x/reviews/2026-12-12-code-audit.md` (F1–F9)
- [x] code-modernization review
- [x] Karpathy final review, agreed edit list
- [x] Ponytail ultra whole-codebase review (E7–E9)
- [x] Owner approval, apply, test, push (E1–E9)

## architecture-design (2026-11-06)
Phase: **Design complete — approved**

- [x] Architecture analysis and options (architect)
- [x] Decision council: architect + 2 design critics, 10 points voted
- [x] Owner: URL scheme approved, all-time findings, budget $50–100/month (mid-tier, $5/day cap)
- [ ] Migration step 0: run state out of `out/`, `data` branch, scheduled daily run
