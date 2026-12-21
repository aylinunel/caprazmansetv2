# Çapraz Manşet: six new measures of Turkish media behaviour

**Role:** independent visionary researcher (Opus council). **Date:** 2026-12-20.
**Bottom line:** the most valuable thing in the corpus is the Anadolu Ajansı (AA) headline inside each event. AA is the state news agency, and most outlets rewrite its headlines. So every outlet's own wording can be measured as an edit against the same text, inside the same story, at the same time. No other Turkish dataset can do this. Five of the six ideas below build on that alignment. The sixth turns the corpus into a product.

All numbers below come from my own read-only runs on `public/data` (the scripts were in a session scratch folder and are not kept). Blocs follow the registry lean score: L < 40, C 40–60, R > 60. Anything I did not check is marked *unverified*.

> **Method caveat I found while testing:** `a-*.bin` field `s` indexes `core['meta']['packs']['sources']`, **not** `core['FD']`. My first run used FD and gave every outlet the wrong name. Anyone running the brief's loader one-liner can make the same mistake, so correct the brief.

---

## 1. Wire-delta: what each newsroom adds to and removes from the state wire *(best idea)*

- **Question.** Starting from the AA headline for the same event, which words does each outlet add and which does it remove? Earlier ideas compare outlets with each other. This idea gives every outlet one shared reference point. It does not assume AA is neutral, only that AA is the same for everyone.
- **Data.** Own data: the events that carry an AA headline. They give 8,189 outlet–event pairs with a lean score (R 3,898, C 3,355, L 936). Public: UD Turkish-BOUN for lemmas (CC BY-SA 4.0), and TuPC-2016 paraphrase pairs (no licence, so internal use only) to tell pure rewording apart from a change in meaning.
- **Method.** Take the token-set difference between each outlet headline and the AA headline, lemmatised. Run Fightin' Words (log-odds with an informative prior) on the *added* words and the *removed* words separately, per outlet. That gives each outlet an "edit vector" over time. Then train a paraphrase classifier on TuPC. Score each (AA, outlet) pair: if the pair is a paraphrase but the delta words are evaluative, the edit is framing rather than new information.
- **Measured.**
  - **Title.** R outlets add the bare title "başkan" (as in "Başkan Erdoğan") **18 times per 1,000** AA-event headlines. L outlets add it 4 times per 1,000. AA's own "cumhurbaşkanı" is removed 31 times per 1,000 by R and 18 times per 1,000 by L. In other words, the right does not drop the title: it swaps it for a closer form of address. This sharpens idea 8 (deference) with a reference point.
  - **Detention.** L outlets add "gözaltı" (detention) **27 times per 1,000**. C and R outlets add it 11 times per 1,000.
  - **Distance from AA.** Mean Jaccard similarity to the AA headline runs from TRT Haber 0.64 (close to AA) down to Takvim 0.31, Türkiye 0.33, Milli Gazete, A Haber and Akit 0.35, and Cumhuriyet 0.36. The farthest rewriters sit at *both* ends of the lean scale. One lean axis therefore misses a second axis: "amplifier" versus "copier".
- **Risk.** AA is a state agency, so the delta is a position relative to the state voice, not a bias score. Label it that way on the site. I used only the first AA headline in each event, and AA can publish several. Token Jaccard is crude: the paraphrase step is what makes the measure valid.
- **Why it matters.** It is a measure nobody else can compute, it is easy to explain ("what did they change in the agency's sentence?"), and it gives the AI review a concrete test: BiasGuard cited 0 of 3,729 headlines for loaded language, yet the delta words show where loaded wording enters.

## 2. Who sets the clock and who stays silent: timing and an omission index

- **Question.** Which outlets publish first, and which outlets are missing from stories they would normally be expected to cover?
- **Data.** Own data only. 385,692 of the 388,760 headlines carry a minute-level time. Later step: TBMM or ParlaMint-TR time stamps as the upstream source (see the risk below).
- **Method.**
  - **Timing.** For each event, compute each outlet's lag after the first headline.
  - **Silence.** Compare each outlet's observed absence with a binomial expectation built from its daily volume and topic mix. The pipeline already has `binom_cdf` in `pipeline/capraz_pipeline/events.py`. Report outlets that stay away from a topic more often than their volume predicts.
- **Measured.**
  - **First to publish.** AA publishes first in **50%** of its 1,407 events, with a median lag of 0 hours. The Sondakika aggregator is first in 58%. The slowest outlets have median lags of 8.7 to 14.8 hours (Milliyet, Haber7, Posta, CNN Türk).
  - **Silence.** I looked at events carried by at least 8 outlets. Left outlets supply only 4% of headlines, so they are absent from 30% of *toplum* (society) events and 38% of *siyaset* (politics) events, as expected. **Belediye (municipal) is the only topic where right-bloc absence (6%) is higher than left-bloc absence (5%)** (n = 84). That pattern fits strategic silence about municipalities, which the opposition mostly runs. The sample is small: treat it as a hypothesis to test, not a finding.
