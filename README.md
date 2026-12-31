<div align="center">

# Çapraz Manşet

**Aynı olay, farklı manşet.** · *Same event, different headline.*

A static website that puts Turkish news outlets' headlines about the **same event** side by side,
marks the words where they differ, and measures whether those differences repeat across a whole season of news.
It does not judge who is right. It shows who wrote what, and how.

</div>

---

## About

Turkish readers get the same story from dozens of outlets, each choosing its own words: who is named, who is blamed,
what is left out. Those choices shape opinion, yet no single reader can see them. **Çapraz Manşet makes them visible.**

It reads every headline, not a sample: **388,760 headlines from 51 outlets** in its first season (1 September –
13 November 2026). It groups them into **9,230 events** and shows, for each event, how every outlet told it. Across
the season it measures who covers what, how loaded the language is, who is held responsible and who reports first.
Collection runs every six hours from a 72-publisher registry, and the analysis rebuilds itself daily.

Trust comes first in the design:
- Every number is computed from the data, and the method is published beside it.
- Event grouping is checked against hand-made reference events (pair-F1 0.847).
- AI output appears only as a labelled **hypothesis**, never as a verdict.

Çapraz Manşet does not tell readers who is right. It shows them who wrote what, and how.

---

## What is new in 8.2

8.2 is the current, official build. Its data, events and analyses are those of 8.1 (51 outlets,
1 September – 13 November 2026); what changed is how the AI review runs and how its output is shown.
The recorded AI runs behind it are `runs/bg82` (behavioural biases) and `runs/bgm82` (media techniques).

### Every AI finding is a hypothesis

The site shows AI output as **hypotheses**, labelled **AI hipotezi**. None has been confirmed by a person,
and no accuracy has been measured yet. Two AI reviewers read each event: an advocate and a skeptic (the same
model in both roles). Each hypothesis carries three short texts composed from the reviewers' own fields
(`biasguard/explain_rules.py`): Ne fark etti, Ne anlama geliyor, Neden kesin değil.

| Group | Cards | Raised on the 285 reviewed events | Published |
|---|---|---|---|
| **Davranışsal yanlılıklar** (behavioural biases) | 116 | 599 hypotheses, 0 confirmed by both reviewers | **82** on 67 events |
| **Medyanın oyunları** (media techniques) | 12 live, 5 retired | 976 findings, 401 confirmed by both reviewers | **401** on 214 events |

- **Behavioural biases.** The cards ask about a person's reasoning, which a headline cannot show, so their
  later conditions stay "unknown" and no hypothesis reaches "supported". This is a limit of the cards, not a
  bug. A hypothesis that either reviewer rejected is no longer published: 517 of the 599 were held back
  (`hiddenRejected` in the run summary). The 82 shown were rejected by neither reviewer.
- **Media techniques.** These describe what the text does, and the reviewers support them far more often.
  12 cards are live: `episodic-framing` since 2026-11-16, and 11 more since lab run media-1223 (2026-12-23:
  every case completed, 83 of 91 positive cases found, no finding on a control). `emphasis-framing` was first
  supported in 177 of 250 real events, and in a sample of 40 only 15 were real emphasis framing (the rest: one
  outlet adding a detail, or different moments of a story). Its card was tightened (same stage of the story;
  extra detail is not a dimension), passed lab run media-1223b and was re-reviewed on the 250 events
  (`runs/bgm82e`): 25 events, but it missed most real cases. Version 5 of the card (2026-12-24) names the
  headlines' main verbs, says what counts as a different dimension and what counts as detail, and excludes quoted
  speakers; it passed lab run media-1224 (16 of 16 positive cases, 0 of 32 controls) and was re-reviewed on the
  250 events (`runs/bgm82v5`): 75 events (91 with the 35 events of 15–25 December). On a held-out sample of 40 events labelled by an AI judge it found
  9 of 12 real cases (the previous card: 4), with 9 of its 10 findings correct; no person has checked these labels,
  so a missing emphasis finding still says little about an outlet. A second check (24 and 27 Dec 2026), by two AI judges that
  saw only the headlines: both judged 66 of the 91 findings real and 15 not real, and split on 10, so about 73–84% hold up
  (`validation/reference/emphasis-second-check.json`). The 15 mostly lead with the same fact and add only a detail or a
  loaded word. The list for reviewing all 91 on the editor desk:
  [`docs/validation/emphasis-review-2026-12.md`](docs/validation/emphasis-review-2026-12.md). Five cards were retired on 2026-12-10 because no event had a finding both
  reviewers supported (ad-hominem, cherry-picking, false-dilemma, fear-appeal, strawman; files kept in
  `validation/biaslab/retired_cards/`); their findings are no longer shown anywhere. The gate used to refuse
  cards that were correctly not picked on a control case (it counted that as "did not complete"); this is
  fixed in `validation/biaslab/promote.py`. The cards:
  [for review](docs/validation/media-cards-for-review.md).

