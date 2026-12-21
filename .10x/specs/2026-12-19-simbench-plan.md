# Similarity benchmark (simbench): checking event grouping against human judgement

Status: plan · Date: 2026-12-19 · Owner decision pending: merge

## 1. System design (engineering:system-design)

### Why
Event grouping (`pipeline/capraz_pipeline/cluster.py`) links two headlines when the cosine similarity of their
TF-IDF vectors (word 1–2 grams plus character 3–5 grams) is at least `PARAMS.cluster_threshold` = 0.33. The only check
today is `pair_scores` against the 4.0 reference events. The project built those events itself, so no outside
measure exists. Nobody independent has said whether 0.33 separates "same story" from "different story".

### Dataset chosen, and the one dropped
| Dataset | What it holds | Use |
|---|---|---|
| **TuPC-2016** (Eyecioglu and Keller 2016), osf.io/wp83a | 1,002 pairs of Turkish news sentences. Each pair was rated 0–5 for similarity by 4 people, with an agreement count and a paraphrase / not / debatable label. | **Used**: the similarity function is scored against the human ratings. |
| Sözcü News Collection 2014 (Bilkent) | 1,656 Sözcü articles and 3 topics. The "annotations" are −2…+2 ratings of whole chains made by the authors' algorithms. | **Dropped**: no gold membership, so it can't tell us which articles belong together. Its spreadsheets also hold the annotators' names and e-mails. |

### What it measures, and what it does not
- **Does:** how well `cluster.vectors()` cosine agrees with the people who rated the pairs:
  - Spearman correlation with the mean rating.
  - ROC AUC for paraphrase vs not (debatable pairs left out).
  - Precision, recall and F1 at the current threshold.
  - The threshold that gives the best F1.
- **Does not:**
  - Test `merge()`, the 48-hour window or the 5-outlet floor; TuPC has no times or outlets.
  - Change `PARAMS`. A threshold change also needs the reference-event `pair_scores` and is decided separately.

### Components
```
TuPC_whole_dataset.txt (downloaded by hand or by the workflow; never committed)
        │  sha256 checked against the pinned value
        v
validation/simbench/__main__.py   ── imports ──>  pipeline cluster.vectors(), PARAMS.cluster_threshold
        │  numbers only (no sentence text)
        v
validation/reference/simbench.json   (committed; like mlbench.json)
```
- `python -m validation.simbench --tupc-dir <dir>` reads the three files, checks each sha256, scores it and writes the JSON.
- Tests (`validation/tests/test_simbench.py`) use a few pairs written by us in the same format: no network, no
  dataset text in git.
- The output JSON carries the source: name, URL, sha256, the licence as published ("none stated"), the citation and
  the pair counts.

### Trade-offs
| Choice | Taken | Alternative | Why |
|---|---|---|---|
| IDF fitted on TuPC's 2,000 sentences | yes | on a 48-hour window of our own headlines | No data branch is needed and the result is reproducible. Production fits IDF per batch, so absolute values can differ. Revisit if the threshold is ever changed on this evidence. |
| Sentences rather than headlines | accepted | none available | TuPC sentences average 21 words; headlines are about 10. Shorter text gives fewer shared n-grams, so cosines run lower. This is a limitation and is stated in the output. |
| New folder rather than mlbench | yes | add to mlbench | mlbench scores the narrative-coding labels; a different question gets its own small module. |

### First measurement (scratch, 19 Dec; superseded by §2)
- Spearman 0.61; AUC 0.83.
- At 0.33: precision 0.75, recall 0.92.
- In-sample best F1 0.83, at 0.37.

### Revisit when
- The vectorizer in `cluster.py` changes: rerun the benchmark.
- A larger Turkish headline-pair set with human labels appears.

## 2. Data quality and test plan (10x-Team:qa-engineer)

