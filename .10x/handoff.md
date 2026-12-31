# Handoff

## Current handoff — data refresh to 25 December (2026-12-27)
The offline analyses reach 25 December: `data/reference/{narratives-7,biasguard,biasguard-media,lens-82,aix-82}.json` and
`validation/reference/headline-choices.json`. After the merge, a daily run puts them into the build; then CM_Final_v2 can be refreshed
(runbook, section 5). The next catch-up starts at 26 December (week w18); README "To review newer events" has the steps.

## Current handoff — five headers (2026-12-25)
Read `docs/superpowers/specs/2026-12-25-five-headers-design.md` before adding a page or a finding. A finding is an object with `id`, `t` (short name),
`q` (question) and `a` (one-line answer), listed under its tab in `OR_PAGES` (`site/js/v7/oruntu.js`); menu names, page questions and ledes are in
`core.js`. When a finding moves or changes id, add it to `OLD_FIND` / `OLD_ID` in `logic.js`. Older notes that say Örüntüler, Genel bakış or
Kurumlar › Siyaset mean the pages listed in the design. "8.2'de yeni" takes its new page names at the next daily run.

## Current handoff — new logo (2026-12-25)
Read `docs/superpowers/specs/2026-12-25-logo-design.md` before changing the logo. The drawings are SVG text in `site/logo.json` (`b1` header,
`c` footer, `cmp` compare mark); plate and name colours come from CSS. Redraw the thumbnails with `node scripts/make_thumb.cjs` if the
logo or tagline changes.

## Current handoff — senior engineer → next session (2026-12-24, UI audit round 1)
Read `.10x/decisions/senior-engineer/audit-round-1.md` before changing outlet colours, focus after a page change, Olaylar's default period or
number formats. CM_Final_v2 does not have these changes yet.

## Current handoff — senior engineer → next session (2026-12-24, CM_Final_v2)
Final CM is frozen by the owner's decision: do not publish to it. The current site is **CM_Final_v2**, slug
`ea4c98cb-2c97-4b98-962d-61b2808e2503`, https://claude.ai/artifact/Vw594pb6ouqW2efggEtPEJ, version `1798191473-da17` (main at `02a6be3`, PRs 78–88, data of the 25 Dec run plus the 400-row municipality list). Several sessions publish it: run `list_files` again right before publishing, and build from freshly fetched main. The owner made it
public, so every publish needs `shared_live="public"` and `artifact_title="CM_Final_v2"`; it declares `downloads`, as Final CM does. Build it with
`python scripts/final_cm.py <data> <out> --title CM_Final_v2 --public https://claude.ai/artifact/Vw594pb6ouqW2efggEtPEJ`
(`--public` makes shared links point to it). Its data is run 51539801175 (24 Dec) with the committed review and lab files put into `core.bin` (runbook, section 5, step 2);
PR 67's small pipeline changes reach the data at the next daily run.

## Current handoff — senior engineer → next session (2026-12-24, Düz çizgi)
Read `.10x/decisions/senior-engineer/anlati-duz-cizgi.md` before changing `site/js/v7/cizgi.js`. Still to try: a real phone and a
screen reader. Final CM has not been refreshed with this change.

