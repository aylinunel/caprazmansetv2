# Report: using Çapraz Manşet's data and Turkish public datasets

Signed: Senior engineer

I am old. I trust counts, regexes, log-odds, logistic regression and a human reading 200 rows. I do not track the newest tooling, so where a newer tool might beat my pick I say so. Everything below marked **(measured)** I ran read-only on `public/data/` using `tr_lower`. Everything marked **(unverified)** I did not check.

Setup facts I confirmed: 388,760 headlines; 92,945 (24%) sit inside the 9,230 events; the registry holds 37 scored outlets (31 appear in the core list with a lean number plus a few with null). Registry lean is a single number per outlet, so the effective sample size for any lean claim is **37 outlets, not 388k headlines**. That one fact shapes every idea below.

## What I measured before proposing anything (it changes the ranking)

**Correction applied:** my first run named outlets with `core['FD']`; the article field `s` indexes `meta.packs.sources`. All numbers below are rerun with the correct list. The first version's outlet names and several conclusions were wrong.

1. **"yaşamını yitirdi" vs "hayatını kaybetti", within events (measured):** 189 events with both a left and a right outlet using one of the idioms: right-minus-left share of "yaşamını yitirdi" = **+0.5 points, bootstrap 95% interval [-3.8, +4.3]**. No within-event lean effect. Raw leaders are outlets, not blocs: cumhuriyet (77), sondakika (73), evrensel (67), yeniyasam (62), haberler (45), sabah (42). Counts by bloc: left 42/352, right 55/805. So the raw gap in the brief is mostly topic and outlet mix, exactly as feared.
2. **Euphemism vs direct class (my rough regex incl. şehit) (measured):** raw left 43.5% euphemistic, right 37.5%; within 396 events with both blocs: right−left **−0.3 points [-3.5, +2.8]**. Again nothing within events.
3. **Distancing words ("sözde, güya, iddia, öne sürdü, yalanladı"), per 10k headlines (raw, measured):** right 130.9, left 187.7, mid 140.3. Left uses these more. Not tested within events.
4. **Naming of Erdoğan (measured):** share saying "Cumhurbaşkanı Erdoğan": haberturk .82, ntv .79, yenisafak .77, anka .77, haberler .76, trthaber .74, sondakika .74, mynet .70, star .67, dirilis .58; low: karar .11, sozcu .09, cumhuriyet .03, sabah .02, takvim 0, ahaber 0. So **pro-government sabah, takvim, ahaber never use the full title, as does cumhuriyet**: not a left-right pattern. What these outlets write instead (e.g. "Başkan Erdoğan", "Reis") is unchecked (unverified). Style-book/group effect.
5. **Headline copy (measured):** share of in-event headlines identical (normalised) to another outlet's in the same event: dha .59, aa .50, tele1 .39, trthaber .31, sondakika .30, posta .28; lowest takvim .04, onedio .03, milligazete .05, turkiyegz .05, ahaber .06, akit .06. The top is wire agencies and aggregators, as expected. The Turkuvaz sister-outlet contrast I claimed earlier was an index error and is withdrawn.
6. **Wording carries signal (measured):** a char-n-gram logistic regression predicting left/right bloc from headline text on **held-out events** gets balanced accuracy **0.686** (52,946 left/right headlines; chance 0.5). It also learns formatting and house style, so this is a ceiling for style, not proof of ideology.
7. **Kurmanji (measured, crude function-word heuristic):** 752 headlines with ≥2 Kurmanji function words, **708 of them from `aa` (Anadolu Ajansı), not A Haber**; only 10 are inside events. Unless the brief's "A Haber ~1,074 Kurmanji" came from the same index mix-up, it should be checked (unverified). Cheap word-count fix either way.
8. **Timestamps (measured):** 99.2% of `d` values are not midnight, but modal times 04:00, 07:00, 00:00 look like batch slots. Day-level first-day share (events with ≥5 outlets): sondakika .66, haberler .61, aa .60, bloomberght .60 versus cnnturk .20, kisadalga .31, 10haber .32. Do not publish lead–lag until `d` is checked against real publication time (unverified).