- **Risk.** Timestamp quality varies by outlet:
  - Yeni Asya: 55% of its times fall on :00, and 806 headlines are stamped 00:00.
  - Yeni Şafak: 1,385 headlines are stamped 04:00.
  - Sözcü: 660 headlines are stamped 05:30.

  Leave out outlets whose stamps are too coarse before any lag analysis. For the TBMM link: the transcript sets the brief lists end in 2024, so 2026 sessions would have to be collected separately. That is not a news site, but the owner should still decide on it.
- **Why it matters.** Omission is the bias that is hardest to see and the one readers most often suspect. A silence index adjusted for outlet volume turns that suspicion into a number.

## 3. Same owner, same headline? A coordination test that came back negative

- **Question.** Do outlets owned by the same holding company (Demirören: Hürriyet, Milliyet, CNN Türk; Turkuvaz: Sabah, A Haber, Takvim) use coordinated wording?
- **Data.** Own data plus the registry's `own.grp` field. Groups labelled "Bağımsız*" (independent) are excluded.
- **Method.** Count near-duplicate headlines (character-trigram Jaccard ≥ 0.7) between outlet pairs in the same event, and compare same-owner pairs with different-owner pairs.
- **Measured.** Same-owner pairs are near-duplicates **5.1%** of the time (244 of 4,783 pairs). Different-owner pairs are near-duplicates **7.6%** of the time (6,948 of 92,002). **So there is no sign of coordination at the wording level.** Different-owner pairs share headlines more often, probably because they all copy the wire. Any coordination would show up in *which stories run* and *when*, not in shared phrasing.
- **Next test.** Check whether same-owner outlets are absent from the same events (joint silence) more often than chance predicts, using the null model from idea 2.
- **Risk.** Only two groups have more than one outlet. Larger events produce more pairs, so weight by event before publishing.
- **Why it matters.** Publishing a negative result, with its method, is what makes the positive results believable to funders and critics.

## 4. Wording cascades: which outlets' wording others pick up

- **Question.** When an outlet's own wording (not the wire's) shows up later in other outlets, who started it? This is inter-media agenda-setting measured at the level of wording.
- **Data.** Own data. Later: ParlaMint-TR (CC BY 4.0) and the TBMM transcripts (CC BY-NC 4.0) to trace the flow from parliament to the press. This changes idea 7 from "echo" to "direction".
- **Method.** Within an event, an edge A → B means B's later headline is a near-duplicate of A's earlier one. Leave out edges where both headlines are near-duplicates of AA. Then fit a Hawkes or Granger model over the day-level phrase series, and test it on held-out weeks.
- **Measured.** Before taking out the wire, Habertürk starts the most later-copied headlines (2,207), followed by Sondakika (1,872) and AA (1,802). The most frequent followers are Karar (1,479), Habertürk (1,390) and Haberler (1,342). Habertürk appears at both ends: it is a hub that copies and is copied.
- **Risk.** Aggregators (Sondakika, Haberler) only relay others' headlines and add no wording of their own. Mark them as relays. Errors in the timestamps (idea 2) can reverse the direction of an edge.
- **Why it matters.** It shows *who shapes Turkish wording*, which is more than who leans which way. That is a headline result journalists would report.

## 5. Ownership change as a natural experiment, 2014–2026

- **Question.** Did an outlet's wire-delta change after the outlet changed owners? The registry records two such sales: Hürriyet and Milliyet were sold to Demirören in 2018, and Habertürk "changed hands after 2022".
- **Data.** Own data for 2026. Historical data from the public catalog, none of it checked:
  - Fine-News: listed as 23,184,136 Turkish Common Crawl news documents, 1.03 TB *(unverified)*.
  - The Sözcü 2014 story-chain collection: 1,656 articles *(unverified)*.
  - Havadis: 4 outlets, CC BY-SA 4.0.
- **Method.** Rebuild AA-anchored events for each year from the historical text, then run a difference-in-differences: outlets whose owner changed against outlets whose owner did not, before and after the sale. Use the Sözcü story-chain annotations to check that the event clustering works on older text.
- **First test.** Count Hürriyet, Milliyet and Habertürk URLs per year in Fine-News, together with AA. If any year has fewer than about 2,000 URLs per outlet, the idea fails cheaply.
- **Risk.** Headlines from Common Crawl are incomplete and biased in what was crawled. Redesigns change the style of headlines whoever owns the outlet. Licences are unverified.
- **Why it matters.** It is the only idea here with a *causal* design. "Ownership X changed wording Y by Z" is a finding that a peer-reviewed paper and a funder pitch can share.

## 6. Five-year product: a benchmark of opposed headline pairs for Turkish framing *(the moat)*