### Risk profile
- **Blast radius:** an offline report. It changes nothing in the pipeline or on the site.
- **Main risk: over-claiming.** A number like "83 % AUC" can be quoted to investors as "event grouping is 83 % accurate".
  It isn't: it scores the similarity function on sentences, not events on headlines.
- **Second risk: a silently wrong number.** A parser that drops rows, or tuning and testing on the same data, still
  produces a number that looks fine.

### Data findings (all 3 files read in full)
| # | Finding | Effect | Handling |
|---|---|---|---|
| Q1 | A default CSV read gives 1,000 rows. With `quoting=csv.QUOTE_NONE` it gives the README's 1,002. Quote characters inside sentences merge two rows. | The scratch probe in §1 used the wrong read and lost 2 pairs. | Parse with `QUOTE_NONE`. A regression test uses a fixture with a `"` in a sentence. |
| Q2 | Agreement counts always add up to 4, so there were 4 raters, not 5. | Documentation only. | §1 corrected. |
| Q3 | 4 pairs appear twice, each time with conflicting labels. | Label noise. | Every copy of a conflicting pair is dropped, leaving 994. |
| Q4 | The published splits (500 train, 348 test) share 1 pair and 19 sentences. 2 labels in the splits differ from the whole file. | A small leak between train and test. | The pair already in train is removed from test, leaving 347. The split files' own labels are used for tuning and testing. |
| Q5 | 152 "debatable" pairs. Their ratings sit between the other two classes (1.5–3.25). | Mixing them in would blur the paraphrase test. | Left out of AUC and threshold tuning; kept for Spearman. |
| Q6 | Negatives are hard: their median cosine is 0.37, against 0.62 for paraphrases. Most negative pairs are about the same topic. | Good: this is the decision event grouping faces. | None needed. |
| Q7 | 32 paraphrase pairs are near-copies (character match > 0.9). | Slightly inflates AUC. | Stated as a limitation, not removed. |
| Q8 | Sentences have a median of 20 words; headlines have about 10. IDF is fitted on TuPC. | Absolute cosines are not the same as on headlines. | Stated in the output's `limits`. |
| Q9 | The OSF page says "No license", with a named copyright holder. | No redistribution. | The data and the sentences are never committed; the JSON holds numbers only. Fixtures are written by us. |
| Q10 | Encoding is clean: UTF-8, no BOM, no CRLF, no U+FFFD, no mojibake, all NFC. | None. | None. |
| Q11 | Sözcü 2014: the article files are mojibake (UTF-8 read as cp1252). The spreadsheets hold −2…+2 ratings of algorithm chains for 3 topics, plus the annotators' **names and e-mail addresses**. | Not a membership gold set; contains personal data. | Not used. Nothing from it enters the repo. |

### Measured with the protocol above
- **Whole file** (994 pairs): Spearman 0.62 with the mean rating. AUC 0.833 on the 843 pairs that aren't debatable.
- **Threshold chosen on train** (best F1 on a 0.10–0.80 grid, step 0.01): 0.37.
- **On the test split** (347 pairs):

  | Threshold | Precision | Recall | F1 |
  |---|---|---|---|
  | 0.33 (current) | 0.735 | 0.942 | 0.826 |
  | 0.37 (tuned on train) | 0.758 | 0.897 | 0.822 |

- **Is the difference real?** The 95 % bootstrap interval of F1(tuned) − F1(current) on test is [−0.023, +0.015]
  (2,000 resamples, seed 0). It includes 0, so the data does **not** support changing 0.33.

### Test plan (validation/tests/test_simbench.py; no network, fixtures written by us)
1. A sentence containing `"` parses as one row (Q1).
2. A file whose sha256 doesn't match stops with a clear message, naming the expected and the actual hash.
3. Conflicting duplicates are dropped (Q3). A test pair already in train is dropped from test (Q4).
4. Sanity on a fixture: paraphrases share words and negatives share none. AUC is 1.0, and the threshold is chosen on
   train only, then applied to test.
5. The output JSON contains none of the fixture sentences (Q9).
6. Two runs give identical output (fixed bootstrap seed).