## Ideas, best first

### 1. Make the claim statistically honest: outlet effects vs lean, with outlets as the unit
- **Question:** After removing event topic and each newsroom's house style, does lean (or ownership group, or ownership type: state / private holding / independent) still move wording?
- **Data:** own events and outlet registry (`S`: lean, `own.grp`, type). Public: none needed; that is the point.
- **Method:** Per word family (death idiom, naming form, hedges), a conditional logistic regression with **event fixed effects** and **outlet random effects**; test lean at the outlet level (37 units) via cluster bootstrap over outlets, or simply a permutation of lean across outlets. Report the share of variance in wording explained by event, by outlet, by lean. Plain statsmodels/sklearn; a mixed model in R `lme4` if available. Newer Bayesian tooling probably does this too; I have not tried it (unverified).
- **First test:** the +0.5 [-3.8, +4.3] result above is already null for lean within events; fit the outlet random effects to see how much house style does explain. A null for lean with a visible outlet effect is the finding.
- **Risk:** the answer may be "mostly house style", which is less sexy for a pitch. Better to find that than have a journalist find it.
- **Why:** this is the backbone. Every other idea, and the funding story, dies if a statistician says "37 outlets".

### 2. Originality index: separate "writes its own headline" from "reprints the wire"
- **Question:** Which outlets author their headlines, and which pass through agency text? Which wording differences survive once copies are removed?
- **Data:** own headlines and event membership. Public: **TuPC-2016 paraphrase pairs** (no licence: evaluation use only, do not redistribute) to set the "same sentence" threshold; I did not verify its size here.
- **Method:** exact match after `tr_lower` and punctuation strip (done: lower bound), then near-duplicate by character shingle Jaccard; per outlet, copy rate and which outlet it copies (earliest in event; mind timestamp doubt in point 8). Drop copies from all wording statistics; keep them as a separate "wire echo" layer. Also check how the existing cosine near-duplicate threshold behaves against TuPC.
- **First test:** dha .59 and aa .50 vs takvim .04; drop copied headlines from any wording count and hand-read 100 pairs for precision.
- **Risk:** copy rates can read as an accusation; show rates per outlet and say "text identical", nothing about motive. Wire agencies copying is normal.
- **Why:** cheap, regex-level, high credibility, and a headline product feature ("who writes their own headlines"). Note the highest copy rates are agencies and aggregators.

### 3. Learn the government–opposition axis from the data, and place the 43% unscored outlets on it
- **Question:** Is there a second dimension beyond left–right (e.g. "iş cinayeti" mostly in Milli Gazete and Yeniçağ, both registry-right)? Where do the 35 outlets with no lean score sit?
- **Data:** own within-event outlet×word log-odds matrix; owner group and type from the registry as validation. Public: **UD Turkish-BOUN** (CC BY-SA 4.0) only for lemmatising words so inflections stop splitting counts.
- **Method:** per outlet, a vector of event-centred word-family rates (subtract event mean); SVD/PCA; read axis 1 and 2 against registry lean and against owner type. Leave-one-outlet-out: predict a scored outlet's lean from the others' wording and compare with its registry value. If the correlation holds, report unscored outlets as **"estimated position, ±interval"**, never as a score.
- **First test:** correlation between axis 1 and registry lean over the 37 outlets; then whether axis 2 separates owner groups (Turkuvaz, Demirören, Doğuş, independent).
- **Risk:** only 37 anchors; pro-government and right overlap, so axis 2 may be noise; lemmatiser quality on headlines (uppercase, no verbs) is unverified. This is outlet-level only; no readers, no individuals.
- **Why:** 43% of headlines currently carry no lean; this is the single biggest coverage jump available, and it speaks to the "one axis hides another" finding.

