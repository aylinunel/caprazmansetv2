# Çapraz Manşet: how to turn the data into products and evidence

Prepared by: Big 4 data science group. Date: 2026-12-20. Scope: read-only look at `/home/user/caprazmansetv2` and the dataset catalog; no live scraping, no repository changes.

## 1. What we measured, and what it does to the pitch

All numbers below come from `public/data` (core.bin plus a-2026-*.bin), using the pipeline's `tr_lower`. Crude lexical tests only; treat them as first evidence, not findings.

| Test | Result | What it means |
|---|---|---|
| Does left–right distance predict how different the wording is inside one event? Jaccard of 5-letter prefixes (a cheap stand-in for lemmas), 1,086 events with ≥2 left and ≥2 right outlets | Within-bloc minus cross-bloc similarity = **0.003** (sd 0.092; within-bloc is higher in only 44.4% of events) | Overall wording overlap does not separate left from right. Any claim of "left and right word the same story differently" has to rest on specific, pre-named contrasts, not general divergence. |
| Same, by lean distance (|Δlean| in 15-point bins, all scored pairs) | 0.420 / 0.422 / 0.404 / 0.409, no gradient | Same conclusion. |
| Same owner group vs different owner, same event (2,988 events) | 0.401 vs 0.410 (different-owner pairs are slightly *more* similar) | Ownership does not show up in overall overlap either. |
| House style by outlet (29 outlets with >3,000 headlines) | "!" per 10,000 headlines runs from **4 (AA)** to **5,451 (Yeni Akit)**; ≥2 ALL-CAPS words from 81 (Evrensel) to 2,116 (AA) among the outlets listed | House style differs hugely between outlets. It will swamp any ideology signal unless normalised. Across the 19 scored outlets, "!" rate correlates **+0.61** with lean (n = 19, fragile; the earlier −0.59 came from mislabelled outlets). |
| Death idioms inside events (events using both "yaşamını yitirdi" and "hayatını kaybetti") | 115 events. Among scored outlets in those events, share of the two idioms that is "yaşamını yitirdi": right 28 of 206 (**14%**), centre 49 of 279 (18%), left 23 of 105 (**22%**) | **The direction in the brief's raw rates (more on the right) does not survive inside events**; here it points the other way, on small numbers. The raw gap looks like topic and outlet mix, which is exactly why the event-fixed test matters. |
| Events with at least one of six death idioms | 808 of 9,230 events (8.8%); 378 of them use two or more different idioms | Death reporting is common enough for a product, and the idiom choice varies inside the same event. |
| Wire echo: highest headline overlap with Agence Anadolu's (AA) headline in the same event (1,407 events contain AA) | TRT Haber 0.71 (785 events), Milliyet 0.58 (172), Hürriyet 0.56 (314); lowest Takvim 0.38 (303), Milli Gazete 0.38 (235), Onedio 0.37 (79) | Outlets differ measurably in how closely they copy the wire. |
| Timestamps | Only 0.8% of headlines are at T00:00, but Yeni Şafak has 1,385 headlines at 04:00, Sözcü 660 at 05:30, A Haber 398 at 00:00 | Some outlets' times are batch or lastmod artefacts. Any "who publishes first" claim is unreliable until checked. |
| Kurmanji | A strict marker test finds 236 **AA** headlines (Anadolu Ajansı; Bianet 6), not A Haber; the brief's A Haber ~1,074 figure should be rechecked, and my test undercounts | Language contamination is real, but needs a proper language-ID step. |

*Correction (coordinator note): outlet names in a-*.bin come from `meta.packs.sources`, not `FD`. An earlier draft used `FD` and every per-outlet number was wrong; all per-outlet and per-bloc numbers here are rerun with the correct list.*

**Consequence for the pitch.** The strongest unique asset is not "we can see bias". It is a clean event-by-outlet panel (same story, many newsrooms) that lets anyone test specific wording hypotheses with the event held fixed. Our first test says the broad hypothesis is weak, and the one raw-rate example (death idioms) reverses inside events. A funding story built on a pre-registered, honest finding ("here are the contrasts that hold, here are those that do not") is more defensible than a headline claim that a reviewer can knock down in an afternoon.

## 2. Portfolio, best first

Effort: S ≤ 2 person-weeks, M ≈ 1–2 months, L ≈ 3+ months. Risk is delivery or legal risk.