### Quality gates
- The validation tests, ruff and the existing suites pass.
- `validation/reference/simbench.json` is regenerated by the documented command and carries `limits` text (Q7, Q8,
  "pairs, not events").
- Any public use of the numbers states "similarity function on sentence pairs".

## 3. Automation (10x-Team:devops-engineer)

### Current setup
- `checks.yml` runs on every PR, with a read-only token. Its jobs: pipeline, biasguard, site-logic, site-smoke, repo,
  `lab` (`validation/tests`) and mesa.
- `mlbench` is the model: it runs by hand, `validation/reference/mlbench.json` is committed, and only its offline tests
  run in CI.
- Actions is blocked by billing, so everything is verified locally (actionlint, tests_repo).

### Options
| Option | What | Cost | Risk |
|---|---|---|---|
| **A. Tests in the existing `lab` job; results stay a reviewed file** | `test_simbench.py` runs on fixtures in `lab`. The benchmark runs by hand and the JSON is committed. | 0 new jobs, ~1 s | The JSON can go stale when `cluster.vectors()` changes. |
| A + **staleness guard** (recommended) | The JSON records a fingerprint of `vectors()` (see §4 G4) and the threshold. A `lab` test fails when they no longer match, naming the command to rerun. | 0 new jobs | Whoever changes the vectorizer must download TuPC (public, free) and rerun. That is intended. |
| B. A new workflow that downloads TuPC from OSF and uploads the JSON as an artifact | dispatch or a `paths:` trigger, read-only token | billed minutes, a new external host | An OSF outage turns runs red; nothing for it to run on while billing is blocked. |

### Decision
- **A plus the staleness guard.** No new workflow, no new host, no write token, no change to pinned SHAs.
- The dataset never enters CI or git.
- B is deferred: reconsider only if the vectorizer starts changing often.

### Rollback
Delete `validation/simbench/`, its test and `validation/reference/simbench.json`. Nothing else depends on them.

## 4. Guardrails review (senior-engineer-guardrails)

Checked against the code before any was written. Changes to §1–§3 are marked **changed**.

| # | Point | Verdict |
|---|---|---|
| G1 | Reuse `cluster.vectors()` and `PARAMS.cluster_threshold`; import them with the `sys.path` pattern from `validation/answerkey/__main__.py`. No copy of the vectorizer. | Keep |
| G2 | `scipy.stats.spearmanr` and `sklearn.metrics.roc_auc_score` are already installed in the `lab` job. No new dependency. | Keep |
| G3 | `validation/biaslab/metrics.paired_bootstrap` resamples `Row` families and scores them with `summarize()`; it cannot take pairs and an F1 function. A 6-line numpy bootstrap over test pairs is justified. | Keep, with a comment saying why |
| G4 | **Changed:** the staleness guard hashes the *behaviour* of `vectors()`, not its source. The JSON stores the cosines of six self-written Turkish fixture pairs through `vectors()`, rounded to 4 places, plus the threshold. A comment or formatting edit then does not fail the guard; a change in tokenisation, n-grams or weighting does. | Change |
| G5 | Errors propagate: a missing file is a `FileNotFoundError`; a sha mismatch is a `SystemExit` that names the file, the expected hash and the actual hash. No `try/except` that returns a default. | Keep |
| G6 | No sentence from TuPC in the JSON, in logs or in error text (Q9). A test checks the JSON holds no fixture sentence. | Keep |
| G7 | **Changed:** the command takes `--tupc-dir` holding all three files, each sha-pinned, instead of one `--tupc` file. | Change |
| G8 | PARAMS stay unchanged; the report states the bootstrap interval so nobody tunes on it. | Keep |
| G9 | Add one row to the table in `validation/README.md` and the command. No new docs page. | Keep |

Not done, on purpose: no CLI option for the grid, the bootstrap count or the seed; no plots; no merge, window or outlet-floor evaluation.