### 4. Paired annotation instead of 11-way frame labels
- **Question:** Which of two headlines about the same event puts more blame on an actor, uses a more distancing tone, or names more softly?
- **Data:** the 3,127 mixed events (43,552 left–right outlet pairs across events (measured)); the 657 human-coded narrative rows as a calibration check.
- **Method:** sample 300–500 pairs stratified by event size; two annotators per pair, forced choice plus "no difference"; fit Bradley–Terry per question; report agreement (Cohen's kappa) before any model. A journalism class can do this; a GPU is not needed.
- **First test:** 100 pairs, double-coded, kappa; implied-blame F1 is 0.15 on 46 labels, so I expect paired choices to be easier than absolute labels (unverified).
- **Risk:** annotators carry political bias; blind them to outlet name and mix annotator profiles.
- **Why:** gives the validation set the funding story lacks, and a training set that is event-controlled by construction.

### 5. Silence over wording: topic-adjusted selection profiles
- **Question:** Which kinds of events does each outlet group skip or promote, given what it usually covers? (24% of headlines sit in events; the rest are unmatched, which already says selection varies.)
- **Data:** own outlet×event coverage matrix; topic labels `tp`; owner group.
- **Method:** logistic regression of coverage (outlet covers event yes/no) on event topic and size, with outlet and owner terms; list large positive/negative residuals per owner group. This extends the existing `blind_spot` (bloc only, binomial) to groups the registry already records.
- **First test:** compare predicted vs actual coverage for 10 high-volume outlets; show the 20 largest residual events to a human.
- **Risk:** sitemaps are not full coverage; a missing headline may be missing from the sitemap (unverified rate per outlet).
- **Why:** selection is likely a larger, cheaper-to-measure effect than word choice; worth a headline slide.

### 6. Sharpen, don't drop: the proposed scare-quote and evidentiality items
- **Scare quotes (7,269 headlines):** hand-label 200 and measure precision of "short quoted span, no speech verb"; many are titles, slogans or hashtags (unverified). If precision is below ~70%, drop the idea. Rules should stop stripping quotes only if that works.
- **Evidentiality:** raw lexicon rates show no left–right gap (point 3). Run it at outlet and topic level, and report "no effect" if so.
- **Why:** keeps two proposals honest instead of shipping both.

### 7. Hygiene with real consequences
- **Language gate:** Kurmanji heuristic flags 752 (aa 708), 10 in events; confirm which outlet carries them; add a function-word filter before counting words; **Bianet ku–tr (CC BY-SA 4.0)** only to verify the filter, not as a headline project.
- **Naming ledger:** keep "Cumhurbaşkanı X" vs bare name, but compare **within event and after removing copies** (point 2); check what sabah, takvim and ahaber write instead of the title. Report as "style-book" unless a within-event shift shows up.
- **Timestamps:** compare `d` with a sample of publication times from the collector's own logs (no live scraping) before any lead–lag claim.

## Datasets I would not lean on (honest list)
- **TBMM transcripts (CC BY-NC 4.0)** and **ParlaMint-TR**: parliament language echo is a good paper, but needs outlet-vs-speaker mapping, speech date alignment and a non-commercial licence check for a funded product (unverified fit). Park it.
- **TurkishHateMap (CC BY-SA, 12 target groups)** and **OffensEval-TR (CC BY 2.0)**: tweets/comments are not headlines; transfer to news headline text is unproven (unverified). Use only after idea 4 gives a news-domain test set. I would need to read the label definitions before saying more.
- **Havadis**: 4 outlets, 3 same owner: no use as an outside check.
- Anything else in the 440-entry catalog: unverified; I did not open it.

## Order of work
1 → 2 → 4 (in parallel with 3) → 5. Ideas 1 and 2 take days, need only regex and logistic regression, and remove the largest risk to the funding story. Idea 3 gives the biggest product jump; idea 4 gives the evidence that makes the others believable.
