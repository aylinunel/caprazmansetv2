# System architecture

How Çapraz Manşet collects, analyses and publishes, in six diagrams and a table of state stores. The README has the one-picture
overview ([System architecture](../../README.md#system-architecture)) and the pipeline stages
([The analysis pipeline](../../README.md#the-analysis-pipeline)); this document goes one level deeper.
Security is in [SECURITY.md](SECURITY.md). Decisions are recorded in [`docs/adr/`](../adr/).

**Shape of the system.** A static site with no server. Everything that changes runs as scheduled GitHub Actions
jobs, and state lives in git branches, the Actions cache and run artifacts. The reader's browser downloads
gzip data packs and does the rest.

| Requirement | How it is met |
|---|---|
| Every headline, no sampling | Collector reads news sitemaps, registry sitemaps and feeds of 72 publishers every 6 h |
| Same event, side by side | Pipeline clusters headlines into events (TF-IDF, cosine ≥ 0.33, 48 h window) |
| Stable links | Event ids are reconciled with the previous build (`pipeline-state`) |
| Cheap to run | No servers or database to operate; scheduled jobs on GitHub-hosted runners |
| Honest output | Publish checks gate every build; AI output is a labelled hypothesis |

---

## 1. Context

Who and what the system talks to.

```mermaid
flowchart LR
    R(["Reader<br/>browser"])
    O(["Owner<br/>reviews, approvals, releases"])
    P["72 Turkish publishers<br/>robots.txt, sitemaps, RSS"]
    subgraph CM ["Çapraz Manşet"]
        SYS["collector · pipeline · BiasGuard · site"]
    end
    GH["GitHub<br/>repo, branches, Actions, cache, artifacts"]
    AI["AI provider<br/>BiasGuard reviews, run by the owner"]
    ART["claude.ai artifact<br/>Final CM (public)"]
    CDN["Fonts and CDN fallback<br/>Google Fonts, cdnjs, jsDelivr, unpkg"]

    P -->|"HTTP GET, robots-aware,<br/>identified user agent"| SYS
    SYS <-->|"code, state, schedules"| GH
    O -->|"PR review, refresh request"| GH
    O -->|"run reviews (recorded in runs/)"| AI
    AI -->|"hypotheses"| SYS
    SYS -->|"fragment build"| ART
    R -->|"opens"| ART
    R -.->|"fonts; libraries only if the local copy fails"| CDN
```

## 2. Containers

The parts of the monorepo and the stores between them.

```mermaid
flowchart TB
    subgraph repo ["Repository aylinunel/caprazmansetv2"]
        direction TB
        SCR["scraper/<br/>Python, aiohttp, lxml<br/>backfill.py · export_compact.py"]
        PIPE["pipeline/<br/>Python<br/>python -m capraz_pipeline"]
        SH["shared/analysis/rules.cjs<br/>loaded-language scorer"]
        BG["biasguard/<br/>AI review, explain rules"]
        VAL["validation/<br/>feedback, biaslab, reference gates<br/>mesa lab (vendored, synthetic)"]
        SITE["site/<br/>styles, js/app.js, js/v7/*.js,<br/>vendor/, tests/"]
        PUB["public/<br/>frozen 8.2 build"]
    end
    subgraph stores ["State outside main"]
        BD[("backfill-data branch<br/>compact exports, masked")]
        PS[("pipeline-state branch<br/>one orphan commit:<br/>core.bin, event members, reviews")]
        CA[("Actions cache<br/>collector DB · day store")]
        AR[("Run artifacts<br/>site 7 d · state 14 d · recent 2 d")]
    end
    SCR -->|"every 6 h"| BD
    BD -->|"daily ingest"| PIPE
    SH --> PIPE
    PS <-->|"previous build in, checked build out"| PIPE
    CA <--> SCR
    CA <--> PIPE
    BG <-->|"carried-forward results"| PS
    VAL -->|"card status, gates"| BG
    PIPE -->|"site.assemble()"| SITE
    SITE -->|"index.html + packs + vendor"| AR
    SITE -->|"assemble into public/"| PUB
```

| Container | Language | Owns | Tests |
|---|---|---|---|
| `scraper/` | Python 3.13 | fetching, robots, masking at export | 93 unit tests (`scraper-backfill.yml`) |
| `pipeline/` | Python 3.12 | day store, every analysis stage, data packs, publish checks | `pipeline/tests` |
| `shared/` | JavaScript | one scorer, run in Node and in the browser | site logic tests |
| `biasguard/` | Python | AI review contract, explain rules, carried-forward results | 67 tests |
| `validation/` | Python | reviewer feedback, gates, offline lab | validation and mesa suites |
| `site/` | Browser JS, CSS | pages, charts, motion, the build template | logic, page lint, smoke |

## 3. Schedules and flow of one day

All times UTC. Türkiye time is UTC+3.

```mermaid
sequenceDiagram
    autonumber
    participant Pub as Publishers
    participant Col as collect job<br/>(contents: read)
    participant Push as push job<br/>(contents: write)
    participant BD as backfill-data
    participant An as analyse job<br/>(contents: read)
    participant Save as save-state job<br/>(contents: write)
    participant PS as pipeline-state
    participant Own as Owner
    participant CM as Final CM

    loop every 6 h at :17
        Col->>Pub: sitemaps, feeds, articles (robots-aware)
        Col->>Col: export new stories, mask national IDs
        Col->>Push: artifact "recent" (export + DB)
        Push->>BD: commit data/recent/<time>-<run>/
        Push->>Push: trim DB to 7 days, save cache
    end
    Note over An: daily 01:41
    An->>BD: read everything since 1 Sep
    An->>PS: read the previous checked build
    An->>An: ingest, rebuild, publish checks, smoke render
    An->>Save: artifact "state" (14 d) and "site" (7 d)
    Save->>PS: force-push one orphan commit
    Own->>CM: refresh on request, after scripts/freshness.sh
```

## 4. CI jobs and what each may do

```mermaid
flowchart LR
    subgraph checks ["checks.yml - every PR and push, contents: read"]
        C1["pipeline"]
        C2["biasguard"]
        C3["site-logic"]
        C4["site-smoke<br/>assemble, page lint, smoke"]
        C5["repo<br/>ruff, guards"]
        C6["lab"]
        C7["mesa"]
    end
    subgraph daily ["daily-analysis.yml - 01:41"]
        D1["analyse<br/>read"] --> D2["save-state<br/>contents: write"]
        D1 --> D3["notify<br/>issues: write, on failure"]
        D2 --> D3
    end
    subgraph recent ["scraper-collect-recent.yml - every 6 h"]
        R1["collect<br/>read"] --> R2["push<br/>contents: write"]
        R1 --> R3["notify<br/>issues: write, on failure"]
        R2 --> R3
    end
    subgraph backfill ["scraper-backfill.yml - tests on scraper changes; manual backfills"]
        B1["test"] --> B2["plan / collect / merge / publish<br/>manual only"]
    end
```

Rule (ADR 0004): a job that installs packages never holds a write token, and a job that holds one runs
no scraper or package code. `tests_repo/test_ci.py` enforces it.

## 5. State stores

| Store | Holds | Lifetime | If lost |
|---|---|---|---|
| `main` | code, reference data, frozen `public/` | permanent | — |
| `backfill-data` | compact exports, masked | permanent, grows ≈ every 6 h | stories since the loss must be re-collected (backfill workflow) |
| `pipeline-state` | last checked `core.bin`, event members, BiasGuard results | one commit, replaced daily | restore from a `state` artifact (`scripts/restore-state.sh <run id>`) |
| Actions cache `recent-db-*` | collector SQLite, last 7 days | until evicted | next run re-reads the two-day window: slower, no data loss |
| Actions cache `pipeline-root-*` | day store, per-day score cache | until evicted | rebuilt from `backfill-data`: slower |
| Artifact `site` | checked build | 7 days | rebuild with the daily run |
| Artifact `state` | restore point | 14 days | older restore points are gone |
| Artifact `recent` | export and DB between collector jobs | 2 days | — |

The build writes `core.bin` and monthly packs (`a-` headlines, `l-` spots, `u-` URLs); `site.assemble()` splits them into the files
readers load (ADR 0005). Sizes on 23 December 2026: `start.bin` 0.7 MB for the first screen, `index.bin` 2.6 MB for the event list,
a week of events (`w-`) 0.2–1.2 MB, a month of headlines in no event (`r-`) 3–11 MB, only for searching all headlines.

## 6. Failures and recovery

```mermaid
flowchart TB
    F1{"Collector run fails"} -->|"cache not saved"| F1a["next run collects<br/>the same stories again"]
    F1 --> N["notify job: one open issue<br/>'Collector failed'"]
    F1p{"Some publishers time out"} -->|"exit 3, run succeeds"| F1b["job summary lists them<br/>(scraper/status_summary.py)"]
    F2{"Daily check fails<br/>volume, freshness, outlets,<br/>event ids, sizes, privacy, smoke"} -->|"no state artifact,<br/>no push"| F2a["pipeline-state keeps<br/>the last good build"]
    F2 --> N2["notify job: issue<br/>'Daily analysis failed'"]
    F3{"Bad state pushed"} --> F3a["scripts/restore-state.sh run-id<br/>(runbook in ADR 0004)"]
    F4{"Actions does not run at all<br/>(e.g. billing)"} --> F4a["scripts/freshness.sh:<br/>backfill-data over 12 h or<br/>pipeline-state over 36 h is stale"]
    F4a --> F4b["Final CM is not refreshed<br/>until both are fresh"]
    F5{"Local vendor library fails<br/>in the browser"} --> F5a["CDN copy, then the page<br/>still reads without motion"]
```

## 7. In the browser

```mermaid
flowchart LR
    IDX["index.html<br/>inline CSS + scripts"] --> LD["loader.js<br/>fetch + gunzip start.bin"]
    LD --> APP["app.js router<br/>#/ hash routes"]
    APP --> V["v7 views<br/>home, olaylar, olay, gündem,<br/>anlatım, siyaset, kurumlar, yontem …"]
    V -->|"on demand"| PK["index, weeks, months<br/>w-, r-, URLs, spots"]
    V -->|"first motion page"| VEN["vendor/ GSAP, ScrollTrigger,<br/>Lenis, G6, D3"]
    VEN -.->|"only if local fails"| CDN["pinned CDN copies"]
    SC["rules.cjs scorer"] --> V
```

## Trade-offs and what to revisit

| Decision | Gain | Cost | Revisit when |
|---|---|---|---|
| Static site, no server ([ADR 0003](../adr/0003-daily-analysis.md)) | nothing to operate or attack server-side | data is public by design; no per-user state | the site needs accounts or private data |
| Git branches as state | free, versioned, auditable | branch size grows; force-push loses history | `backfill-data` passes ~1 GB (phase 3, owner decision) |
| Orphan force-push for `pipeline-state` ([ADR 0004](../adr/0004-ci-hardening.md)) | no history growth | restore points only 14 days | longer retention is needed |
| One daily batch ([ADR 0002](../adr/0002-analysis-pipeline.md)) | simple, reproducible | up to a day of delay | readers need same-hour updates |
| Everything on GitHub Actions | one platform, no infrastructure | one billing problem stops everything (Dec 2026) | a second runner or provider is affordable |