### 1. Pre-registered contrast panel (the core data product)
- **Question.** Which specific wording choices differ between outlet groups inside the same event, after removing topic and house style?
- **Data.** Own: 9,230 events, 388,760 headlines, registry lean for 37 outlets. Public: UD Turkish-BOUN (CC BY-SA 4.0) to lemmatise and to define passive (`Voice=Pass`) and non-firsthand (`Evident=Nfh`) forms; TuPC-2016 paraphrase pairs (no licence, so evaluation only) to check that "same event" clusters hold.
- **Method.** Write 10–15 contrasts down before looking: death idioms (yaşamını yitirdi / hayatını kaybetti / öldü / öldürüldü / katledildi / şehit), agentless passive vs named actor, "iddia edildi / öne sürüldü". For each, a conditional logistic model with an event fixed effect and outlet-group terms; bootstrap by event; Benjamini–Hochberg across the contrasts. Normalise punctuation and case first, because house style (above) would otherwise leak in.
- **First test.** The 115-event death-idiom case above is the pilot: "yaşamını yitirdi" share is right 14%, centre 18%, left 22%, so the raw right-heavy gap reverses inside events. Milestone: freeze the list in a dated file, run the model, publish effect sizes with intervals and the contrasts that failed. Success is "at least 3 contrasts survive correction, or an honest statement that none do".
- **Risk.** Small left sample (4% of headlines; 105 left uses in the death pilot). Lean is one axis; see idea 4. Medium.
- **Who pays or benefits.** Academics (citable method), newsrooms (self-audit), funders (credibility). Effort M.

### 2. Sensitive-event feed for advertiser brand safety
- **Question.** Which stories, in which outlets, and with which wording, are unsuitable to sit next to an advertisement, and how does that differ by outlet?
- **Data.** Own: events plus the 657 human-coded narrative rows and 22,213 labelled headlines for training; 808 death-idiom events as the seed. Public: OffensEval-TR (CC BY 2.0) and TurkishHateMap (CC BY-SA) for the hostility tier; SentiTurca exists in the catalog but is derived from the same sources and is unverified for this use.
- **Method.** A Turkish suitability taxonomy (death and accident, violence, terror and military, child abuse, disaster, suicide, hate toward named groups, tragedy with "şehit" framing, work-related deaths). Score event-level first, then outlet × event adjacency. Add the outlet "sensationalism" fingerprint from the style rates above, which brand-safety teams already care about.
- **First test.** Label 300 headlines against the taxonomy with two annotators; milestone is precision ≥ 0.9 on the "high risk" tier and Cohen's kappa ≥ 0.7. Report the number of headlines the tier flags per 10,000.
- **Risk.** Ad-tech buyers want real-time and scale; ours refreshes every 6 hours from 72 outlets. Legal exposure if an outlet reads a "risk" score as a ranking against it, so show rates with counts, never a single grade. Medium.
- **Who pays.** Advertisers' brand-safety teams, agencies, ad-tech vendors. This is the clearest paying customer in the portfolio. Effort M.

### 3. Wire-dependence and originality index
- **Question.** How much of each outlet's output repeats the wire (AA) or other outlets, and where does an outlet add its own wording?
- **Data.** Own: events with AA present (1,407); each outlet's max overlap with AA. Public: TuPC-2016 pairs to set and validate the near-duplicate threshold (licence unknown, so use for evaluation and do not redistribute).
- **Method.** Replace prefix-Jaccard with sentence embeddings, set the threshold from TuPC, then report per-outlet copy rates with event-bootstrap intervals, and separate "copies AA" from "AA copies others" using timestamps only where timestamp quality has passed a check.
- **First test.** Prefix-Jaccard already gives TRT Haber 0.71 vs Takvim 0.38. Milestone: reproduce that ranking with embeddings and show it holds on a hand-checked sample of 100 events.
- **Risk.** Timestamp artefacts (Yeni Şafak 04:00) rule out "first mover" claims for now; checking them needs article-page times, which this audit could not fetch (no live scraping). Also, a high copy rate may mean "trusts the wire", not "dependent". Low–medium.
- **Who benefits.** Media-pluralism NGOs and regulators (concentration of sources), investors in media, newsrooms benchmarking themselves. Effort S–M.

### 4. A government–opposition axis built from parliament language
- **Question.** Do outlets align with the governing coalition or the opposition in wording, independent of the left–right score? The "iş cinayeti" pattern (Milli Gazete 47, Yeniçağ 15, both registry-right) suggests the two axes differ.
- **Data.** Own: events and outlet wording. Public: TBMM transcripts 1937–2024 and ParlaMint-TR (the latter is unverified for size and licence). The TBMM licence is **CC BY-NC 4.0**.
- **Method.** Learn distinguishing phrases for government vs opposition speakers in each parliamentary term, then measure how often each outlet's event headlines use phrases of each side, with the event fixed. Treat speakers only as party roles; the unit stays the outlet.
- **First test.** Overlap check: of the 500 most distinctive within-event words, how many occur in the parliament text at all? A low overlap (headline register is far from speech register) kills the idea cheaply. Milestone: that count plus a 20-contrast pilot.
- **Risk.** The non-commercial licence blocks a paid product built on this data; plan it as research or get permission. Domain shift from speeches to headlines is the main scientific risk. Medium–high.
- **Who benefits.** Academics and press-freedom organisations; it also answers the obvious reviewer question about the single lean axis. Effort L.