## Current handoff — senior engineer → next session (2026-12-23, staged loading)
Read `.10x/decisions/senior-engineer/staged-loading.md` before adding anything that scans every headline. `final_cm.py` now takes a run's
`data` artifact; the first run after the merge is the first to upload one. On the first publish keep the live-only files
(`core.bin.txt`, `a-`, `l-`, `u-`): republishing the old page over them is the rollback. Remove them at the publish after that.
**Correction (24 Dec 2026):** that cannot be done. One version may hold 256 MiB; the new files are 151 MiB and the old ones 149 MiB. Only batch 1
(four `r` files, unused by the live page) is up, as version `1798130636-c421`; readers still get the old page. To finish: publish the
other packs while they fit, then put the rest, `index.html` and `start.bin.txt` in one call that also lists the 13 old files in `remove`.
Rolling back then means publishing the old files again (run 51293562144's `site` artifact, kept until 30 Dec 2026).
The owner has to agree to removing the old files first.

## Current handoff — senior engineer → next session (2026-12-23, UX fixes 2)
Read `.10x/decisions/senior-engineer/ux-fixes-2.md` before changing cards, chips, search or the comparison panel. What is left is in
`.10x/specs/2026-12-22-ux-remaining-fixes.md`. Still to try on a real phone: swiping, the search keyboard, ⌘K inside claude.ai.

## Current handoff — SDE → owner (2026-12-19, simbench)
`python -m validation.simbench --tupc-dir <dir>` scores `cluster.vectors()` on TuPC-2016 (osf.io/wp83a; no licence, never
commit it). If you change the vectorizer or `cluster_threshold`, `test_simbench` fails until you download TuPC and rerun.
Next candidates from the dataset review: own answer key, PII privacy fixtures.

## Current handoff — lab → owner / coders (2026-12-21, turkishlab ideas)
Everything is on `claude/wording-site` (based on `claude/turkishlab`). Every lab measure is closed in
`validation/reference/turkishlab-gates.json` until two coders hand-check it (`python -m validation.turkishlab.handcheck sample`).
The parliament and Kurdish runs need downloads that are not committed: ParlaMint-TR 4.1 (`--parl-dir`) and the OPUS
Bianet map source; the built map is committed at `validation/turkishlab/data/ku_tr_map.json` (CC BY-SA 4.0).
AA's feed mixes in its other-language services: compare against AA's Turkish headlines only (`foreignHead` in logic.js).

## Current handoff — lab → team (2026-12-20, turkishlab)
Read `.10x/specs/2026-12-20-turkishlab-plan.md` (results, corrections, backlog) and the four reviews beside it. When reading
headline packs, `s` indexes `core["meta"]["packs"]["sources"]`; use `tr_lower`, never `str.lower()`.

## Current handoff — any session (2026-12-17, onboarding)
Start with `CLAUDE.md` (read order, checks, easy-to-miss rules). The graph in `graphify-out/` covers everything up to
PR #25 (3,698 nodes, 198 communities); use `graphify query` before grepping, and run `graphify update .` after code changes.

## Current handoff — security → SDE / owner (2026-12-17, architecture docs)
Read `docs/architecture/SECURITY.md` §4. Owner: S1 (make `caprazmansetfinal` private), S2 (protect `main`).
SDE: S3 and S7 done; S4/S5 when the site next changes. The G6 CDN fallback pins 5.0.51 while `site/vendor/g6.min.js`
is a 5.1.1 build whose bytes differ from npm's 5.1.1: find where the local copy came from before re-pinning.

## Current handoff — SDE → owner / DevOps (2026-12-17, phase 2)
Phase 2 built on `claude/tech-debt-phase2`, stacked on phase 1 (`.10x/decisions/sde/tech-debt-2026-12.md`). Merge phase 1 first.
After billing is fixed, one `gh workflow run scraper-collect-recent.yml` checks the new `recent` artifact hop, the push job
and the job summary. Phase 3 (repo size) stays an owner decision; recommendation: do not do it.

## Earlier handoff — SDE → owner / DevOps (2026-12-17)
Phase 1 built and verified locally (`.10x/decisions/sde/tech-debt-2026-12.md`). Owner: review and merge the PR; fix GitHub billing;
then run `gh workflow run daily-analysis.yml` and `gh workflow run scraper-collect-recent.yml` once and check the `state` artifact,
the `pipeline-state` push and (on a failure) the issue. Next: phase 2 in the plan.

## Earlier handoff — team review → SDE (2026-12-17)
Read `.10x/specs/2026-12-17-tech-debt-plan.md` and `docs/adr/0004-ci-hardening.md`. Implement phase 1 tasks 1–9 in order on
`claude/tech-debt-phase1`, test guard first. Workflow changes: verify locally (actionlint, tests_repo, bare repo).

## Current handoff — 10x audit → modernize review (2026-12-12)
Read `.10x/reviews/2026-12-12-code-audit.md`. Proposed: F1–F5. Deferred: F6–F8. No action: F9.

## Current handoff — architect → staff engineer / EM (2026-11-06)
Read `.10x/decisions/architect/scalable-architecture.md`.
- Modules: `pipeline/`, `publish/` (new), `site/` (reads `/api/v1` via `data.get`).
- Contract: §4.2; schemas in `shared/contract/`.
- Start with migration step 0 (§5), then step 1 (risky: id/URL freeze).
- Owner decisions recorded in §8. Plan page: https://claude.ai/artifact/LJr9GicPyfhJuRuotwN4tq

## History
(none)
