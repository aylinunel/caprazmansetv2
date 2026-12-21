# Çapraz Manşet: journalism and newsroom ideas for the project's data

## Summary (5 lines)
1. Our first test says most raw left–right wording gaps are topic, not editorial choice: "iddia" (claimed) falls from 183 vs 127 per 10k to 144 vs 132 once compared inside the same event; death-verb gaps show no consistent direction across events.
2. The "yaşamını yitirdi" figure in the brief (22.4 right vs 4.5 left per 10k) does not reproduce: on the full corpus we count 20.7 left vs 8.2 right per 10k. Check the source of that number before it goes into any funding material.
3. Two brief figures disagree with our counts: left-scored outlets are 14.8% of headlines (not 4%), and 27% of headlines are unscored (not 43%; 43% may be a source-count share, unverified).
4. Best ideas, in order: (1) an event-matched "claim test" as a publication gate for every wording claim; (2) silence and omission per event, which the AI review cannot see; (3) attribution and sourcing practice as a newsroom checklist; (4) an ownership-level comparison; (5) a language gate before any Kurmanji or mixed-language headline is scored.
5. Engineering caveat: I am a journalism group, not engineers; the numbers come from short read-only Python runs on public/data and are not reviewed by the pipeline team.

## What we ran (all read-only; no repo changes, no scraping)
- Loaded public/data/core.bin and the a-2026-*.bin article files with the repo's own `_load`. Lowercased with `tr_lower` from pipeline/capraz_pipeline/store.py.
- Lean blocs: left below 45, right above 55, as set in pipeline/capraz_pipeline/config.py (bloc_left_below / bloc_right_above). Event-matched sample: events with at least 3 left and at least 3 right headlines, giving 1,483 events (6,472 left and 11,711 right headlines).
- Scripts were run from a session scratch folder and are not kept; `validation/turkishlab` reproduces the main measures.
- graphify query was run first, as the brief requires. It located the event code (events.py: build_events, blind_spot, bloc) and confirmed that the thresholds live in config.py.

## Measured results (per 10,000 headlines)

Full corpus, by lean bloc (raw, not matched):
| Term | left | mid | right | unscored |
|---|---|---|---|---|
| yaşamını yitirdi | 20.7 | 10.5 | 8.2 | 21.8 |
| hayatını kaybetti | 113.5 | 95.0 | 99.1 | 73.1 |
| iddia (claimed) | 183.2 | 135.5 | 126.6 | 125.8 |
| açıkladı (announced) | 566.7 | 373.6 | 454.5 | 275.6 |

Event-matched (inside the same event, pooled over 1,483 events):
| Term | left | right | events where left > right / right > left | median per-event gap |
|---|---|---|---|---|
| hayatını kaybetti | 268.9 | 247.6 | 45 / 34 | 0.0 pts |
| öldü | 94.3 | 79.4 | 44 / 35 | 0.0 pts |
| şehit | 35.5 | 51.2 | 1 / 2 (small n) | n/a |
| yaşamını yitirdi | 24.7 | 19.6 | n/a | n/a |
| iddia | 143.7 | 132.4 | 41 / 49 | 0.0 pts |
| açıkladı | 672.1 | 625.1 | 171 / 176 | 0.0 pts |

Reading: the full-corpus gaps for "iddia" and "açıkladı" are large, but most of each gap is topic. Inside events, the direction is close to a coin toss. The one place a right-side gap survives is "şehit" (martyr), which is at 51 vs 36 per 10k inside events. Only "şehit" shows a pooled right-side gap that survives matching, and per-event sign counts are mostly ties (most events have no such word). "öldü" leans left pooled but its per-event sign split is nearly even. Both need a proper model before any publication.

Other checks:
- "hayatını kaybetti" total across the corpus comes to about 3,629 hits in our regex count, close to the brief's 3,623. The brief's raw counts look reproducible.
- Lean coverage: 282,995 of 388,760 headlines (72.8%) come from outlets with a lean score under our thresholds, leaving 27.2% unscored. Left-bloc outlets are seven (Aydınlık, BirGün, Cumhuriyet, Diken, Halk TV, Sözcü, T24) and supply 14.8% of headlines. The brief's "4%" and "43%" need reconciling; we cannot tell which denominator the brief used.
- Per the brief's list of uncertain items, we have not verified outlet ownership, dataset licences or sizes in the local catalogue; we took the brief's licence statements as given.

## Ideas (best first)

### 1. An event-matched "claim test" as a publication gate
- **Question:** Does an outlet's wording differ from its rivals when they cover the same event, or does only the topic differ?
- **Data:** Own: core.bin E (event article ids) and the a-*.bin headlines. Public: none needed for the first version.
- **Method:** For each wording term, a within-event paired comparison (per-event gap, sign test, then a mixed model with event fixed effects and outlet random effects). Publish only terms that survive this. Our first pass is above.
- **Number / first test:** "iddia" 183 → 144 vs 127 → 132 once matched. Most of the raw gap is topic. Next test: a power check for "şehit" (small n).
- **Risk:** Events with few outlets on one side give noisy gaps. The lean bins are coarse: 7 left outlets are too few to generalise.
- **Why it matters:** Newsroom readers and editors trust a claim only when the comparison is like-for-like. A raw gap in a funding deck invites an easy rebuttal. This is the standard a media-scholar reviewer will apply first.