The site owner can approve, correct or reject any hypothesis and download all reviews as a file.
`python -m validation.feedback import` turns that file into labels, and `status` computes per-card
statistics that can demote or hide a concept (`validation/reference/gates.json`). An offline lab,
`validation/biaslab/`, tests BiasGuard on simulated cases ([`validation/README.md`](validation/README.md)),
and a learning loop ([`docs/validation/ITERATIONS.md`](docs/validation/ITERATIONS.md)) turns reviews into a
replay set, error reports and a promotion gate for detector changes. The next steps for the lab are in
[`docs/validation/lab-roadmap/ROADMAP.md`](docs/validation/lab-roadmap/ROADMAP.md).

**`validation/mesa_bias_expanded/` is a separate, vendored research lab, not part of the product.** It is an
agent-based Mesa model with 138 bias mechanisms on synthetic scenarios (`empirically_validated: false`), with its own README, pinned requirements, checksums
(`SHA256SUMS.json`) and tests (the `mesa` job in `checks.yml`). Only the offline biaslab simulation
(`validation/biaslab/sim.py`, `build_crosswalk.py`) imports it; the pipeline, BiasGuard and the site do not.
It is excluded from `ruff` and keeps its own code style. Change it only together with its checksums.

### Site

**Kurumlar › Karşılaştırma** (`#/kurumlar?t=karsilastir`) compares two outlets, then every outlet on eight measures (registry, rule-based,
Anlatı haritası, AI), a Spearman matrix with permutation p-values and Benjamini-Hochberg q (click a
cell for the scatter), and linked outlet strips. The AI analyses sit on the page their question belongs to
(`python -m capraz_pipeline.aix`, key AIX): AI concepts, technique x bloc and where findings
cluster on Anlatım › Teknikler. They use only the AI media cards that have passed the lab: 12 of 17 (5 were
retired). With them the 285 reviewed events have 401 supported media findings in 214 events (2026-12-27, `runs/bgm82`: the 250 events
to 14 December, unchanged, plus 35 events of 15–25 December). Two comparisons follow: AI wording vs the
rule-based loaded-language score (AUC 0.50, no better than chance; it also adds a ninth measure to Karşılaştırma) and
AI responsibility framing vs Anlatı haritası's 'sorumlu tutulan' (κ 0.05 on 80 events, little agreement). Charts use D3 7.9.0
(`site/vendor/d3.min.js`). The look returns to the Rebrand Proposal tokens (newsprint, Newsreader, IBM Plex,
Bricolage Grotesque). **8.2'de yeni** (`#/yeni82`) compares this build with the earlier 8.2 test build.

## What is new in 8.1

The collector ([`scraper/`](scraper/README.md), 72-publisher registry) now supplies 51 outlets through 13 November. Every analysis was recomputed and the site has a page, **8.1’de yeni** (`#/yenilikler`), comparing each result with 8.0. `python -m capraz_pipeline.whatsnew --old <8.0 core.bin> --new <8.1 core.bin>` regenerates it. Anlatı haritası covers 1–13 November (AI-coded, marked YZ); BiasGuard still reviews only the 8.0 events. A Parti is a minor party and never ranks as an outlet's nearest party. Anlatı haritası is its own topic (`#/anlati`: Nasıl okunur, Sezon haritası, Olay haritası); bias names from the AI review carry a short inline explanation.

---

## Contents

