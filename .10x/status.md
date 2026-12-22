# Status

## ux-fixes (2026-12-22)
Phase: **Part 1 merged (PR 36) and published; part 2 built on `claude/upbeat-fermat-nea4bw`, not published**
- [x] Part 1: audit C1–C7, R3, R6, N4 (`.10x/reviews/2026-12-22-audit-as-ux-eng.md`); design-critique quick fixes 1–9
- [x] Part 2: home order, event page order, grouped identical headlines, Olaylar filters, type scale
  (`tests_repo/test_type_scale.py`: 13px floor), R1 share links and filters in the address, R2, R4, R5, R7, N1, N2
- [ ] Open: R8 not-found page, R9 download size, N3 (rest), N5, N6; staged loading, swipe comparison, ⌘K search, one component set
- [ ] Not done from C5: opening the site with the months that did load (missing article ids would break lookups)
- [ ] Charts that shrink to fit still draw text under 13px on phones
- [ ] After publishing: try a copied link on claude.ai (the frame passes only plain `#names`; simulated here, not tested)
- [ ] Owner: public contact address or endpoint for error reports; the two forms cannot send until one exists
- [ ] Owner: 8 AI concept names have no Turkish name in the data
- [ ] Owner: the stemmer splits "Belediye" / "Belediyesi" (about 1% of marks); fixing it changes the published method
- [ ] Owner: should media-technique cards also be withheld on one AI rejection, as behavioural cards are?

## simbench (2026-12-19)
Phase: **Built on `claude/simbench`; awaiting owner merge**
- [x] System design, QA, DevOps, guardrails review (`.10x/specs/2026-12-19-simbench-plan.md` §1–§4)
- [x] `validation/simbench/`, tests in the `lab` job, `validation/reference/simbench.json` from the real data
- Result: test F1 0.826 at the current 0.33; the train-tuned 0.37 gives 0.822, 95% CI of the gap [−0.023, +0.015]. Threshold unchanged.

## turkishlab (2026-12-20)
Phase: **Lab v1 built on `claude/turkishlab`; four outside reviews in `.10x/reviews/2026-12-20-turkishlab/`**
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

# Status

## code-audit-v2 (2026-12-12)
Phase: **Audit complete → modernize review → Karpathy final review → owner approval**
- [x] 10x audit: `.10x/reviews/2026-12-12-code-audit.md` (F1–F9)
- [x] code-modernization review
- [x] Karpathy final review, agreed edit list
- [x] Ponytail ultra whole-codebase review (E7–E9)
- [x] Owner approval, apply, test, push (E1–E9)

# Status

Phase: **Design complete — approved** (2026-11-06)

- [x] Architecture analysis and options (architect)
- [x] Decision council: architect + 2 design critics, 10 points voted
- [x] Owner: URL scheme approved, all-time findings, budget $50–100/month (mid-tier, $5/day cap)
- [ ] Migration step 0: run state out of `out/`, `data` branch, scheduled daily run
