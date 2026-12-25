# Emphasis framing: publish the measured rate and prepare the owner's review — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Say on the site and in the README how many of the 75 published emphasis-framing findings held up on a second AI check, and give the owner a ready list for reviewing all 75 on the editor desk, with a working path from their review to labels.

**Architecture:** The second check's codes go into one committed reference file. The rate is a fixed, dated sentence in the README and on the method page. The review list is a Markdown doc with one desk deep link per finding. `validation.feedback import` learns to read both results files, because today it rejects every media-card review.

**Tech Stack:** Python 3 (stdlib `unittest`), plain JS page sources in `site/js/v7/`, Markdown.

**Spec:** the owner's choice in chat on 2026-12-24 ("do your recommendation": publish the rate now; prepare the desk review of all 75). The second-check data is in the scratchpad, `check75/result.json`, made by `check75/combine.py`, with codes from two AI judges using the held-out rubric (`recall/judge-prompt-final.txt`).

## Global Constraints

- Numbers, verbatim: 75 findings; both judges "real" **54**; both "not real" **13**; judges split **8**; same code on 65 of 75; same real/not-real call on 67 of 75. Range: 54–62 of 75 (72–83%).
- These are AI judges, not people: every text says so.
- Never commit headline text as a dataset. The reference file holds event ids, codes and the judges' one-sentence English reasons, which quote at most five consecutive words; nothing else.
- Never edit `public/`. Work on branch `claude/emphasis-rate-review`; one PR; merge only when the owner says "Merge PR N".
- All checks in `CLAUDE.md` pass before the PR, including `lint-page.cjs` and `smoke.cjs`, because the page changes.
- Corrected facts (they replace what chat said earlier):
  - A rejection on the desk removes the finding at once on the page where it was made (`bg7Live`, `site/js/app.js` ~5711).
  - The gate (`validation/reference/gates.json`) acts only when `news apply --card-status` is run, and the documented rebuild does not pass it.
  - The gate's 95% lower bound (`wilson_lower`, z 1.6449), with all 75 reviewed: 60 kept → 0.714 (passes 0.70); 59 or fewer → "demoted"; precision under 0.50 with 10 or more reviews → "hidden".

## Review Focus

1. **An export mixing behavioural and media reviews:** must import both. Today `known_cards` holds only the 116 behavioural ids, so one media review rejects the whole file. Covered in Task 2.
2. **An export reviewed on another pack or text:** must still be rejected whole, with no partial import. Task 2 keeps the existing test passing and adds one for a media review on the wrong pack.
3. **A desk link for a finding that is not in the queue** (already reviewed, or on another build): the desk must still open, not show a blank page. Task 3 checks one link in Chromium.
4. **The rate sentence on the method page in the frozen 8.2 build:** must not appear, since `public/` is untouched. No test needed: `public/` is not edited.
5. **A finding id present in only one of the two results files:** must resolve to the right file's finding. Task 2's test uses one behavioural and one media key on the same event.

---

### Task 1: Second-check record, and the rate in the README and on the method page

**Files:**
- Create: `validation/reference/emphasis-second-check.json`
- Modify: `README.md` (the "Media techniques" bullet, after the v5 sentence that ends "…so a missing emphasis finding still says little about an outlet.")
- Modify: `site/js/v7/yontem.js` (the "Güncel yayın kuralı (8.2)" paragraph, ~line 199: add one sentence after it)
- Test: `tests_repo/test_emphasis_second_check.py`

**Interfaces:**
- Produces: `validation/reference/emphasis-second-check.json` = `{"date": "2026-12-24", "card": "emphasis-framing", "judges": "two AI judges, rubric recall/judge-prompt-final.txt; not people", "summary": {"findings": 75, "both_real": 54, "both_not": 13, "split": 8, "same_code": 65, "same_call": 67}, "events": {"<event>": {"codes": ["A","D"], "reasons": ["…","…"]}}}`. Task 3 reads it.

- [ ] **Step 1: Write the failing test** `tests_repo/test_emphasis_second_check.py`:
  - `test_covers_exactly_the_published_findings`: the set of `events` keys == the set of events in `data/reference/biasguard-media.json` with a supported `emphasis-framing` finding; `summary.findings == 75`.
  - `test_summary_matches_codes`: counting `codes` gives both "A" = 54, both not "A" = 13, one each = 8, identical codes = 65.
  - `test_reasons_quote_little`: no reason has more than 5 consecutive words that also appear in that event's line in `runs/bgm82/inputs.jsonl` (lowercased, split on whitespace).