**For everyone**
- [About](#about)
- [In one minute](#in-one-minute)
- [Why this exists](#why-this-exists)
- [What is on the site](#what-is-on-the-site)
- [Limits and responsible use](#limits-and-responsible-use)

**For builders**
- [System architecture](#system-architecture) ([detailed](docs/architecture/ARCHITECTURE.md), [security](docs/architecture/SECURITY.md))
- [The analysis pipeline](#the-analysis-pipeline)
- [Data packs](#data-packs)
- [Front-end architecture](#front-end-architecture)
- [Page lifecycle](#page-lifecycle)
- [The motion system](#the-motion-system)
- [Outlets and parties analysis](#outlets-and-parties-analysis)
- [Build and publish](#build-and-publish)
- [Quick start](#quick-start)
- [Rebuilding the data](#rebuilding-the-data)
- [Testing](#testing)
- [Accessibility and performance](#accessibility-and-performance)
- [Methods in brief](#methods-in-brief)
- [Project structure](#project-structure)
- [Roadmap: the scalable architecture](#roadmap-the-scalable-architecture)
- [Provenance and licence](#provenance-and-licence)

---

## In one minute

1. **We collect** every headline from a registry of 72 Turkish news outlets (388,760 headlines from 51
   outlets between 1 September and 13 November 2026; 8.0 had 245,935 from 33 outlets).
2. **We group** headlines that report the same thing into **events** (9,230 of them).
3. **We compare** how each outlet wrote its headline: which words differ, how loaded the language is,
   who is blamed, who reported first.
4. **We publish** one website that shows this per event, per outlet, per party and as season-long patterns,
   with the method and its limits written out.

Nothing on the site is typed in by hand: every number is computed from the data, and every
machine-made judgement is labelled as such.

---

## Why this exists

When something happens in Türkiye, dozens of outlets publish it within hours, and they rarely say it the
same way. One calls a man a *"Holding Yönetim Kurulu Başkanı"*, another an *"İş insanı"*. One names who is
responsible, another leaves it out. One leads with the fact, another with the outrage.

Reading a single outlet hides these choices. **Çapraz Manşet** ("cross headline") makes them visible and
answers plain questions with numbers:

| Question | Where on the site |
|---|---|
| Who reports what? Which events does one side of the spectrum barely cover? | Gündem › *Kör noktalar*, *Ortak gündem* |
| How is it told? How loaded is the language, and where do outlets diverge? | Anlatım › *Yüklü dil*, *Teknikler*, *Sözcük seçimi* |
| Whom do the headlines hold responsible? | Anlatım › *Sorumlu tutulanlar* |
| Who reports first, and does the other side follow? | Gündem › *İlk verenler* |
| How close is each outlet to each party, and how does it write about them? | Siyaset › *Partiler* |
| Which municipalities changed hands, and do investigation headlines name the party? | Siyaset › *Belediyeler* |

It is written for three kinds of readers at once:

- **Everyday news readers** get one plain sentence and one picture per finding.
- **Students and teachers** get "why it matters" and what a pattern does *not* mean.
- **Journalists and researchers** get the exact statistics, the method notes and a data table behind every chart.

### The data at a glance

| | |
|---|---|
| **Window** | 1 September – 13 November 2026 (Türkiye time) |
| **Headlines** | 388,760 from 51 outlets (240,683 with a lede), no sampling |
| **Events** | 9,230 groups of headlines about the same thing (9,090 automatic, 140 hand-checked) |
| **Parties** | 19 parties placed on the same six ideological axes as the outlets |
| **Placement** | each outlet's 0–100 position in a supplied registry: below 45 is left, above 55 is right (not independently verified) |
| **Validation** | event clustering pair-F1 0.847 against hand-made reference events; event-topic micro-F1 0.755 (`docs/build-report.json`) |

---

## What is on the site

```mermaid
flowchart LR
    HOME([Giriş<br/>home]) --> OL[Olaylar]
    HOME --> GU[Gündem]
    HOME --> AN[Anlatım]
    HOME --> SI[Siyaset]
    HOME --> KU[Kurumlar]
    HOME --> NC[Nasıl çalışır]
    OL --> OL1[Tüm olaylar]
    OL --> OL2[Olay haritası]
    OL --> OL3[Sezon haritası]
    OL --> OL4[Resmî ilanlar]
    OL1 --> EV[Event page]
    GU --> GU1[Kör noktalar]
    GU --> GU2[Ortak gündem]
    GU --> GU3[İlk verenler]
    AN --> AN1[Yüklü dil]
    AN --> AN2[Teknikler]
    AN --> AN3[Sözcük seçimi]
    AN --> AN4[Sorumlu tutulanlar]
    SI --> SI1[Partiler]
    SI --> SI2[Belediyeler]
    KU --> KU1[Tüm kurumlar]
    KU --> KU2[Karşılaştırma]
    KU --> KU3[Güven ve sahiplik]
    KU1 --> OP[Outlet page]
```

| Section | In plain words |
|---|---|
| **Giriş (home)** | From one word to the pattern, in four steps: two outlets that wrote almost the same sentence minutes apart, one event as every outlet put it, the week's most covered stories, and the whole archive with what repeats in it. The build picks every story and number; only headlines at most 12 hours apart are compared. |
| **Olaylar** | Every event with search and filters; the narrative maps (**Olay haritası**: how outlets framed one event, as a flow, a network or a table; **Sezon haritası**: which stories repeat; both link to a full explainer); a finder for official notices (*resmî ilanlar*). |
| **Event page** | Every headline about the event, a short summary (*Kısaca*), the numbers in it, what all outlets agree on, where they split, who was first. |
| **Gündem** | Who covers what, and when: events one side barely covered, shared agendas, who is first. |
| **Anlatım** | How the same event is worded: loaded language, techniques (word rules and AI), word choice, who is held responsible. |
| **Siyaset** | *Partiler* (closeness on six axes, who mentions which party, tone, ownership) and *Belediyeler* (municipalities that changed hands, and whether investigation headlines name the party). |
| **Kurumlar** | Pick an outlet for its summary and patterns; compare any two, then all of them on every measure; who owns each and who trusts it. |
| **Nasıl çalışır** | A plain methodology paper: data, event detection, loaded language, narrative coding, AI review, Türkiye context, glossary, coverage, limits and references. |

Gündem, Anlatım, Siyaset and the second half of Karşılaştırma share one format: a question, *Kısaca* with a one-line answer per finding, then each finding under its own question in three layers: a claim, a chart, and *Nasıl ölçtük?* with the statistics and the data table.

---

## System architecture

The whole system is a **batch pipeline that writes static files**, and a **static website that reads them**.
There is no server and no database at run time.

Detailed diagrams: [system architecture](docs/architecture/ARCHITECTURE.md) (context, containers, schedules,
CI permissions, state stores, failure and recovery, browser runtime) and
[security architecture](docs/architecture/SECURITY.md) (trust boundaries, personal-data flow, CI tokens, open risks).

```mermaid
flowchart LR
    subgraph sources ["News sources"]
        OUT["72 registered Turkish outlets<br/>RSS feeds + XML sitemaps"]
    end
    subgraph collect ["Collection (this repo: scraper/)"]
        COL["collector, every 6 h<br/>masked exports on backfill-data"]
    end
    subgraph analyse ["Analysis (this repo: pipeline/)"]
        ST[("Day store<br/>gzip JSONL per Türkiye day")]
        PIPE["Pipeline stages<br/>score · classify · cluster · topics · analyse"]
        REF[("Reference data<br/>hand-coded events, labels,<br/>narratives, registry")]
        BG["BiasGuard<br/>experimental AI review"]
    end
    subgraph publish ["Publishing"]
        PACK[("Data packs<br/>core.bin · a-YYYY-MM.bin · l-YYYY-MM.bin")]
        ASM["site.py assemble<br/>one HTML page"]
    end
    subgraph read ["Reading (browser)"]
        WEB["Static site<br/>public/ or claude.ai artifact"]
        R([Reader])
    end
    OUT --> COL --> ST --> PIPE
    REF --> PIPE
    PIPE --> PACK
    PACK --> BG --> PACK
    PACK --> ASM --> WEB --> R
```

| Part | Owns | Hands on |
|---|---|---|
| **Collector** (`scraper/`) | fetching feeds and sitemaps every 6 h, robots-aware; masking national ID numbers | compact exports on the `backfill-data` branch |
| **Pipeline** (`pipeline/`) | the day store, every analysis stage, the data bundle | data packs |
| **Shared scorer** (`shared/analysis/rules.cjs`) | the loaded-language rules; runs in the pipeline (Node) and in the browser | a 0–100 score per headline |
| **BiasGuard** (`biasguard/`) | experimental AI review of the most covered events | review results, labelled **YZ** |
| **Site** (`site/`) | pages, charts, motion, design system | one generated `index.html` |

---

## The analysis pipeline

```mermaid
flowchart TB
    IN["Collector export"] --> ING["ingest<br/>one file per Türkiye day,<br/>dedup by URL, idempotent"]
    ING --> STORE[("Day store")]
    STORE --> SC["score<br/>loaded-language rules,<br/>cached per day"]
    SC --> CL["classify<br/>section + political or not,<br/>cached per day"]
    CL --> CLU["cluster into events<br/>TF-IDF word + char, cosine ≥ 0.33,<br/>48 h window, blocked matrix products"]
    CLU --> EV["events<br/>ids reconciled with the last build,<br/>hand-checked events merged"]
    EV --> TOP["topics<br/>GSDMM topic model"]
    TOP --> AN["analyse<br/>blind spots, lead–lag, φ similarity,<br/>PCA of framing, Mantel tests"]
    AN --> NAR["narratives<br/>hand + AI codings attached"]
    NAR --> OUTP["export<br/>core.bin + monthly packs"]
```

- **Incremental where it is cheap.** Scores and classifications are cached per day (`derived.py`), so a rebuild
  only re-scores new days. Clustering and the season-wide analyses still run over the whole window.
- **Stable identities.** Event ids are reconciled with the previous build, so links to events survive rebuilds.
- **One scorer.** The same `rules.cjs` scores headlines in the pipeline and in the browser's headline analyser.
- Stage details: [`pipeline/README.md`](pipeline/README.md) and [ADR-0002](docs/adr/0002-analysis-pipeline.md).
  Every parameter lives in `pipeline/capraz_pipeline/config.py` and is published on *Nasıl çalışır*.

---

## Data packs

The build writes gzip-compressed JSON column packs. `site.assemble()` splits them into the files the page loads in stages
([ADR 0005](docs/adr/0005-staged-loading.md)); `public/data/` holds the frozen 8.2 build's packs, before the split.

```mermaid
flowchart LR
    subgraph core ["core.bin"]
        E["E · events"]
        S["S · outlets: placement,<br/>six axes, ownership"]
        P["P · parties: placement,<br/>six axes"]
        ADV["ADV · season analyses<br/>(PCA, Mantel, …)"]
        N["N · narrative codings"]
        MISC["TP, G, L, BR, NW, BG, …<br/>topics, graphs, reviews"]
    end
    A["a-YYYY-MM.bin<br/>headlines per month<br/>(title, outlet, time, score,<br/>political flag, event)"]
    L["l-YYYY-MM.bin<br/>ledes per month"]
    U["u-YYYY-MM.bin<br/>story URLs per month"]
    core --> SPLIT["stage.cjs<br/>split"]
    A --> SPLIT
    L --> SPLIT
    U --> SPLIT
    SPLIT --> APP[app]
```

| File the page loads | Holds | When it loads |
|---|---|---|
| `start.bin` | outlets, parties, season analyses, codings, small totals, the events the home page shows | at start |
| `index.bin` | one light row per event, official notices, the remaining totals | after the first screen |
| `w-YYYY-Www.bin` | one week's events with their headlines | an event page: its week; outlet and pattern pages: every week |
| `r-YYYY-MM.bin` | headlines in no event | only when the reader searches all headlines |
| `wu-`, `ru-` · `wl-`, `rl-` | story URLs · ledes, split the same way | links on the page · when asked |

A new build only replaces these files; the page itself carries no data.

---

## Front-end architecture

The site is one hash-routed single page written in plain JavaScript, with no framework and no build step
beyond concatenation. The modules in `site/js/v7/` are joined in a fixed order (`V7_ORDER` in
`pipeline/capraz_pipeline/site.py`) and inlined into `index.html` together with `app.js`.

```mermaid
flowchart TB
    subgraph L1 ["1 · Pure logic (unit-tested in Node)"]
        LOG["logic.js<br/>redirects, the home page's stories, what differs,<br/>number + split parsers, party matching"]
    end
    subgraph L2 ["2 · Building blocks"]
        CORE["core.js<br/>nav, finding block, glossary"]
        PRESS["press.js<br/>broadsheet components"]
        VIZ["viz.js<br/>LED dot charts + tables"]
        GRAPH["graph.js<br/>G6 networks"]
        DOTS["dots.js<br/>dotted page headers"]
    end
    subgraph L3 ["3 · Runtimes"]
        MOT["motion.js<br/>GSAP · ScrollTrigger · Lenis"]
    end
    subgraph L4 ["4 · Pages"]
        PG["home · anlati · olay · oruntu ·<br/>kurum · parti · yontem · ilan"]
    end
    APP["app.js<br/>router, data access, shared helpers"]
    LOG --> L2 --> L3 --> L4
    APP --> L4
```

| Module | Responsibility |
|---|---|
| `logic.js` | pure, unit-tested functions: redirects, the home page's stories (`homeStories`, without service pages: `serviceEvent`), the words event cards mark (`tellingWords`), "what differs", outlet summaries, Turkish suffixes, glossary, `pNums` (numbers in a sentence), `pSplitPoints` (points of difference), party distance and name matching |
| `core.js` | navigation, the **finding block** (claim → chart → *Nasıl ölçtük?* → table), glossary popovers |
| `graph.js` | G6 networks: agenda similarity, who follows whom, blame |
| `viz.js` | dot, interval and dumbbell rows, distributions, line charts and data tables, drawn as LED dots |
| `dots.js` | dot-matrix engine for the page-header bands and the feed-card effect |
| `press.js` | broadsheet components: section head, lead with drop cap, number tickets, shared band, stage and cards for "Ayrışan nokta", glass |
| `motion.js` | the motion runtime: library loader, smooth scroll, per-page animation lifecycle |
| `oruntu.js` | the shared format of the question pages (`orPage`, `OR_PAGES`) and the findings of Gündem and Anlatım |
| `home.js`, `anlati.js`, `olay.js`, `kurum.js`, `parti.js`, `belediye.js`, `sozcuk.js`, `aiimza.js`, `yontem.js`, `ilan.js` | one module per page or group of findings |

**Design system.** Off-white paper and near-black ink, Inter for text, Newsreader for headings and leads,
IBM Plex Mono for numbers and labels. Placement colours are fixed across the site (left `#E11D48`, right
`#2563EB`, centre grey). Every colour is a CSS variable with light and dark values.

---

## Page lifecycle

Every navigation runs the same sequence. Animations from the previous page are torn down before the new
page is drawn, so nothing leaks between pages.

```mermaid
sequenceDiagram
    participant U as Reader
    participant R as route() in app.js
    participant M as motion.js
    participant V as Page module
    participant X as Post-render passes
    U->>R: clicks a link (hash changes)
    R->>M: motionUnmount() - revert last page's animations
    R->>R: redirectRoute() - old links to new ones
    R->>V: render page
    V-->>R: HTML string (all text escaped)
    R->>X: g6Mount, dmMount, homeMount, v3After
    R->>R: ymPlain() - only on Nasıl çalışır
    R->>M: motionMount(view)
    M->>M: load GSAP, ScrollTrigger, Lenis once (local copy, CDN fallback)
    M-->>U: page slides in, components animate as you scroll
```

If the motion libraries cannot load, every component is already in its final, readable state, and the
page works with plain scrolling.

---

## The motion system

Components announce themselves with a `data-m="kind"` attribute; `motion.js` keeps one animation recipe per
kind in a registry (`MOTION_K`) and runs them inside one context per page.

| Kind | Used for | Behaviour |
|---|---|---|
| `head` | section heads | rule draws across, title rises word by word |
| `lead` | lead paragraphs | drop cap scales in, words darken as you scroll |
| `tickets` | numbers pulled from a sentence | cards pin under the nav while counters run; always show the exact figure outside that range |
| `common` | what all outlets agree on | left and right sides slide in towards a shared band |
| `splits` | points of difference | accordion of panels coloured by side |
| `scene` | findings | claim pins while its chart draws |
| `cascade` | cards (outlets, notices, glossary) | staggered rise and 3D tilt under the pointer |
| `glass` | atmosphere | frosted squares that flicker |
| `foot` | footer | the nameplate logo slices open once per visit, then closes |

The *Nasıl çalışır* page opts out
of all of this on purpose: it is a quiet methodology page.

---

## Outlets and parties analysis

The *Kurumlar › Siyaset › Partiler* view combines the outlet and party placements with every political headline.

```mermaid
flowchart LR
    S[("Outlets<br/>placement + six axes<br/>+ ownership")] --> D["Distance on six axes<br/>(Euclidean)"]
    P[("Parties<br/>placement + six axes")] --> D
    D --> F1["1 · Closeness<br/>nearest party per outlet + heatmap"]
    S --> F2["2 · Six-axis line chart<br/>outlets and parties"]
    P --> F2
    H[("Political headlines<br/>a-YYYY-MM.bin")] --> MT["Party name matching<br/>aliases, word boundaries,<br/>Turkish-insensitive"]
    MT --> F3["3 · Who mentions whom<br/>share per party vs bloc average"]
    MT --> F4["4 · Tone<br/>mean loaded-language score,<br/>cells with n < 10 hidden"]
    S --> F5["5 · Ownership<br/>group next to nearest party<br/>(descriptive only)"]
    F1 --> F5
```

- Name matching was checked on a sample of real headlines (about 99 % precision). Leader names are not
  matched, so mention counts are lower bounds; "Demokrat Parti" is left out because it collides with the
  US Democrats.
- Closeness is not affiliation. Party positions come from ideological descriptions, outlet positions from the
  supplied registry, and neither is verified here. The page says so in every section.

---

## Build and publish

```mermaid
flowchart LR
    SRC["site/<br/>styles.css · head.html ·<br/>js/app.js · js/v7/*.js · vendor/"] --> ASM["site.py assemble()"]
    RULES["shared/analysis/rules.cjs"] --> ASM
    DATA[("data packs")] --> ASM
    ASM -->|"normal"| PUB["public/<br/>index.html + data/*.bin + vendor/"]
    ASM -->|"fragment=True"| ART["claude.ai artifact<br/>no html/head/body wrapper,<br/>packs as base64 .txt"]
```

- `public/` is the deployable site: serve the folder from any static host.
- The artifact build exists because artifacts serve no binary files; the packs are base64 text (+33 %).
- Motion libraries are vendored in `site/vendor/` (GSAP 3.12.5, ScrollTrigger 3.12.5, Lenis 1.1.13, AntV G6),
  with pinned CDN copies as a fallback. `assemble()` copies them into `public/vendor/`; update them in `site/vendor/`.

> **Never edit `public/index.html` by hand.** It is generated from `site/` by `pipeline/capraz_pipeline/site.py`.

**Before refreshing the Final CM artifact**, run `scripts/freshness.sh`: it fails when the collector (12 h) or the
daily analysis (36 h) has stopped committing, which GitHub Actions cannot report while it is not running.
Each daily run keeps its checked state for 14 days; to roll `pipeline-state` back, see the runbook in
`docs/adr/0004-ci-hardening.md` (`scripts/restore-state.sh <run id>`). A failed daily or collector run opens or
comments on an issue titled "Daily analysis failed" / "Collector failed".

---

## Quick start

To view the site you only need Python 3. Rebuilding the data also needs Node 22 and Python 3.11+.

```bash
git clone https://github.com/aylinunel/caprazmansetnov26
```

```bash
cd caprazmansetnov26/public && python3 -m http.server 8000
```

Open <http://localhost:8000>. The first load unpacks the data packs and takes a few seconds.

To regenerate `public/index.html` after editing anything in `site/` (no data rebuild needed):

```bash
cd pipeline && python3 -c "from pathlib import Path; from capraz_pipeline import site; site.assemble(Path('../public/data'), Path('../public'))"
```

---

## Rebuilding the data

```bash
python -m pip install -r pipeline/requirements.txt jsonschema
```

```bash
cd pipeline && python -m capraz_pipeline run --from <collector export> --since 2026-09-01 --until 2026-11-03
```

`run` is `ingest` plus `build` plus `site`. Each step also runs on its own:

| Command | What it does |
|---|---|
| `python -m capraz_pipeline ingest --from DIR` | adds collector output to the day store (safe to repeat) |
| `python -m capraz_pipeline build` | runs every analysis stage and writes the data bundle |
| `python -m capraz_pipeline site --site ../public` | assembles `index.html` from `site/` and copies the data packs |

<details>
<summary><b>The experimental AI review (BiasGuard)</b></summary>

```bash
python -m biasguard.news inputs --build dist/capraz-8/build --run runs/bg82 --top 150
```

```bash
python -m biasguard.news tasks --run runs/bg82 --stage select
```

Run the selector agents, then:

```bash
python -m biasguard.news tasks --run runs/bg82 --stage review
```

Run the advocate and skeptic agents, then:

```bash
python -m biasguard.news apply --run runs/bg82 --pack 2026-11-14 --card-status validation/reference/card_status.json --out dist/capraz-8/build/biasguard.json
```

To review newer events in the same runs (catch-up, Dec 2026: the 100 most-covered events of 14 Nov–14 Dec),
add them with `inputs --top 100 --since 2026-11-14 --until 2026-12-14` (it keeps the events already held). `tasks --stage review`
writes every event of the run, so give it a scratch run folder that holds only the new lines of `inputs.jsonl` and their
selections, with `--tasks-dir <scratch>`. Then `apply`, then
`python -m biasguard.explain_rules --run runs/bg82 --core <core.bin>` (`--catalog media` for `runs/bgm82`; keep only the new
events' files), then `apply` again (it attaches the texts), and
copy the two `biasguard.json` files to `data/reference/biasguard.json` and `biasguard-media.json`: the daily run puts
those in place of the carried-forward copies. Recompute the AI-signed findings with
`python -m capraz_pipeline.aix --data <build dir after pack>`. A full pipeline build recomputes them, and the single-source lens, by itself.

The media-technique pass is the same with `--catalog media` and its own run folder (`runs/bgm82`, output
`biasguard-media.json`). To put both into an existing `core.bin` without rerunning the pipeline:

```bash
python -m biasguard.news pack --build dist/capraz-8/build --run runs/bg82 --media-run runs/bgm82
```

Each of the most widely covered events is reviewed as one case: every outlet's first headline and lede
side by side, checked against a 116-concept catalogue by separate reviewer agents, an advocate and a
skeptic. A missing or invalid output is recorded as incomplete, never as "no bias". A behavioural
hypothesis that either reviewer rejected is not published. `runs/bg` is the earlier 8.1 run, kept for its tests. See
[`biasguard/AGENT_REVIEW.md`](biasguard/AGENT_REVIEW.md).

</details>

---

## Testing

| Suite | Command | What it covers |
|---|---|---|
| Logic | `node --test site/tests/logic.test.cjs` | 32 tests: redirects, the home page's stories (`homeStories`), "what differs", Turkish suffixes, glossary, number and split parsers on real narrative text, party distance, party name matching (including false positives), small-cell suppression |
| Smoke | `node site/tests/smoke.cjs public <outDir> [routes…]` | every route at 1280 px and 390 px, light and dark: no console errors, no horizontal scroll, 44 px touch targets, a table for every chart, the hero states, pinned tickets with exact counters, no animation leaks between pages, one smooth-scroll instance, a readable page with the motion libraries blocked, no motion libraries loaded under reduced motion, the Partiler sections and the plain methodology layout |
| Links | `node site/tests/links.cjs <siteDir>` | every outlet page opens under its own name; links point at events and outlets that exist; no card covers its links; event names are links (run daily, not on the frozen `public/`) |
| Performance | `node site/tests/perf.cjs public [route]` | scrolls a route top to bottom with the CPU slowed 4×; reports long tasks over 50 ms |
| Pipeline | `cd pipeline && python -m unittest discover -s tests` | offline pipeline tests (store, cluster, events, topics, analyse, build, site) |
| Page lint | `npm ci && node site/tests/lint-page.cjs public` | every function the assembled page calls is defined (a rename across site files fails in seconds) |
| Python lint | `ruff check .` (ruff 0.17.7, rules in `ruff.toml`) | undefined names, unused imports, syntax errors |
| Repo guards | `python -m unittest discover -s tests_repo -t .` | CI runs every test folder, jobs that push install nothing and use hash-locked dependencies, actions pinned to commits, the state push script |

---

## Accessibility and performance

- **Touch, mouse and keyboard all work.** Touch targets are at least 44 px on phones, focus rings are
  visible, and accordions open on hover, focus or tap.
- **Contrast** is at least 4.5 : 1 for text in light and dark themes.
- **Colour is never the only signal.** Placement is also written out (*sol / merkez / sağ*) and every chart
  has a data table.
- **Full motion for everyone.** By the owner's decision there is no reduced-motion mode; animations only move,
  scale and fade, so they stay smooth on phones.
- **Measured cost.** Scrolling the home page at 4× CPU throttle leaves 3–4 tasks of 51–77 ms (down from 13 of up
  to 292 ms), mostly the fog in software rendering; event pages stay under 50 ms. The fog draws at most
  480 px wide and stops when off-screen, and network and motion libraries load only after the page shows.

---

## Methods in brief

| Measure | How | Key parameters |
|---|---|---|
| **Event** | headlines grouped by TF-IDF cosine similarity within a time window | cosine ≥ 0.33, 48 h window, 40 % linkage, at most 120 headlines, at least 5 outlets |
| **Placement and bloc** | registry position from 0 to 100 | left below 45, right above 55, otherwise centre |
| **Loaded language** | rule-based scorer giving each headline and lede 0–100 | rules in `shared/analysis/rules.cjs`; "loaded" means 25 or more |
| **Blind spot (kör nokta)** | one side covered an event markedly less than its number of active outlets predicts | binomial test, p < 0.10 |
| **Who's first** | each outlet's first headline per event and its lag behind the first publisher | every first headline counts; those after 48 h and repeat headlines are flagged |
| **Agenda similarity** | φ correlation of which events two outlets covered, Mantel test against placement | 9,999 permutations |
| **Writing style** | PCA over how often each framing structure appears in political headlines, per outlet | Spearman ρ with placement; both axes labelled with their share of variation |
| **Narrative coding** | nine dimensions (frame, blame, solution, …) per outlet per event; early weeks by hand, later weeks by an AI agent marked **YZ** | see *Nasıl çalışır* |
| **Party closeness** | Euclidean distance between outlet and party on six axes | economic, social, secular–religious, state role, nationalist–pluralist, tradition–cosmopolitan |
| **Party tone** | mean loaded-language score of political headlines naming a party, per outlet | cells with fewer than 10 headlines hidden |

---

## Project structure

```
caprazmansetnov26/
├── public/                  the built website: serve this folder
│   ├── index.html           generated single page (styles and scripts inlined)
│   ├── data/*.bin           gzip JSON packs: core, monthly headlines, monthly ledes
│   └── vendor/              copied from site/vendor/ by assemble()
├── site/                    website sources
│   ├── styles.css           all styles; later blocks override earlier ones
│   ├── head.html, logo.json
│   ├── vendor/              GSAP, ScrollTrigger, Lenis, AntV G6, D3 (source copies)
│   ├── js/loader.js         fetches and unpacks the data packs
│   ├── js/app.js            router, data access, shared helpers, older views
│   ├── js/turkish-layer.js  Turkish-language helpers
│   ├── js/v7/*.js           current pages, components and runtimes
│   └── tests/               logic.test.cjs, smoke.cjs, perf.cjs
├── pipeline/                analysis pipeline (Python; the scorer runs in Node) + tests
├── shared/analysis/         loaded-language rules, shared by pipeline and site
├── biasguard/               experimental AI review of events
├── data/reference/          hand-made reference events, labels, narrative codings
├── runs/                    AI-coding task batches
├── docs/                    method notes, ADR, build report, specs and plans
├── .10x/decisions/          architecture and engineering decision records
└── cloud-env-setup.sh       setup script for cloud coding sessions
```

---

## Roadmap: the scalable architecture

Today every visit downloads every headline (about 17 MB compressed) and the pipeline recomputes most of the
season on each build. That is fine for nine weeks of news, but not for a live daily run over a growing
archive (about 1.5 million headlines a year). An approved plan
([`.10x/decisions/architect/scalable-architecture.md`](.10x/decisions/architect/scalable-architecture.md))
moves the site to small, precomputed files, served at the same paths a future back end will use.

```mermaid
flowchart LR
    subgraph now ["Today"]
        A1["Browser downloads<br/>every headline"] --> A2["Browser computes<br/>findings"]
    end
    subgraph next ["Planned"]
        B1["Daily run<br/>only new days"] --> B2["publish/<br/>schema-checked files"]
        B2 --> B3["/api/v1/*.json<br/>home, events by day,<br/>outlets, findings"]
        B3 --> B4["Browser fetches<br/>only what a page shows"]
        B3 -.-> B5["Later: a back end<br/>serving the same paths"]
    end
    now --> next
```

Key points of the plan: event links of the form `#/olay/<day>/<id>` (approved), every finding computed over
all collected data, publish checks before every daily release, and a capped budget for the AI review.

---

## Limits and responsible use

- **Placements are supplied, not verified.** Outlet and party positions are claims carried from their sources.
- **Patterns are not verdicts.** A loaded word, a blind spot or a missing blame is a difference worth seeing,
  not proof of intent or error. Every finding says so.
- **Closeness is not affiliation.** An outlet sitting near a party on six axes says nothing about ownership
  or allegiance; the site has no verified owner–party links.
- **Machine output is labelled.** Automatic results say *otomatik*, AI-made content carries a **YZ** badge,
  AI review findings are labelled **AI hipotezi**, and the editor can reject AI output. The AI review (BiasGuard) is experimental, and an unreviewed event is
  never shown as bias-free.
- **There are coverage gaps.** 29–30 October are missing from the collector, and 4 November was a partial day
  and is left out.

---

## Provenance and licence

See [`NOTICE.md`](NOTICE.md). In short:

- Outlet placements, ownership notes, party positions, narrative codings and hand-checked events are supplied
  material, carried unchanged.
- The collector in [`scraper/`](scraper/README.md) was imported from the owner's earlier collector repository
  (commit recorded in `NOTICE.md`); that tree had no licence file, so its redistribution licence is unknown.
- No licence is asserted for this repository. Resolve permissions before redistributing it publicly.
