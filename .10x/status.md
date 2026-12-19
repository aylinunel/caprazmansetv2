# Status

## simbench (2026-12-19)
Phase: **Built on `claude/simbench`; awaiting owner merge**
- [x] System design, QA, DevOps, guardrails review (`.10x/specs/2026-12-19-simbench-plan.md` §1–§4)
- [x] `validation/simbench/`, tests in the `lab` job, `validation/reference/simbench.json` from the real data
- Result: test F1 0.826 at the current 0.33; the train-tuned 0.37 gives 0.822, 95% CI of the gap [−0.023, +0.015]. Threshold unchanged.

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