- [ ] **Step 2: Run it:** `python -m unittest tests_repo.test_emphasis_second_check -v`. Expected: FAIL, file missing.
- [ ] **Step 3: Write the JSON** from `check75/result.json` and the six `j*-*.json` files with a scratch script (kept in the scratchpad, not committed). Then add the README sentence and the method-page sentence:
  - **README:** "A second check on 24 Dec 2026, by two AI judges that saw only the headlines: both judged 54 of the 75 findings real and 13 not real, and split on 8, so about 72–83% hold up (`validation/reference/emphasis-second-check.json`). The 13 mostly lead with the same fact and add only a detail or a loaded word."
  - **yontem.js:** "<p><b>Vurgu çerçevelemesinin ikinci denetimi (24 Aralık 2026).</b> Yalnızca başlıkları gören iki AI değerlendirici, yayımlanan 75 bulgudan 54’ünü iki taraflı olarak gerçek, 13’ünü gerçek değil saydı; 8’inde ayrıştı. Yani bulguların yaklaşık dörtte üçü tutuyor. Değerlendiriciler insan değildir.</p>"
- [ ] **Step 4: Run it:** `python -m unittest tests_repo.test_emphasis_second_check -v`. Expected: 3 tests OK.
- [ ] **Step 5: Commit:** "Record the second check of the 75 emphasis findings and publish the rate".

### Task 2: `validation.feedback import` accepts media-card reviews

**Files:**
- Modify: `validation/feedback/__main__.py` (`--results` becomes `action="append"`; `known_cards` adds the `load_media_cards()` ids)
- Modify: `validation/feedback/labels.py` (`import_export(export, results, known_cards)`: `results` may be a list of results dicts; all must share one pack)
- Test: `validation/tests/test_feedback_labels.py`

**Interfaces:**
- Consumes: `biasguard.catalog.load_cards`, `load_media_cards`; the existing `Label`.
- Produces: `import_export(export: dict, results: dict | list[dict], known_cards: set[str]) -> list[Label]`. CLI: `python -m validation.feedback import <export> --results data/reference/biasguard.json --results data/reference/biasguard-media.json`.

- [ ] **Step 1: Write the failing tests** in `test_feedback_labels.py`, following that file's fixture style:
  - `test_import_media_and_behavioural_together`: two results dicts on the same pack, each with one finding on event `e1` (`framing-effect` and `emphasis-framing`); an export with both reviews (`rejected`, `verified`) → 2 labels, with cards `{"framing-effect", "emphasis-framing"}`.
  - `test_results_on_different_packs_rejected`: two results dicts with different packs → `ValueError` mentioning "pack".
  - `test_media_review_on_wrong_pack_rejects_all`: one review's `pack` differs → `ValueError`, and nothing is returned.
  - The existing single-dict tests keep passing unchanged.
- [ ] **Step 2: Run:** `python -m unittest validation.tests.test_feedback_labels -v`. Expected: the 3 new tests FAIL.
- [ ] **Step 3: Implement:** normalise `results` to a list, check all packs are equal, and build `findings` across all of them. Keep the per-entry checks and their order. Ask before changing any error text, because other tests match it.
- [ ] **Step 4: Run** the labels and stats tests, plus a CLI check: run `python -m validation.feedback import` on a two-review export fixture against both reference files, with `--labels` pointing at a scratch path. Expected: OK, and "2 new labels".
- [ ] **Step 5: Commit:** "feedback import: accept media-card reviews from a second results file".

### Task 3: The owner's review list

**Files:**
- Create: `docs/validation/emphasis-review-2026-12.md`
- Modify: `README.md` (one link to it, in the same paragraph as Task 1's sentence)

**Interfaces:**
- Consumes: `validation/reference/emphasis-second-check.json` (Task 1); the import command (Task 2).

- [ ] **Step 1: Generate the doc** with a scratch script. Its sections:
  - **How to review:** open each link on CM_Final_v2; approve, reject or correct; when done, use the desk's download button and hand the file over.
  - **What happens:** a rejection removes the finding from that page at once. Import (Task 2's command) turns the file into labels, and `status` computes the card's precision.
  - **The gate, correctly:** it acts only through `news apply --card-status`. Review all 75; keeping 60 or more passes, 59 or fewer demotes, and a precision under 0.50 hides the card.
  - **A table of 75 rows:** first the 13 both-not, then the 8 split, then the 54. Columns: event, the desk link `#/yonetim?t=bilissel&g=medya&k=<event>__emphasis-framing`, both judges' codes, and judge 1's reason (or both when split). No headline text beyond the reasons.
- [ ] **Step 2: Check** that the doc has 75 rows and its counts match the reference file, with a one-off assert in the scratch script. Then open one link from each group on the assembled page in Chromium. Expected: the desk opens that finding (heading shows "Vurgu çerçevelemesi"), with no page errors.
- [ ] **Step 3: Commit:** "Add the owner's review list for the 75 emphasis findings".

### Task 4: Checks and PR

- [ ] **Step 1:** Run every check in `CLAUDE.md`, including `lint-page.cjs` and `smoke.cjs` on a page assembled from the repromote build. Expected: all OK.
- [ ] **Step 2:** Add a line to `.10x/status.md` under emphasis-framing-v5: the second check is done, the rate is published, and the review list is ready.
- [ ] **Step 3:** Push and open the PR, including the corrected gate facts. Merge only on "Merge PR N".