### 5. Event benchmark release (citation and funding asset)
- **Question.** Can the field test Turkish event clustering and framing detection on real multi-outlet data?
- **Data.** Own: 9,230 accepted events (≥5 outlets each) as positives, and the 53,528 rejected clusters (`clustersRejected` in core.bin meta) as hard negatives. Public: TuPC-2016 as a baseline and BOUN for tags.
- **Method.** Release ids, outlet, date and event membership with a datasheet and a fixed split; hold the headline text back or release only what the outlets' terms allow (unverified; check before release). Add the human labels (657 narrative rows) as a small gold subset.
- **First test.** Build the release table and compute inter-annotator agreement on a new 100-event gold sample. Milestone: a versioned archive with a DOI and a baseline score for two clustering methods.
- **Risk.** Copyright and terms of the 72 outlets; personal data inside headlines (mask with `privacy.py`, report counts only). Low–medium.
- **Who benefits.** Academics, the owner's funding round (a dataset is a citable asset), and a source of free external review. Effort S–M.

### 6. Pairwise labelling instead of absolute labels (fix the weakest model)
- **Question.** How do we get a usable measure of blame and loaded wording when the current one has F1 0.15 on implied blame (46 labels) and the AI review cited 0 of 3,729 headlines for loaded language, word choice or labeling?
- **Data.** Own: within-event headline pairs with the largest wording difference; the existing 657 coded rows as a calibration set.
- **Method.** Show an annotator two headlines about the same event and ask "which one assigns more responsibility to a named actor?" Fit a Bradley–Terry model to rank headlines. Pairs are cheaper and more reliable than absolute scales. Pick pairs by active learning (most uncertain first).
- **First test.** 300 pairs × 3 annotators. Milestone: Krippendorff's alpha ≥ 0.6, and a classifier trained on the ranking beats the current F1 of 0.15 on a held-out set of at least 100 headlines.
- **Risk.** Annotator pool (Turkish, trained, paid) and fatigue; keep each annotator under 150 pairs a day. Low.
- **Who benefits.** The owner (the current weakest component), reviewers of the funding round, and any later brand-safety or NGO product that needs a trusted score. Effort M.

### 7. Language and register hygiene (small, but needed first)
- **Question.** How much of the data is not standard Turkish, and does the same outlet cover the same event differently in two languages?
- **Data.** Own: A Haber Kurmanji (~1,074 per the brief). Public: Bianet ku–tr (CC BY-SA 4.0) as parallel text for a language-ID check and, later, for comparing the two versions.
- **Method.** Language-ID per headline; exclude non-Turkish items from every lexicon rate; then compare event coverage in the two languages.
- **First test.** Count the contaminated headlines per outlet with a proper detector (my regex found 236 for AA, so it is a lower bound, and the A Haber attribution needs checking). Milestone: clean counts and a corrected version of the death-wording rates.
- **Risk.** Sensitive topic; stay at outlet level, never infer anyone's ethnicity. Low. Effort S.
- **Who benefits.** Everyone downstream; also a unique angle for press-freedom and minority-language researchers.

## 3. What we would not do

- Do not sell a single "bias grade" per outlet. Our test shows overall wording overlap does not follow lean or owner; a grade would be built on style and sample artefacts.
- Do not claim "who publishes first" until timestamps are checked.
- Do not use TBMM data in a paid product without permission (CC BY-NC).
- Do not treat the unverified catalog entries (440 listed, we looked at a handful) as usable until licence and size are checked.

## 4. Suggested order

1. Idea 7 and the style-normalisation step (2 weeks): everything else depends on clean text.
2. Idea 1 pre-registration and idea 5 benchmark skeleton (1 month): cheap, they give the funding round something citable.
3. Idea 6 labelling (1–2 months, in parallel): fixes the weakest component.
4. Idea 2 pilot with two or three advertisers (2 months): the first revenue test.
5. Idea 3 next; idea 4 last because of licence and domain-shift risk.

## 5. Unchecked

Not verified: the exact size and licence of ParlaMint-TR and SentiTurca; the meaning of the `bik` and `circ` fields in the outlet table (I did not use them); whether sitemap times are publication times; legal terms for releasing headline text; any funding-programme eligibility. Method limits: 5-letter prefixes are a crude lemma stand-in, bloc thresholds were <40 left and >60 right, and one outlet-per-event minimum earliest headline was used.

Big 4 data science group