- **Question.** Can AI models detect framing in Turkish? Today the project's own reviewer cannot: 0 citations for loaded language, and an F1 of 0.15 on implied blame.
- **Data.**
  - Own data: the 3,127 events covered by both left and right outlets give pairs of opposed headlines about the same facts. The 657 hand-coded narrative rows serve as a seed.
  - IronyTR (600 texts, *licence unverified*) as a probe for scare quotes, linked to the 7,269 headlines that carry unattributed quotes.
  - Neural News Benchmark (*unverified*) to track the share of headlines written by machines over the years.
- **Method.**
  - Build a contrastive task: "which of these two headlines assigns agency, and which one softens it?" Draw items from wire-delta pairs (idea 1).
  - Split train and test by **event and time**, never by headline. Headlines from the same event leak information between splits.
  - Baselines: the lexicon and the current BiasGuard.
  - Release quarterly versions and check them for drift.
- **First test.** Have two annotators label 200 opposed pairs for agency direction (agentive or softened), then report Cohen's κ. If κ is below 0.6, revise the guidelines before scaling up. Using the same pairs, measure BiasGuard's pairwise accuracy against 50% chance.
- **Risk.** Headlines are copyrighted, so release IDs, URLs and derived labels rather than full text. Named crime victims appear in headlines: never publish aggregates about individuals (see the data classification below).
- **Why it matters.** It turns a website into infrastructure. AI labs, fact-checkers and academic groups need Turkish framing evaluation data, and the alignment across outlets is the part competitors cannot rebuild after the fact.

---

## Priority (strategist-impact-estimation, RICE)
| Idea | Reach (readers / researchers per quarter, assumed) | Impact | Confidence | Effort (person-months) | RICE |
|---|---|---|---|---|---|
| 1 Wire-delta | 20k | 3 | 80% | 1.5 | 32,000 |
| 2 Timing / silence | 20k | 2 | 60% | 1.5 | 16,000 |
| 3 Coordination test | 5k | 1 | 90% | 0.5 | 9,000 |
| 4 Cascades | 10k | 2 | 50% | 2 | 5,000 |
| 6 Benchmark | 2k (institutional) | 3 | 50% | 3 | 1,000 (strategic bet: value is mostly licensing, not reach) |
| 5 Ownership DiD | 5k | 3 | 20% | 3 | 1,000 (moonshot: blocked on data) |

Default assumption: a reach of 20k is a guess at site readership, since I had no traffic data. Quick wins: 1 and 3. Strategic bets: 6 and 5.

## Failure modes (skeptic-failure-mode-analysis)
| Component | Failure | Effect | Mitigation | Signal |
|---|---|---|---|---|
| Source index | `s` mapped to FD instead of packs | every outlet's figures belong to another outlet | load via `meta.packs.sources` and add an assertion | n per outlet must equal OM `n` |
| Timestamps | rounded or batch-stamped (Yeni Asya, Yeni Şafak, Sözcü) | leaders and lags come out wrong | precision filter per outlet | share of times on :00 or at a modal time > 10% |
| Event clustering | court-notice ads clustered as "events" (60 events with "memurluğu", "icra dairesi" or "ilan" in the title) | fake events that look like consensus | filter official notices before any analysis | an event whose title is in all capitals and contains these words |
| AA anchor | AA silent on a story (AA appears in only 1,407 of 9,230 events) | selection bias toward stories the state covers | report coverage; use TRT as a second anchor | share of events that have an anchor |
| Aggregators | Sondakika and Haberler relay others' headlines | inflated leader and copier figures | mark them as relays and exclude them | near-duplicate rate > 50% |
| Language | about 1,074 Kurmanji headlines from A Haber | noise in the Turkish lemma pipeline | add a language-ID gate | rate of words the lemmatiser does not recognise |

## Data handling (guardian-data-classification)
| Element | Tier | Rule |
|---|---|---|
| Headline text (copyrighted, public) | Public / licence-restricted | Publish derived counts, IDs and URLs. Do not redistribute the full text as a dataset. |
| Outlet ownership and lean | Public | Cite the registry source. |
| Named people in headlines (victims, suspects) | Confidential | No per-person aggregates. Never publish who was mourned how. |
| TBMM / ParlaMint MPs | Public in their role | Analyse parties and the institution, not MP profiles. NC licence: no commercial use of TBMM-derived features. |
| Kurmanji / A Haber | Public | Analyse the outlet's choices only. No claims about Kurdish readers. |

## Skills used
- **agentic-council:alchemist-ml-workflow.** Led me to require train/test splits by event and time, and baselines (lexicon, BiasGuard) for the benchmark in idea 6, with drift checks.
- **agentic-council:skeptic-failure-mode-analysis.** Led me to audit the source index (which caught my own outlet-mapping bug) and the timestamp precision, and to find the court-notice pseudo-events.
- **agentic-council:strategist-impact-estimation.** RICE put the wire-delta first and moved the ownership study, which I had first ranked above the benchmark, down to a moonshot because its data is uncertain.
- **agentic-council:guardian-data-classification.** Added the rules against redistributing full headline text and against per-victim aggregates, and the NC limit on TBMM-derived features.

*Opus council*