### 2. Omission and silence per event (what did not get covered)
- **Question:** Which outlets skip stories their rivals carry, and does that skipping follow lean or ownership? Omission is what a headline-wording review cannot see.
- **Data:** Own: E and FD (per-source coverage windows) plus the existing `blind_spot` function in events.py. Public: none needed.
- **Method:** For each event, compare the outlets that carry it against the outlets active in the same window. Aggregate by bloc and by outlet, with a binomial test (the code already has `binom_cdf`).
- **Number / first test:** Not measured by us. First test: count the events with at least 5 outlets where all left outlets are silent, then the reverse.
- **Risk:** Sitemaps show only what outlets publish, not what they chose to ignore. A silent outlet may have a paywall, a sitemap gap or a scheduling change. Scraping coverage gaps must not turn into a reader-facing "they hid it" claim without a manual check.
- **Why it matters:** Editors' most-cited media-criticism question is "what did they leave out?". A data-backed omission map is a stronger story than wording and is harder to dismiss.

### 3. Attribution and sourcing as a newsroom checklist
- **Question:** When a headline asserts a claim, does it attribute it ("iddia edildi", "ifade etti", "öne sürüldü") or present it as fact? Is that practice different across outlets on the same story?
- **Data:** Own: headline text. Public: UD Turkish-BOUN (CC BY-SA 4.0, per brief) for lemmas and the Voice and Evident annotations, which the rule lexicon cannot handle alone.
- **Method:** Count attribution markers per event per outlet. Compare within events (as in idea 1). Then have two trained coders check a sample of 200 headlines for whether each claim is attributed.
- **Number / first test:** Raw "iddia" gap: 183 vs 127 per 10k, matched 144 vs 132. A sample coder check is the next step, not yet run.
- **Risk:** Attribution markers are a style choice that differs by desk and by legal advice, not only by politics. "öne sürüldü" is rare (under 6 per 10k everywhere), so the sample is thin.
- **Why it matters:** A checklist version (did the outlet attribute the claim? did it name the source?) is something a reporter or desk editor can use directly. It turns a contested political score into a practice question that a newsroom can act on.

### 4. Ownership-level comparison, with outlets as the unit
- **Question:** Do outlets under one owner group share wording across different registry-lean outlets? That would mean the left–right axis hides the owner axis.
- **Data:** Own: the S list (per-outlet `own` and `grp` fields, registry note, 37 outlets, 29 with a lean score). Public: none needed for the first test.
- **Method:** Within events, compare owner groups against each other and against lean bins. Report outlets as the unit; never characterise readers or individuals.
- **Number / first test:** Not measured by us. The registry's own text describes owner groups, which we did not check in full, so this is unverified.
- **Risk:** Ownership data is from a registry and may be out of date; it is a claim about outlets, which needs a source per entry. Naming owner groups in public is a legal risk: state only what the registry says.
- **Why it matters:** Ownership is the story Turkish media reporters already tell. Showing where lean and ownership disagree is the most newsworthy output, if the data holds.

### 5. A language gate before any wording is scored
- **Question:** Are we scoring text in the wrong language? A Haber publishes Kurmanji headlines, which the pipeline treats as Turkish.
- **Data:** Own: the headlines. Public: Bianet ku–tr parallel corpus (CC BY-SA 4.0, per brief) as a reference for Kurmanji.
- **Method:** A simple language-identification step (character and function-word profile) before scoring. Report the share of misclassified headlines by outlet, then exclude them from the lexicon counts.
- **Number / first test:** The brief reports about 1,074 Kurmanji headlines from A Haber. Not re-counted by us (unverified).
- **Risk:** Short headlines are hard to classify. Excluding Kurmanji from the analysis makes one outlet invisible, which is itself a decision that must be disclosed.
- **Why it matters:** A wrong-language score is a factual error, and a fact-checking desk would treat it as a correction. A language gate costs little and protects every other finding.

## Discrepancies to resolve before any external use
- "yaşamını yitirdi" 22.4 right vs 4.5 left per 10k: not reproduced. Our full-corpus count is 20.7 left vs 8.2 right. The bloc thresholds may differ from the source of that figure (ours: 45 / 55). Ask the owner which thresholds and denominator produced it.
- "left-leaning outlets supply only 4%": we get 14.8% by headline (7 outlets under 45).
- "43% from sources with no lean score": we get 27.2% of headlines unscored; 24 of 51 sources in our count are unscored (47%). Clarify the denominator.

## Limits
- Journalism group view: we are strong on newsroom practice, ethics and what readers use. We are weak on engineering; the regex counts are simple and not reviewed.
- The sample for matched tests is events with at least 3 outlets per side. Events with fewer are excluded; the result may differ for them.
- No live scraping, no personal data, and no national IDs were used or printed. Outlets, not people, are the unit of analysis.
- Any factual claim not checked above (ownership details, dataset sizes, licences other than those in the brief, Kurmanji counts) is unverified.

Journalism MA group
