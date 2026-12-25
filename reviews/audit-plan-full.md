# Full Spectrum Audit: Çapraz Manşet (CM_Final_v2)

**Date**: 25 December 2026
**Mode**: Repo health, plus the live public page
**Source**: [CM_Final_v2](https://claude.ai/artifact/Vw594pb6ouqW2efggEtPEJ), version 1798191473-da17, and `aylinunel/caprazmansetv2`
**Lenses Run**: 10/10
**Lenses Skipped**: none. The React and Rust parts of two lenses do not apply (the site is plain JavaScript, the backend is Python), so they were applied to what is there.

**Findings**: 77, of which 11 critical. **Feature ideas**: 22.
**Effort scale**: 1 = easy, 3 = medium, 5 = very hard; 2 and 4 are in between. Findings per effort level: 1: 28 · 2: 17 · 3: 25 · 4: 6 · 5: 1.
Effort is separate from importance: several critical items are easy.

> **Update, 25 December 2026.** C1, C3, C4 and C9 are fixed on this branch; the text below is the audit as first written.
> **C6 is withdrawn:** the owner confirmed that “çapa etkisi” is meant to mark a headline that anchors its claim to a value.
> **C9 had another cause than stated:** memurlar.net's sitemap says it is UTF-8 but is windows-1254, so the XML parser lost the letters
> (`scraper/news.py`, not `scraper/extract.py`). The 3,964 damaged news rows all have a clean copy in the data; the other 721 are forum topics and albums.

---

## Master Verdict: NEEDS REWORK

The engineering is better than most projects of this size: the build is reproducible to the byte, the tests are broad and the limits are stated openly. The conclusions are weaker than the code. The most frequent bias signal mostly detects numbers, the AI narrative labels agree with a second coder no better than chance, and the accuracy figures on the public page are blank. Copyright, personal data, dying links and a size limit about two months away also need a decision before the site is promoted.

### What is good and should be kept

- I rebuilt the live page from the pipeline's data and got an identical `index.html` and start pack.
- 681 Python tests pass (pipeline 104, scraper 122, BiasGuard 69, repo 53, validation 333), as do the site logic, smoke, logo, link and page-lint checks. `ruff` is clean and `npm audit` finds no known vulnerabilities.
- 26 routes in light and dark on a phone width, and in light on a desktop: no script errors, no sideways scrolling, no layout shift.
- Home is ready in 1.16 s even at 4× CPU slowdown.
- National ID numbers are masked and a gate enforces it. Actions are pinned. The scraper respects robots.txt and identifies itself.
- The skip link, tab order and Ctrl+K search dialog all work by keyboard.

### What I could not check

- The page smoke test and logo test pass on the rebuilt site, but only on its default routes; two optional route sets were not run.
- `actionlint` was not run because it is not installed here.
- No real phone, no Safari or Firefox, no screen reader, no real readers. Phone results come from Chromium at 390 px, with CPU slowdown for the timings.
- The event-quality figure comes from my reading of 40 random events. Word-rule error counts are lower bounds found with patterns, not a full review.
- Copyright and KVKK points are risks for a lawyer to assess, not legal conclusions.

## Verdict by Lens

A finding seen by two lenses is counted under both.

| # | Lens | Verdict | Critical | Recommendations | Nice-to-have |
|---|---|---|---|---|---|
| 1 | Design Engineer | APPROVE WITH CHANGES | 1 | 5 | 1 |
| 2 | UX Engineer | NEEDS REWORK | 9 | 15 | 0 |
| 3 | Frontend Engineer | APPROVE WITH CHANGES | 1 | 6 | 1 |
| 4 | Backend Engineer | NEEDS REWORK | 3 | 11 | 0 |
| 5 | Structural Engineer | APPROVE WITH CHANGES | 2 | 3 | 1 |
| 6 | Repo Maintainer | APPROVE WITH CHANGES | 2 | 6 | 1 |
| 7 | Production Readiness | NEEDS REWORK | 5 | 10 | 0 |
| 8 | DX Engineer | APPROVE WITH CHANGES | 0 | 3 | 1 |
| 9 | Performance Engineer | NEEDS REWORK | 2 | 6 | 1 |
| 10 | Accessibility Engineer | APPROVE WITH CHANGES | 0 | 8 | 1 |

## All Critical Issues (Must Fix)

| # | Issue | Lens(es) | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|---|
| C1 | The method page (`#/yontem`) downloads and unpacks the whole corpus | Performance, Frontend, UX | `site/js/stage.js:167`, `site/js/v7/yontem.js`, `site/js/app.js` (page method) | 54 MB transferred. Ready in 6.4 s on a fast machine and 32.6 s at 4× CPU slowdown, with 28 s blocked (longest single task 14.2 s) and about 460–490 MB of heap. Likely to crash or be killed on an ordinary phone (not tried on a real one). This is the page meant to earn trust. | Compute the few totals this page needs at build time and ship them in `core.bin`; stop requesting the `w-` and `r-` packs here. | **3** |
| C2 | The artifact runs out of room around late February 2027, and the size check cannot see it | Production, Performance, Structural | `pipeline/capraz_pipeline/publish_checks.py:27`, `scripts/final_cm.py` | Live version is 160.6 MB of a 256 MiB limit. A November-sized month adds about 58 MB. `TOTAL_MAX` is 250 MiB on the raw site, but the publish step base64-encodes it (+33%), so the real raw limit is about 188 MiB. The date is an estimate from November's volume. | Today: lower the gate to about 185 MiB raw and warn at 75%. Then: decide on retention (drop ledes from old months, or split into quarterly editions). | **4** |
| C3 | Shared event links die | Production, Backend, UX | `pipeline/capraz_pipeline/publish_checks.py:20`, `cluster.py`, `site/js/v7/olay.js`, `site/js/app.js:4467` | `#/olay?e=s20616`, used in your own 24 December audit, now shows “Olay bulunamadı”. 668 of the 9,230 event ids in public 8.2 (7.2%) are gone. The gate lets 2% of ids disappear per build with no record, while the method page says links do not break. | Keep an append-only `old id → new id` map when events merge or split, resolve it in the router, and show “this event was merged into…”. Correct the claim until then. | **3** |
| C4 | The published accuracy figures are blank | UX, Production, Maintainer | `site/js/app.js:4453-4467`, `.github/workflows/daily-analysis.yml:95` | Yöntem › Veri prints “bölüm doğruluğu —, makro F1 —, kesinlik —, duyarlılık —, F1 —” because the daily run passes `--no-validate`. The page that should prove quality proves nothing, and nothing fails when it happens. | Carry the last validated figures forward with their date, or run validation weekly. Add a publish check that refuses empty validation values. | **2** |
| C5 | AI narrative coding is at chance level but is shown as a finding | UX, Design | `site/js/v7/logic.js:874`, `site/js/v7/anlati.js`, Örüntüler, season view | Second-coder check on 657 rows: frame category agreement 18%, Krippendorff alpha **−0.06**; blame level 70%, alpha **0.24** (0.67 is the usual minimum even for tentative conclusions). 475 of 657 frames did not map to the codebook, which is not approved. The page shows the percentage and not alpha, yet leads with “outlets differ on Çerçeve in 256 of 259 events”: noise would produce the same result. | Remove the frame and blame claims from headlines now, or label them “experimental, not reliable” beside alpha. Bring them back after two human coders reach alpha ≥ 0.67. | **2** |
| C6 | The most common “bias” finding mostly detects numbers | UX, Backend | `shared/analysis/rules.cjs:44` | “Çapa etkisi” (anchoring) fires on 48,712 headlines. At least 16,621 of them contain words such as kişi, yaralı or ölü. 46,095 of 97,684 flagged headlines (47%) have no other signal. Reporting a casualty count is not bias. Removing the rule moves outlets in the ranking (sondakika 25→34, bloomberght 39→45, dwturkce 46→40, haberler 26→32). | Remove it from the score. Report it separately as “number placed first”, or keep it only for prices, polls and claims by a named party. | **2** |
| C7 | Republishing other outlets' text from a public repo with no licence | Production, Maintainer | `NOTICE.md`, `backfill-data` branch, artifact `r-` packs | The repo is public and has no LICENSE. `NOTICE.md` itself says to resolve permissions before public redistribution. The public page and the `backfill-data` branch carry 423,400 summaries (about 288 characters each). That raises a copyright question under FSEK. I am not a lawyer; this needs one. | Now: make the repo private or stop publishing ledes. Then: get legal advice, add a LICENSE that separates code from third-party data, and keep only headline, link and derived scores public. | **4** |
| C8 | Personal data is public, with no route to complain or correct | Production, UX | `pipeline/capraz_pipeline/privacy.py`, `docs/architecture/SECURITY.md` (D1) | Only national ID numbers are masked. The published summaries also hold 820 mentions of parties to legal cases, 248 land-parcel references, 42 e-mail addresses and 7 mobile numbers (counts only; I did not copy any). The site characterises named people and outlets but gives no contact address. KVKK exposure. | Mask e-mail and phone patterns (easy) and add a contact and correction address to the footer (`turkish-layer.js` already has an appeal form adapter, but its `correctionEndpoint` is empty). Then skip official notices (`resmî ilan`, icra) and write a removal procedure. | **3** |
| C9 | Half of memurlar.net's headlines are corrupted | Backend, UX | `scraper/extract.py:178-183` | 4,685 of 8,974 headlines (52%) contain the � replacement character. They are displayed, clustered and scored in that state. The likely cause is wrong character-set handling: `document()` tests UTF-8 and then lets lxml guess. I did not prove the exact step. 412 headlines from various outlets also contain undecoded HTML entities. | Use the HTTP charset, then windows-1254, before guessing. Unescape entities. Reject any headline containing U+FFFD at ingest, and re-fetch or drop the affected ones. | **2** |
| C10 | Trends over time mostly show the outlet list changing | UX, Structural | collector outlet list, season and trend charts | Headlines per day grew from about 3,300 in September to about 12,000 in November because outlets were added mid-period (haberler and sondakika in October; haber7, t24, posta, dha, ensonhaber and memurlar in November; AA went from 2,200 to 24,114). There are gaps on 29–30 October and 15–21 December. Events per month: 2,294, 3,072, 9,620, 6,573. A reader will take this for news. | Draw every trend on a fixed panel of outlets present throughout, or as a rate per outlet. Shade the gaps and mark when outlets joined. | **3** |
| C11 | Left/right comparisons rest on 4 outlets against 14 | UX | outlet placement data, blind-spot rule | Only 21 placed outlets are active: 4 left (birgun, cumhuriyet, diken, sozcu), 3 middle, 14 right. The page itself calls the placements “supplied, unverified”. The 240 blind spots (150 right, 90 left) partly follow from that imbalance. | Show “4 vs 14” next to every comparison. Give blind spots an expected value from random draws. Replace placements with a documented, multi-rater source. | **4** |

## Cross-Cutting Concerns

| Concern | Flagged by | Root cause | Unified fix |
|---|---|---|---|
| **Claims are stronger than the evidence** (C4, C5, C6, C10, C11) | UX, Design, Backend, Structural | Numbers reach the page without passing a quality threshold | One rule: no figure in a headline unless it has a measured reliability and a sample size beside it. Enforce it in the build |
| **The page describes a system that has since changed** (blank accuracy, “links do not break”, “agreement not measured”, old repo name, four outlet counts) | UX, Maintainer, Structural, Production | Method text is typed by hand | Generate these sentences from the build; fail the build on empty values |
| **The browser does the pipeline's work** (54 MB method page, 17.6 MB Kurumlar, slow Olaylar) | Performance, Frontend, UX | Totals are computed from the raw corpus on the reader's device | Precompute at build time; add a size and speed limit to CI |
| **The archive only grows** (size limit, full daily re-read, id changes, 61 MB of runs) | Production, Performance, Backend, Maintainer | No retention or edition policy | Freeze closed months into editions with fixed ids |
| **Public exposure without ownership** (no licence, summaries, contact details, no correction address) | Production, Maintainer, UX | The repo and page became public before the permissions in `NOTICE.md` were settled | Legal review, less text published, a contact route |
| **Charts do not adapt** (5–7 px text, small targets, missing names) | Design, Accessibility | One SVG is scaled to all sizes | A shared chart helper with a minimum text size, a name and a table view |

## All Recommendations

Easiest first.

| # | Issue | Lens(es) | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|---|
| R1 | “246 of 250 events contain a technique” counts uncertain findings as found | UX | `site/js/v7/aiimza.js:388` | Word choice: 228 = 109 supported + 119 uncertain. Only 187 events have a supported finding. Your own second AI check judged 54 of 75 emphasis findings real, 13 not and 8 split. | Count supported findings only; show uncertain ones as a separate, lighter bar. | **1** |
| R2 | The method page contradicts the data on inter-coder agreement | UX | `site/js/app.js:3584`, `site/js/app.js:3652`, `site/js/v7/anlativ.js:45` | It says agreement “ölçülmemiştir” (not measured), but it was measured on 21 November, with poor results. | Replace the sentence with the measured alpha values. | **1** |
| R4 | Outlets with almost no data are listed as covered | UX | Kurumlar | gazetepencere has 1 headline, teyit 5, oksijen 15, nefes 47, yet they count toward “56 kurum”. | Set a minimum (for example 200) and group the rest under “too little data”. | **1** |
| R5 | An internal admin panel is linked from the public footer | UX | `site/js/app.js:1004-1009` | Yönetim shows “6.524.197 yinelenen”, “844.039 toplandı … 844.039 kaldı”, the typo “başlıkların başlıkların” and 0 reviewed items. | Take the link out of the public footer, or turn the panel into a proper status page. | **1** |
| R6 | Untranslated English on a Turkish site | UX | method › Kavramlar | A long English text for “Nostalgia Effect” that includes an editor's note (“The page labels it 'Bias'”), plus 8 concept names in English. | Translate them; add a check for untranslated concept text. | **1** |
| R7 | One idea, several names | UX | site-wide | “YZ” and “AI hipotezi” are both used for the same thing. | Pick one term and put it in a short glossary. | **1** |
| R8 | The Olaylar introduction does not match the list | UX | `#/olaylar` | The text describes the whole period; the list defaults to the last 7 days. | Say “son 7 gün” in the introduction and offer “all” next to it. | **1** |
| R9 | Unplaced outlets still show the left–right gradient | UX | outlet page | The bar appears without a marker, which looks like an error. | Hide the bar and write “yerleştirilmedi”. | **1** |
| R11 | Old browsers get the wrong error | UX | `site/js/loader.js:27` | Without `DecompressionStream` the page says the data cannot be reached. The browser is the problem, not the data. | Detect the feature first and say “please update your browser”. | **1** |
| R12 | AI cards link to a private repository | UX | event page, “Kaynak” | Readers get a 404, because `caprazmansetfinal` is private. | Point to public evidence or remove the link. | **1** |
| R15 | Some colour pairs fail contrast | Design, Accessibility | heatmap in Örüntüler, “Kural saptıyor” tag, Yönetim | 27 heatmap cells at 3.52:1, the tag at 4.41:1, Yönetim at 4.46:1 and 2.65:1 (4.5:1 is required). | Choose the cell's text colour from its background; darken the tag colour. | **1** |
| R16 | The device's dark mode is ignored | Design | `site/js`, `site/styles.css` | The site always opens in light mode. This was a documented choice, but it goes against what readers now expect. | Follow the device on first visit; keep the manual switch. | **1** |
| R18 | Axis label shows “01” | Design | charts | 0.01 is displayed as “01”, which reads as 1. | Fix the number formatter; add a test. | **1** |
| R22 | Shared links lose their target | Frontend | `index.html:20` | The GitHub Pages redirect drops `location.hash`, so a deep link through it opens the home page. | Append `location.hash` in the redirect. | **1** |
| R24 | Nothing is shown without JavaScript | Frontend | `site/head.html` | A blank page, also for simple crawlers. | Add a `noscript` block with a description and a link. | **1** |
| R28 | Site-name suffixes glue stories together | Backend | `pipeline/capraz_pipeline/ingest.py`, `cluster.py` | 31 events are at least 60% one outlet, joined by endings such as “ - Finans haberlerinin doğru adresi”. | Strip each outlet's repeated suffix before clustering. | **1** |
| R33 | The duplicate counter grows on every run | Backend | `pipeline/capraz_pipeline/ingest.py:79-82` | The daily run re-reads everything and adds the totals again, hence “6.5 million duplicates”. | Store totals per run, or overwrite them. | **1** |
| R39 | The method page names an old repository | Maintainer | `site/js/app.js:4458` | It still says `aylinunel/caprazmanset-oct26`. | Update it, or fill it in at build time. | **1** |
| R40 | `main` is unprotected | Maintainer, Production | repository settings | Anyone with write access, including an agent session, can push straight to it. | Require a pull request and passing checks. | **1** |
| R42 | No automatic dependency updates or code owners | Maintainer | `.github/` | `npm audit` is clean today, but nothing will tell you when that changes. | Add Dependabot and CODEOWNERS. | **1** |
| R45 | Alerts cannot fire when the platform is down | Production | workflows | Failure notices are created by the same system that fails. | Use an outside heartbeat monitor. | **1** |
| R46 | Resolved failures stay open | Production | issues 37 and 42 | Runs pass again but both issues are still open, so real alerts will be ignored. | Close the issue automatically on the next success. | **1** |
| R47 | No download timeout | Production | `site/js/loader.js:35` | On a stalled connection the page loads forever. | Abort after 20–30 s and offer “retry”. | **1** |
| R49 | The documented checks fail on a fresh machine | DX | `CLAUDE.md`, `site/tests/lint-page.cjs` | They stop on missing sklearn, mesa, aiohttp and the `globals` module. No install step is listed. | Add one `make setup` and one `make check`. | **1** |
| R54 | Home prefetches 4.3 MB | Performance | `site/js/stage.js:130` | Two seconds after home settles, the event index is fetched. Data-saver mode is respected, but slow connections are not detected. | Also skip it when `effectiveType` is not 4g, or prefetch on hover. | **1** |
| R58 | Page structure errors | Accessibility | site-wide | Sub-navigation outside landmarks, two `<main>` in Yönetim, skipped heading levels on sozcuk and belediye, a scroll area on phone `#/yontem` that the keyboard cannot reach. | Fix in the page shell. | **1** |
| N4 | Status and handoff notes are long and partly outdated | Maintainer | `.10x/status.md`, `.10x/handoff.md` | The live version they name differs from the real one. | Keep one page of current state; archive the rest by date. | **1** |
| N5 | No contributor guide for people | DX | repository root | CLAUDE.md is written for agents. | Add a one-page CONTRIBUTING.md with a data-flow picture. | **1** |
| R3 | The number of outlets is stated four ways | UX | home, Kurumlar, method, footer | 56, 72, “43/53” and “2 outlets that give no data”. In fact 16 of 72 feeds yield nothing, and 47 outlets have at least 1,000 headlines. | Define “tracked”, “active” and “enough data” once at build time and use those three figures everywhere. | **2** |
| R17 | The Kurumlar table is cut off on a phone | Design | `#/kurumlar` | Columns are hidden with no sign that the table scrolls. | Add an edge fade, or switch to cards below 600 px. | **2** |
| R29 | Foreign-language headlines are in a Turkish corpus | Backend | ingest | At least 2,633 (2,316 from AA). Turkish rules cannot score them, so they lower AA's rate. | Detect the language at ingest and exclude them from scoring. | **2** |
| R30 | Weather, horoscope and service items count as events | Backend | `cluster.py`, `classify.py` | 1,127 events (5.2%). | Tag them as service content and leave them out of comparisons. | **2** |
| R38 | Repo is dominated by run output | Maintainer | `runs/`, `public/` | 5,403 of 6,487 tracked files are in `runs/` (61 MB); `public/` adds 59 MB. Clones and searches are slow. | Move run output to releases or a data branch. | **2** |
| R41 | One job breaks your own security rule | Maintainer, Production | `.github/workflows/scraper-backfill.yml:254,315` | The `publish` job installs packages while it holds `contents: write`. The install is hash-locked, which lowers the risk, but CLAUDE.md says this never happens. | Split it into a build job and a push job, or document the exception. | **2** |
| R44 | Collection runs about twice a day, not four times | Production | collector workflow | The schedule is every 6 hours and already avoids the full hour, but GitHub still delays or skips runs, so short-lived headlines are missed. | Trigger it from an outside scheduler as well, and alert when the last success is over 9 hours old. | **2** |
| R48 | No content security policy; Google sees every visitor | Production | `site/head.html` | Fonts load from fonts.googleapis.com, which receives the reader's IP address (S4, S5 in SECURITY.md). | Host the fonts yourself, then add a CSP meta tag. | **2** |
| R50 | No single command runs everything | DX | `CLAUDE.md` | Nine commands in different directories; the smoke test alone takes about 6 minutes. | `make check` in parallel, plus a quick subset under a minute. | **2** |
| R51 | Speed and accessibility are not tested in CI | DX, Performance, Accessibility | `.github/workflows/checks.yml` | The 54 MB page passed every check. | Add a transfer and blocking-time limit per page, and an axe run on the main routes. | **2** |
| R55 | Labels on elements that cannot carry them | Accessibility | `#/anlati?t=sezon` (320), oruntu dil (48), anlati olay (27) | `aria-label` on elements without a role is ignored by many screen readers, so the values are lost. | Add `role="img"`, or provide the values as text. | **2** |
| R57 | Broken table and toggle semantics | Accessibility | Örüntüler | `role=table` without rows; `aria-pressed` on 3 links. | Use a real `<table>`; use buttons for toggles. | **2** |
| N2 | Data rows are made clickable with inline `onclick` | Frontend | `site/js/app.js:605,650,928` | Each row also holds a real link, so the keyboard works, but inline handlers block a strict CSP and duplicate the link. | Remove the handler and stretch the existing link over the row with CSS. | **2** |
| R10 | Pages are very long on a phone | UX | kavramlar, ara, olaylar, kurumlar, oruntu, siyaset | Heights at 390 px: kavramlar 22,460 px, ara 18,837, olaylar 18,536, kurumlar 15,942. Few readers will reach the end. | Collapse sections, page the lists, add a sticky “jump to”. | **3** |
| R14 | Chart text is unreadable on a phone | Design, Accessibility | kurumlar, oruntu, anlati, siyaset, yontem charts | Rendered size at 390 px: anlati olay 5.4 px, dil from 5.5, yöntem veri 6.1, secim 6.5, kurumlar 6.6 (328 labels). The SVGs are simply scaled down. | Draw charts for the real container width with an 11 px minimum; show fewer labels on small screens. | **3** |
| R20 | No type checking on the data contract | Frontend | `site/js/**`, `pipeline/capraz_pipeline/site.py` | Pack keys such as `D.A`, `NQ`, `BGM` and `FD` are untyped on both sides. The blank accuracy figures are this kind of failure. | Write a JSON Schema for each pack, validate it in the build, and generate JSDoc types with `checkJs`. | **3** |
| R21 | Pages scan the whole corpus in the browser | Frontend, Performance | `site/js/stage.js:167` | The code loops over up to 844,039 rows for totals that could be computed once. | Precompute at build time; keep raw rows for search only. | **3** |
| R23 | Every shared link has the same preview | Frontend, UX | `index.html`, `site/head.html` | The artifact page has no description or Open Graph tags, and previews never mention the event. | Generate a small static page per event on GitHub Pages with its own title and image. | **3** |
| R25 | Scorer matches fragments inside unrelated words | Backend | `shared/analysis/rules.cjs:39,57` | “Hainan”, “blockchain” and “Satılmış” (a first name) count as insults (at least 116 of 2,731 ad-hominem hits are false). “kaçarken” contains “çark” (195 false metaphors). “tarihi” meaning “date” makes up at least 2,253 of 12,708 halo hits. | Match whole words with Turkish suffix rules and an exception list. A left word boundary alone changes only 314 of 844,039 scores, so suffixes and word sense matter more. | **3** |
| R26 | Ordinary crime words count as loaded language | Backend, UX | `shared/analysis/rules.cjs` | “Katil zanlısı yakalandı” counts as an attack. Katil accounts for 1,522 of the 3,608 top-band headlines; at least 416 of those are plain crime reports. “Kalp krizi” and the name “Savaş” count as fear. | Exclude legal and medical phrases; test the rules on a labelled sample. | **3** |
| R31 | Some events last up to 10 days | Backend | `cluster.py` | 3,305 events exceed 48 hours; the longest is 240. Links chain from one day to the next. | Cap the total span, or present long ones as a “story” with chapters. | **3** |
| R32 | Section accuracy is probably overstated | Backend | `pipeline/capraz_pipeline/classify.py` | Training labels come from an earlier classifier, the outlet's name is an input, and random folds place near-identical stories on both sides. | Split folds by event and by outlet; test on human labels. | **3** |
| R35 | 16 of 72 feeds yield nothing | Backend, Production | collector configuration | gercekgundem, tv100, internethaber, ekonomim, odatv, dunya, f5haber, artigercek, instacp, gazetelerdebugun, turkgun, nowhaber, szctv, mezopotamya, sendika, medyascope. Several are opposition or minority-press outlets, so the gap adds bias. | Record the reason for each. Fix, replace or officially drop them, and list them publicly. Do not work around blocks. | **3** |
| R36 | The scoring rules and the texts explaining them live apart | Structural | `rules.cjs`, `site/js/app.js`, `yontem.js` | Method text is typed by hand, so it drifts (see the agreement and link claims). | Generate counts and thresholds in the method text from the build. | **3** |
| R37 | Everything depends on two providers | Structural, Production | GitHub Actions, claude.ai | An outage of either stops collection or the site; the 15–21 December gap shows the cost. | Mirror the static site to one more host; keep a second copy of the data. | **3** |
| R43 | Refreshing the public site is a manual, multi-step job | Production | `scripts/final_cm.py`, runbook | The page goes stale whenever nobody runs it, and a mid-publish failure can leave versions mixed. | Script it end to end with a final comparison against the build; show “data up to …” prominently. | **3** |
| R52 | Kurumlar is heavy | Performance | `#/kurumlar` | 17.6 MB, 7.1 s at 4× CPU, 212 MB heap. | Precompute outlet summaries. | **3** |
| R53 | Olaylar blocks the page for 2.8 s | Performance | `#/olaylar` | 4.4 s to ready at 4× CPU, with one 2.76 s task. | Unpack in a Web Worker and render the list in pieces. | **3** |
| R56 | Charts have no text alternative | Accessibility | SVG charts | Some have `role=img` with no name; two contain focusable items inside an image. | Give every chart a name and a “show as table” option. | **3** |
| R59 | Very small tap targets | Accessibility | oruntu secim (848 of 926), kurumlar (308 of 453), siyaset (291 of 342) | Under 24 px. Most are chart points; axe itself reported 2 failures. | Enlarge the hit area; offer a list on touch screens. | **3** |
| N1 | Styles are hard to maintain | Design | `site/styles.css` (2,710 lines) | One file holds layers from several redesigns. | Split by component and remove unused rules with a coverage run. | **3** |
| N3 | The older layers never leave | Structural | `site/js` (v3, v5, v7 functions in one page) | `v3sig`, `v5Method` and `pgYontem7` run side by side. | Delete replaced versions; keep them in git history. | **3** |
| N6 | No offline cache | Performance | `site/js/loader.js` | Unchanged weeks may be downloaded again. | Cache packs in the browser by hash. | **3** |
| N7 | Never tested with a screen reader or real readers | Accessibility | — | Automated tools find only part of the problems. | One session with an NVDA or VoiceOver user, and five ordinary readers. | **3** |
| R13 | No human has checked any AI label | UX | AI findings, `.10x` gates | All labels are AI-only and every human-check gate is still closed. The page admits this in small text only. | Have two people code 200 events; publish the result. Until then, put the “not human-checked” badge on every AI card. | **4** |
| R27 | Some events mix different stories | Backend | `pipeline/capraz_pipeline/cluster.py` | In 40 random events I read, 1 clearly joined separate stories (s10460, motorcycle crashes) and 4–5 were loose themes. 496 events (2.3%) name three or more provinces. 205 have four or more different casualty counts. | Split on conflicting place, date or count. Send suspect events to a review queue. | **4** |
| R34 | Every daily run re-reads the full history | Backend, Performance | `ingest.py`, `cluster.py` | Cost grows with the archive. TF-IDF is refitted daily too, which moves borderline events and breaks ids. | Process new days only; freeze the vocabulary and assignments of closed months. | **4** |
| R19 | `app.js` is one 5,918-line file in one global scope | Frontend, Structural, Maintainer | `site/js/app.js` | About 342 functions share names with 14,500 lines of other scripts. Any new name can silently override an old one. | Move to ES modules one page at a time, bundled at build time. | **5** |

## New Features and Developments

Easiest first.

| # | Feature | What it gives | Effort |
|---|---|---|---|
| F1 | Contact, correction and right-of-reply form | Outlets and people can dispute a label. Lowers legal risk at the same time. | **1** |
| F2 | Confidence badge on every number | “Human-checked”, “rule”, “AI, unverified”, with the error rate. | **2** |
| F3 | Weekly “Haftanın farkı” | The five events covered most differently, as a page and RSS or e-mail. | **2** |
| F4 | Open data download | CSV per event and per outlet without summaries, plus a citation line for researchers. | **2** |
| F5 | Public status page | Last collection, outlets that are silent, gaps. Replaces Yönetim. | **2** |
| F6 | Outlet silence alerts | “This outlet has not covered an event 20 others did.” | **2** |
| F7 | Reader quiz: “Hangi kurum yazdı?” | Guess the outlet from the headline. Good for schools and sharing. | **2** |
| F8 | Classroom kit | Three ready lessons with fixed example events. | **2** |
| F9 | Share cards | An image for each event that compares the headlines side by side. | **3** |
| F10 | Fixed-panel trends | Comparable outlets only, with a switch to “all outlets”. | **3** |
| F11 | Follow a topic or person | Saved in the browser, with a “new since your last visit” mark. | **3** |
| F12 | Ownership view | Group outlets by owner instead of left and right. Better documented and less open to dispute. | **3** |
| F13 | Copy detection | Show which outlets reprinted agency text and which wrote their own. | **3** |
| F14 | “How did others headline this?” bookmarklet | Works on any article page; later a browser extension. | **3** |
| F15 | Installable, offline version | Cached weeks open without a connection. | **3** |
| F16 | Public accuracy dashboard | Human-labelled gold set, measured each month per rule and per AI label. | **4** |
| F17 | Headline edit history | Record how a headline changes in the hours after publication. Few Turkish projects appear to do this (not researched). | **4** |
| F18 | Meaning-based event matching | Sentence embeddings with a stable index; fewer mixed events and steadier ids. | **4** |
| F19 | Archive editions | One frozen edition per quarter with a permanent address. Also solves the size limit. | **4** |
| F20 | English edition | Interface and summaries for foreign researchers. | **4** |
| F21 | Print and local news sources | Front pages and regional papers, where permitted. | **5** |
| F22 | Public API | Needs a server, which changes the cost and security of the project. | **5** |

## Suggested Order

1. **This week, mostly easy:** C4 blank accuracy, C5 AI frame claims, C6 anchoring rule, C9 corrupted headlines, a contact address, e-mail and phone masking, and the corrected size gate from C2.
2. **Before promoting the site:** C1 method page, C3 event links, C7 legal decision, the rest of C8, C10 fixed-panel trends.
3. **Next quarter:** human-coded gold set, C2 archive editions, C11 placements, better event matching.
4. **Gradually:** splitting `app.js` into modules.

---

# Lens Reports

---

## 1. Design Engineer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C5 | AI narrative coding is at chance level but is shown as a finding | `site/js/v7/logic.js:874`, `site/js/v7/anlati.js`, Örüntüler, season view | Second-coder check on 657 rows: frame category agreement 18%, Krippendorff alpha **−0.06**; blame level 70%, alpha **0.24** (0.67 is the usual minimum even for tentative conclusions). 475 of 657 frames did not map to the codebook, which is not approved. The page shows the percentage and not alpha, yet leads with “outlets differ on Çerçeve in 256 of 259 events”: noise would produce the same result. | Remove the frame and blame claims from headlines now, or label them “experimental, not reliable” beside alpha. Bring them back after two human coders reach alpha ≥ 0.67. | **2** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R14 | Chart text is unreadable on a phone | kurumlar, oruntu, anlati, siyaset, yontem charts | Rendered size at 390 px: anlati olay 5.4 px, dil from 5.5, yöntem veri 6.1, secim 6.5, kurumlar 6.6 (328 labels). The SVGs are simply scaled down. | Draw charts for the real container width with an 11 px minimum; show fewer labels on small screens. | **3** |
| R15 | Some colour pairs fail contrast | heatmap in Örüntüler, “Kural saptıyor” tag, Yönetim | 27 heatmap cells at 3.52:1, the tag at 4.41:1, Yönetim at 4.46:1 and 2.65:1 (4.5:1 is required). | Choose the cell's text colour from its background; darken the tag colour. | **1** |
| R16 | The device's dark mode is ignored | `site/js`, `site/styles.css` | The site always opens in light mode. This was a documented choice, but it goes against what readers now expect. | Follow the device on first visit; keep the manual switch. | **1** |
| R17 | The Kurumlar table is cut off on a phone | `#/kurumlar` | Columns are hidden with no sign that the table scrolls. | Add an edge fade, or switch to cards below 600 px. | **2** |
| R18 | Axis label shows “01” | charts | 0.01 is displayed as “01”, which reads as 1. | Fix the number formatter; add a test. | **1** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N1 | Styles are hard to maintain | `site/styles.css` (2,710 lines) | One file holds layers from several redesigns. | Split by component and remove unused rules with a coverage run. | **3** |

### Files Reviewed

| File | Visual role | Risk |
|---|---|---|
| `site/styles.css` | All tokens and components | Medium: size |
| `site/head.html` | Fonts, first paint | Low |
| `site/js/v7/oruntu`-family pages | Charts and heatmaps | High on phones |

### Design System Compliance

Colours and spacing come from shared variables and look consistent in light and dark. The fragmentation is in the charts, which set their own text sizes and cell colours.

### Visual State Coverage

| Element | Hover | Focus | Loading | Empty | Error | Dark |
|---|---|---|---|---|---|---|
| Navigation, links | Yes | Yes | n/a | n/a | n/a | Yes |
| Event list | Not checked | Yes | Yes | Not checked | Not checked | Yes |
| Heatmap | Not checked | Not checked | Yes | Not checked | Not checked | Yes, contrast fails in some cells |
| Outlet placement bar | n/a | n/a | n/a | **Misleading** | n/a | Yes |
| Method accuracy box | n/a | n/a | Yes | **Dashes with no explanation** | n/a | Yes |

### Verdict Details

- Design Token Fidelity: PASS
- Visual State Coverage: CONCERNS (empty states)
- Dark Mode Parity: PASS (but the device setting is ignored)
- Animation Quality: PASS (respects reduced motion)
- Visual Consistency: CONCERNS (charts on phones)

---

## 2. UX Engineer

**Verdict**: NEEDS REWORK

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C1 | The method page (`#/yontem`) downloads and unpacks the whole corpus | `site/js/stage.js:167`, `site/js/v7/yontem.js`, `site/js/app.js` (page method) | 54 MB transferred. Ready in 6.4 s on a fast machine and 32.6 s at 4× CPU slowdown, with 28 s blocked (longest single task 14.2 s) and about 460–490 MB of heap. Likely to crash or be killed on an ordinary phone (not tried on a real one). This is the page meant to earn trust. | Compute the few totals this page needs at build time and ship them in `core.bin`; stop requesting the `w-` and `r-` packs here. | **3** |
| C3 | Shared event links die | `pipeline/capraz_pipeline/publish_checks.py:20`, `cluster.py`, `site/js/v7/olay.js`, `site/js/app.js:4467` | `#/olay?e=s20616`, used in your own 24 December audit, now shows “Olay bulunamadı”. 668 of the 9,230 event ids in public 8.2 (7.2%) are gone. The gate lets 2% of ids disappear per build with no record, while the method page says links do not break. | Keep an append-only `old id → new id` map when events merge or split, resolve it in the router, and show “this event was merged into…”. Correct the claim until then. | **3** |
| C4 | The published accuracy figures are blank | `site/js/app.js:4453-4467`, `.github/workflows/daily-analysis.yml:95` | Yöntem › Veri prints “bölüm doğruluğu —, makro F1 —, kesinlik —, duyarlılık —, F1 —” because the daily run passes `--no-validate`. The page that should prove quality proves nothing, and nothing fails when it happens. | Carry the last validated figures forward with their date, or run validation weekly. Add a publish check that refuses empty validation values. | **2** |
| C5 | AI narrative coding is at chance level but is shown as a finding | `site/js/v7/logic.js:874`, `site/js/v7/anlati.js`, Örüntüler, season view | Second-coder check on 657 rows: frame category agreement 18%, Krippendorff alpha **−0.06**; blame level 70%, alpha **0.24** (0.67 is the usual minimum even for tentative conclusions). 475 of 657 frames did not map to the codebook, which is not approved. The page shows the percentage and not alpha, yet leads with “outlets differ on Çerçeve in 256 of 259 events”: noise would produce the same result. | Remove the frame and blame claims from headlines now, or label them “experimental, not reliable” beside alpha. Bring them back after two human coders reach alpha ≥ 0.67. | **2** |
| C6 | The most common “bias” finding mostly detects numbers | `shared/analysis/rules.cjs:44` | “Çapa etkisi” (anchoring) fires on 48,712 headlines. At least 16,621 of them contain words such as kişi, yaralı or ölü. 46,095 of 97,684 flagged headlines (47%) have no other signal. Reporting a casualty count is not bias. Removing the rule moves outlets in the ranking (sondakika 25→34, bloomberght 39→45, dwturkce 46→40, haberler 26→32). | Remove it from the score. Report it separately as “number placed first”, or keep it only for prices, polls and claims by a named party. | **2** |
| C8 | Personal data is public, with no route to complain or correct | `pipeline/capraz_pipeline/privacy.py`, `docs/architecture/SECURITY.md` (D1) | Only national ID numbers are masked. The published summaries also hold 820 mentions of parties to legal cases, 248 land-parcel references, 42 e-mail addresses and 7 mobile numbers (counts only; I did not copy any). The site characterises named people and outlets but gives no contact address. KVKK exposure. | Mask e-mail and phone patterns (easy) and add a contact and correction address to the footer (`turkish-layer.js` already has an appeal form adapter, but its `correctionEndpoint` is empty). Then skip official notices (`resmî ilan`, icra) and write a removal procedure. | **3** |
| C9 | Half of memurlar.net's headlines are corrupted | `scraper/extract.py:178-183` | 4,685 of 8,974 headlines (52%) contain the � replacement character. They are displayed, clustered and scored in that state. The likely cause is wrong character-set handling: `document()` tests UTF-8 and then lets lxml guess. I did not prove the exact step. 412 headlines from various outlets also contain undecoded HTML entities. | Use the HTTP charset, then windows-1254, before guessing. Unescape entities. Reject any headline containing U+FFFD at ingest, and re-fetch or drop the affected ones. | **2** |
| C10 | Trends over time mostly show the outlet list changing | collector outlet list, season and trend charts | Headlines per day grew from about 3,300 in September to about 12,000 in November because outlets were added mid-period (haberler and sondakika in October; haber7, t24, posta, dha, ensonhaber and memurlar in November; AA went from 2,200 to 24,114). There are gaps on 29–30 October and 15–21 December. Events per month: 2,294, 3,072, 9,620, 6,573. A reader will take this for news. | Draw every trend on a fixed panel of outlets present throughout, or as a rate per outlet. Shade the gaps and mark when outlets joined. | **3** |
| C11 | Left/right comparisons rest on 4 outlets against 14 | outlet placement data, blind-spot rule | Only 21 placed outlets are active: 4 left (birgun, cumhuriyet, diken, sozcu), 3 middle, 14 right. The page itself calls the placements “supplied, unverified”. The 240 blind spots (150 right, 90 left) partly follow from that imbalance. | Show “4 vs 14” next to every comparison. Give blind spots an expected value from random draws. Replace placements with a documented, multi-rater source. | **4** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R1 | “246 of 250 events contain a technique” counts uncertain findings as found | `site/js/v7/aiimza.js:388` | Word choice: 228 = 109 supported + 119 uncertain. Only 187 events have a supported finding. Your own second AI check judged 54 of 75 emphasis findings real, 13 not and 8 split. | Count supported findings only; show uncertain ones as a separate, lighter bar. | **1** |
| R2 | The method page contradicts the data on inter-coder agreement | `site/js/app.js:3584`, `site/js/app.js:3652`, `site/js/v7/anlativ.js:45` | It says agreement “ölçülmemiştir” (not measured), but it was measured on 21 November, with poor results. | Replace the sentence with the measured alpha values. | **1** |
| R3 | The number of outlets is stated four ways | home, Kurumlar, method, footer | 56, 72, “43/53” and “2 outlets that give no data”. In fact 16 of 72 feeds yield nothing, and 47 outlets have at least 1,000 headlines. | Define “tracked”, “active” and “enough data” once at build time and use those three figures everywhere. | **2** |
| R4 | Outlets with almost no data are listed as covered | Kurumlar | gazetepencere has 1 headline, teyit 5, oksijen 15, nefes 47, yet they count toward “56 kurum”. | Set a minimum (for example 200) and group the rest under “too little data”. | **1** |
| R5 | An internal admin panel is linked from the public footer | `site/js/app.js:1004-1009` | Yönetim shows “6.524.197 yinelenen”, “844.039 toplandı … 844.039 kaldı”, the typo “başlıkların başlıkların” and 0 reviewed items. | Take the link out of the public footer, or turn the panel into a proper status page. | **1** |
| R6 | Untranslated English on a Turkish site | method › Kavramlar | A long English text for “Nostalgia Effect” that includes an editor's note (“The page labels it 'Bias'”), plus 8 concept names in English. | Translate them; add a check for untranslated concept text. | **1** |
| R7 | One idea, several names | site-wide | “YZ” and “AI hipotezi” are both used for the same thing. | Pick one term and put it in a short glossary. | **1** |
| R8 | The Olaylar introduction does not match the list | `#/olaylar` | The text describes the whole period; the list defaults to the last 7 days. | Say “son 7 gün” in the introduction and offer “all” next to it. | **1** |
| R9 | Unplaced outlets still show the left–right gradient | outlet page | The bar appears without a marker, which looks like an error. | Hide the bar and write “yerleştirilmedi”. | **1** |
| R10 | Pages are very long on a phone | kavramlar, ara, olaylar, kurumlar, oruntu, siyaset | Heights at 390 px: kavramlar 22,460 px, ara 18,837, olaylar 18,536, kurumlar 15,942. Few readers will reach the end. | Collapse sections, page the lists, add a sticky “jump to”. | **3** |
| R11 | Old browsers get the wrong error | `site/js/loader.js:27` | Without `DecompressionStream` the page says the data cannot be reached. The browser is the problem, not the data. | Detect the feature first and say “please update your browser”. | **1** |
| R12 | AI cards link to a private repository | event page, “Kaynak” | Readers get a 404, because `caprazmansetfinal` is private. | Point to public evidence or remove the link. | **1** |
| R13 | No human has checked any AI label | AI findings, `.10x` gates | All labels are AI-only and every human-check gate is still closed. The page admits this in small text only. | Have two people code 200 events; publish the result. Until then, put the “not human-checked” badge on every AI card. | **4** |
| R23 | Every shared link has the same preview | `index.html`, `site/head.html` | The artifact page has no description or Open Graph tags, and previews never mention the event. | Generate a small static page per event on GitHub Pages with its own title and image. | **3** |
| R26 | Ordinary crime words count as loaded language | `shared/analysis/rules.cjs` | “Katil zanlısı yakalandı” counts as an attack. Katil accounts for 1,522 of the 3,608 top-band headlines; at least 416 of those are plain crime reports. “Kalp krizi” and the name “Savaş” count as fear. | Exclude legal and medical phrases; test the rules on a labelled sample. | **3** |

### Nice-to-Haves

None.

### User Journey Map

| Step | What happens | Status |
|---|---|---|
| Arrive at home | Loads fast | OK |
| Open today's events | Works; the introduction describes a different period | WARN |
| Compare headlines in one event | The strongest part of the product | OK |
| Read the AI findings | Uncertain and supported results are mixed; the source link gives a 404 | FAIL |
| Ask “can I trust this?” | Method page is slow, may crash a phone, and shows blank accuracy | FAIL |
| Share the event | Preview is generic; the link may stop working | FAIL |
| Object to a label | No contact route | FAIL |

### Interaction Consistency Check

Tabs, filters and search behave the same across pages. Terms do not: “YZ” and “AI hipotezi” alternate, and outlet counts differ between pages.

### Verdict Details

- Discoverability: PASS
- Flow Completeness: CONCERNS
- Error Recovery: CONCERNS
- Feedback & Status: CONCERNS
- Consistency: CONCERNS

---

## 3. Frontend Engineer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C1 | The method page (`#/yontem`) downloads and unpacks the whole corpus | `site/js/stage.js:167`, `site/js/v7/yontem.js`, `site/js/app.js` (page method) | 54 MB transferred. Ready in 6.4 s on a fast machine and 32.6 s at 4× CPU slowdown, with 28 s blocked (longest single task 14.2 s) and about 460–490 MB of heap. Likely to crash or be killed on an ordinary phone (not tried on a real one). This is the page meant to earn trust. | Compute the few totals this page needs at build time and ship them in `core.bin`; stop requesting the `w-` and `r-` packs here. | **3** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R19 | `app.js` is one 5,918-line file in one global scope | `site/js/app.js` | About 342 functions share names with 14,500 lines of other scripts. Any new name can silently override an old one. | Move to ES modules one page at a time, bundled at build time. | **5** |
| R20 | No type checking on the data contract | `site/js/**`, `pipeline/capraz_pipeline/site.py` | Pack keys such as `D.A`, `NQ`, `BGM` and `FD` are untyped on both sides. The blank accuracy figures are this kind of failure. | Write a JSON Schema for each pack, validate it in the build, and generate JSDoc types with `checkJs`. | **3** |
| R21 | Pages scan the whole corpus in the browser | `site/js/stage.js:167` | The code loops over up to 844,039 rows for totals that could be computed once. | Precompute at build time; keep raw rows for search only. | **3** |
| R22 | Shared links lose their target | `index.html:20` | The GitHub Pages redirect drops `location.hash`, so a deep link through it opens the home page. | Append `location.hash` in the redirect. | **1** |
| R23 | Every shared link has the same preview | `index.html`, `site/head.html` | The artifact page has no description or Open Graph tags, and previews never mention the event. | Generate a small static page per event on GitHub Pages with its own title and image. | **3** |
| R24 | Nothing is shown without JavaScript | `site/head.html` | A blank page, also for simple crawlers. | Add a `noscript` block with a description and a link. | **1** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N2 | Data rows are made clickable with inline `onclick` | `site/js/app.js:605,650,928` | Each row also holds a real link, so the keyboard works, but inline handlers block a strict CSP and duplicate the link. | Remove the handler and stretch the existing link over the row with CSS. | **2** |

### Files Reviewed

| File | Role | Risk |
|---|---|---|
| `site/js/app.js` | Router and most pages | High |
| `site/js/stage.js`, `loader.js` | Data loading | High |
| `site/js/v7/*` | Newer pages | Medium |
| `site/js/turkish-layer.js` | Pure calculations and the unused appeal adapter | Low |

### Render Path Analysis

A change of address triggers the router, which asks `stage.js` for the packs the page needs, unpacks them on the main thread, joins them into `D.A` and replaces the page's HTML. The cost lies in unpacking and joining, not in drawing. Pages that need only totals pay for the full join, and `#/yontem` is the worst case.

### Type Safety Assessment

There are no types. The lint step catches undefined names only. A missing pack key becomes “—” on the page instead of an error.

### Verdict Details

- Component Architecture: CONCERNS
- State Management: CONCERNS (one global object)
- Type Safety: CONCERNS
- Rendering Performance: CONCERNS
- Bundle Impact: PASS (code is small; data is the weight)

---

## 4. Backend Engineer

**Verdict**: NEEDS REWORK

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C3 | Shared event links die | `pipeline/capraz_pipeline/publish_checks.py:20`, `cluster.py`, `site/js/v7/olay.js`, `site/js/app.js:4467` | `#/olay?e=s20616`, used in your own 24 December audit, now shows “Olay bulunamadı”. 668 of the 9,230 event ids in public 8.2 (7.2%) are gone. The gate lets 2% of ids disappear per build with no record, while the method page says links do not break. | Keep an append-only `old id → new id` map when events merge or split, resolve it in the router, and show “this event was merged into…”. Correct the claim until then. | **3** |
| C6 | The most common “bias” finding mostly detects numbers | `shared/analysis/rules.cjs:44` | “Çapa etkisi” (anchoring) fires on 48,712 headlines. At least 16,621 of them contain words such as kişi, yaralı or ölü. 46,095 of 97,684 flagged headlines (47%) have no other signal. Reporting a casualty count is not bias. Removing the rule moves outlets in the ranking (sondakika 25→34, bloomberght 39→45, dwturkce 46→40, haberler 26→32). | Remove it from the score. Report it separately as “number placed first”, or keep it only for prices, polls and claims by a named party. | **2** |
| C9 | Half of memurlar.net's headlines are corrupted | `scraper/extract.py:178-183` | 4,685 of 8,974 headlines (52%) contain the � replacement character. They are displayed, clustered and scored in that state. The likely cause is wrong character-set handling: `document()` tests UTF-8 and then lets lxml guess. I did not prove the exact step. 412 headlines from various outlets also contain undecoded HTML entities. | Use the HTTP charset, then windows-1254, before guessing. Unescape entities. Reject any headline containing U+FFFD at ingest, and re-fetch or drop the affected ones. | **2** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R25 | Scorer matches fragments inside unrelated words | `shared/analysis/rules.cjs:39,57` | “Hainan”, “blockchain” and “Satılmış” (a first name) count as insults (at least 116 of 2,731 ad-hominem hits are false). “kaçarken” contains “çark” (195 false metaphors). “tarihi” meaning “date” makes up at least 2,253 of 12,708 halo hits. | Match whole words with Turkish suffix rules and an exception list. A left word boundary alone changes only 314 of 844,039 scores, so suffixes and word sense matter more. | **3** |
| R26 | Ordinary crime words count as loaded language | `shared/analysis/rules.cjs` | “Katil zanlısı yakalandı” counts as an attack. Katil accounts for 1,522 of the 3,608 top-band headlines; at least 416 of those are plain crime reports. “Kalp krizi” and the name “Savaş” count as fear. | Exclude legal and medical phrases; test the rules on a labelled sample. | **3** |
| R27 | Some events mix different stories | `pipeline/capraz_pipeline/cluster.py` | In 40 random events I read, 1 clearly joined separate stories (s10460, motorcycle crashes) and 4–5 were loose themes. 496 events (2.3%) name three or more provinces. 205 have four or more different casualty counts. | Split on conflicting place, date or count. Send suspect events to a review queue. | **4** |
| R28 | Site-name suffixes glue stories together | `pipeline/capraz_pipeline/ingest.py`, `cluster.py` | 31 events are at least 60% one outlet, joined by endings such as “ - Finans haberlerinin doğru adresi”. | Strip each outlet's repeated suffix before clustering. | **1** |
| R29 | Foreign-language headlines are in a Turkish corpus | ingest | At least 2,633 (2,316 from AA). Turkish rules cannot score them, so they lower AA's rate. | Detect the language at ingest and exclude them from scoring. | **2** |
| R30 | Weather, horoscope and service items count as events | `cluster.py`, `classify.py` | 1,127 events (5.2%). | Tag them as service content and leave them out of comparisons. | **2** |
| R31 | Some events last up to 10 days | `cluster.py` | 3,305 events exceed 48 hours; the longest is 240. Links chain from one day to the next. | Cap the total span, or present long ones as a “story” with chapters. | **3** |
| R32 | Section accuracy is probably overstated | `pipeline/capraz_pipeline/classify.py` | Training labels come from an earlier classifier, the outlet's name is an input, and random folds place near-identical stories on both sides. | Split folds by event and by outlet; test on human labels. | **3** |
| R33 | The duplicate counter grows on every run | `pipeline/capraz_pipeline/ingest.py:79-82` | The daily run re-reads everything and adds the totals again, hence “6.5 million duplicates”. | Store totals per run, or overwrite them. | **1** |
| R34 | Every daily run re-reads the full history | `ingest.py`, `cluster.py` | Cost grows with the archive. TF-IDF is refitted daily too, which moves borderline events and breaks ids. | Process new days only; freeze the vocabulary and assignments of closed months. | **4** |
| R35 | 16 of 72 feeds yield nothing | collector configuration | gercekgundem, tv100, internethaber, ekonomim, odatv, dunya, f5haber, artigercek, instacp, gazetelerdebugun, turkgun, nowhaber, szctv, mezopotamya, sendika, medyascope. Several are opposition or minority-press outlets, so the gap adds bias. | Record the reason for each. Fix, replace or officially drop them, and list them publicly. Do not work around blocks. | **3** |

### Nice-to-Haves

None.

### Files Reviewed

| File | Role | Risk |
|---|---|---|
| `scraper/extract.py` | Page parsing | High: encoding |
| `pipeline/capraz_pipeline/ingest.py` | Cleaning, de-duplication | Medium |
| `pipeline/capraz_pipeline/cluster.py` | Grouping into events | High: id stability |
| `pipeline/capraz_pipeline/classify.py` | Sections | Medium |
| `shared/analysis/rules.cjs` | Language rules | High: false hits |
| `pipeline/capraz_pipeline/publish_checks.py` | Release gate | High: size, ids |

### Error Path Analysis

Hard failures are handled well: a failed run stops and the last good site stays up. **Quiet** failures are not caught. Corrupted text, an outlet that returns nothing, blank validation values and dead event ids all pass every check.

### Resource Lifecycle Audit

| Resource | Created in | Cleaned up | Risk |
|---|---|---|---|
| Collected days | `backfill-data` branch | Never | Grows |
| Pipeline state | `pipeline-state` branch | Replaced by each run | Low |
| Published packs | Artifact | Never | Hits the size limit |
| Ingest counters | `_ingest.json` | Never reset | Wrong totals |

### Verdict Details

- Error Handling: PASS for hard failures, CONCERNS for quiet ones
- Concurrency Safety: PASS (no issue found)
- Resource Management: CONCERNS
- Data contract between pipeline and site: CONCERNS
- File System Safety: PASS (no issue found)

---

## 5. Structural Engineer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C2 | The artifact runs out of room around late February 2027, and the size check cannot see it | `pipeline/capraz_pipeline/publish_checks.py:27`, `scripts/final_cm.py` | Live version is 160.6 MB of a 256 MiB limit. A November-sized month adds about 58 MB. `TOTAL_MAX` is 250 MiB on the raw site, but the publish step base64-encodes it (+33%), so the real raw limit is about 188 MiB. The date is an estimate from November's volume. | Today: lower the gate to about 185 MiB raw and warn at 75%. Then: decide on retention (drop ledes from old months, or split into quarterly editions). | **4** |
| C10 | Trends over time mostly show the outlet list changing | collector outlet list, season and trend charts | Headlines per day grew from about 3,300 in September to about 12,000 in November because outlets were added mid-period (haberler and sondakika in October; haber7, t24, posta, dha, ensonhaber and memurlar in November; AA went from 2,200 to 24,114). There are gaps on 29–30 October and 15–21 December. Events per month: 2,294, 3,072, 9,620, 6,573. A reader will take this for news. | Draw every trend on a fixed panel of outlets present throughout, or as a rate per outlet. Shade the gaps and mark when outlets joined. | **3** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R19 | `app.js` is one 5,918-line file in one global scope | `site/js/app.js` | About 342 functions share names with 14,500 lines of other scripts. Any new name can silently override an old one. | Move to ES modules one page at a time, bundled at build time. | **5** |
| R36 | The scoring rules and the texts explaining them live apart | `rules.cjs`, `site/js/app.js`, `yontem.js` | Method text is typed by hand, so it drifts (see the agreement and link claims). | Generate counts and thresholds in the method text from the build. | **3** |
| R37 | Everything depends on two providers | GitHub Actions, claude.ai | An outage of either stops collection or the site; the 15–21 December gap shows the cost. | Mirror the static site to one more host; keep a second copy of the data. | **3** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N3 | The older layers never leave | `site/js` (v3, v5, v7 functions in one page) | `v3sig`, `v5Method` and `pgYontem7` run side by side. | Delete replaced versions; keep them in git history. | **3** |

### Dependency Map

```
outlets → scraper → backfill-data branch → pipeline → site packs → final_cm.py → public page
                                             ↑            ↑
                                       rules.cjs     BiasGuard results
                                             ↓
                                  site text, typed by hand   ← weak link
```

### Boundary Crossing Analysis

| Crossing | Clean? | Notes |
|---|---|---|
| Scraper → pipeline | Yes | Files by day |
| Rules → pipeline and site | Yes | One shared scorer, a good decision |
| Pipeline → site | Partly | Short, untyped keys |
| Pipeline → method text | No | Copied by hand |
| Site → public page | Partly | Size grows by a third after the size check |

### Verdict Details

- Dependency Direction: PASS
- Module Coupling: CONCERNS (`app.js`)
- Cohesion: CONCERNS
- Layer Boundaries: PASS
- Change Propagation: CONCERNS (one rule change touches code, method text and docs)

---

## 6. Repo Maintainer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C4 | The published accuracy figures are blank | `site/js/app.js:4453-4467`, `.github/workflows/daily-analysis.yml:95` | Yöntem › Veri prints “bölüm doğruluğu —, makro F1 —, kesinlik —, duyarlılık —, F1 —” because the daily run passes `--no-validate`. The page that should prove quality proves nothing, and nothing fails when it happens. | Carry the last validated figures forward with their date, or run validation weekly. Add a publish check that refuses empty validation values. | **2** |
| C7 | Republishing other outlets' text from a public repo with no licence | `NOTICE.md`, `backfill-data` branch, artifact `r-` packs | The repo is public and has no LICENSE. `NOTICE.md` itself says to resolve permissions before public redistribution. The public page and the `backfill-data` branch carry 423,400 summaries (about 288 characters each). That raises a copyright question under FSEK. I am not a lawyer; this needs one. | Now: make the repo private or stop publishing ledes. Then: get legal advice, add a LICENSE that separates code from third-party data, and keep only headline, link and derived scores public. | **4** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R19 | `app.js` is one 5,918-line file in one global scope | `site/js/app.js` | About 342 functions share names with 14,500 lines of other scripts. Any new name can silently override an old one. | Move to ES modules one page at a time, bundled at build time. | **5** |
| R38 | Repo is dominated by run output | `runs/`, `public/` | 5,403 of 6,487 tracked files are in `runs/` (61 MB); `public/` adds 59 MB. Clones and searches are slow. | Move run output to releases or a data branch. | **2** |
| R39 | The method page names an old repository | `site/js/app.js:4458` | It still says `aylinunel/caprazmanset-oct26`. | Update it, or fill it in at build time. | **1** |
| R40 | `main` is unprotected | repository settings | Anyone with write access, including an agent session, can push straight to it. | Require a pull request and passing checks. | **1** |
| R41 | One job breaks your own security rule | `.github/workflows/scraper-backfill.yml:254,315` | The `publish` job installs packages while it holds `contents: write`. The install is hash-locked, which lowers the risk, but CLAUDE.md says this never happens. | Split it into a build job and a push job, or document the exception. | **2** |
| R42 | No automatic dependency updates or code owners | `.github/` | `npm audit` is clean today, but nothing will tell you when that changes. | Add Dependabot and CODEOWNERS. | **1** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N4 | Status and handoff notes are long and partly outdated | `.10x/status.md`, `.10x/handoff.md` | The live version they name differs from the real one. | Keep one page of current state; archive the rest by date. | **1** |

### Convention Compliance Checklist

| Convention | Status | Notes |
|---|---|---|
| File placement | Pass | Clear top-level folders |
| Naming | Partly | Very short names in the site code |
| No dead code left | Partly | Older page versions remain |
| Lint | Pass | `ruff` and page lint clean |
| Pinned actions | Pass | Enforced by a test |
| No install in a job that can push | **Fail** | One job, hash-locked |
| Licence | **Fail** | None, in a public repo |
| Project notes present | Pass | Good, but long |

### Reuse Opportunities

- One chart helper instead of a size and label setup in each page.
- One “outlet counts” value instead of four calculations.

### Verdict Details

- File Organization: CONCERNS (`runs/`)
- Naming Consistency: PASS
- Import Hygiene: not applicable (no modules)
- Code Reuse: CONCERNS
- Lint Compliance: PASS

---

## 7. Production Readiness

**Verdict**: NEEDS REWORK

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C2 | The artifact runs out of room around late February 2027, and the size check cannot see it | `pipeline/capraz_pipeline/publish_checks.py:27`, `scripts/final_cm.py` | Live version is 160.6 MB of a 256 MiB limit. A November-sized month adds about 58 MB. `TOTAL_MAX` is 250 MiB on the raw site, but the publish step base64-encodes it (+33%), so the real raw limit is about 188 MiB. The date is an estimate from November's volume. | Today: lower the gate to about 185 MiB raw and warn at 75%. Then: decide on retention (drop ledes from old months, or split into quarterly editions). | **4** |
| C3 | Shared event links die | `pipeline/capraz_pipeline/publish_checks.py:20`, `cluster.py`, `site/js/v7/olay.js`, `site/js/app.js:4467` | `#/olay?e=s20616`, used in your own 24 December audit, now shows “Olay bulunamadı”. 668 of the 9,230 event ids in public 8.2 (7.2%) are gone. The gate lets 2% of ids disappear per build with no record, while the method page says links do not break. | Keep an append-only `old id → new id` map when events merge or split, resolve it in the router, and show “this event was merged into…”. Correct the claim until then. | **3** |
| C4 | The published accuracy figures are blank | `site/js/app.js:4453-4467`, `.github/workflows/daily-analysis.yml:95` | Yöntem › Veri prints “bölüm doğruluğu —, makro F1 —, kesinlik —, duyarlılık —, F1 —” because the daily run passes `--no-validate`. The page that should prove quality proves nothing, and nothing fails when it happens. | Carry the last validated figures forward with their date, or run validation weekly. Add a publish check that refuses empty validation values. | **2** |
| C7 | Republishing other outlets' text from a public repo with no licence | `NOTICE.md`, `backfill-data` branch, artifact `r-` packs | The repo is public and has no LICENSE. `NOTICE.md` itself says to resolve permissions before public redistribution. The public page and the `backfill-data` branch carry 423,400 summaries (about 288 characters each). That raises a copyright question under FSEK. I am not a lawyer; this needs one. | Now: make the repo private or stop publishing ledes. Then: get legal advice, add a LICENSE that separates code from third-party data, and keep only headline, link and derived scores public. | **4** |
| C8 | Personal data is public, with no route to complain or correct | `pipeline/capraz_pipeline/privacy.py`, `docs/architecture/SECURITY.md` (D1) | Only national ID numbers are masked. The published summaries also hold 820 mentions of parties to legal cases, 248 land-parcel references, 42 e-mail addresses and 7 mobile numbers (counts only; I did not copy any). The site characterises named people and outlets but gives no contact address. KVKK exposure. | Mask e-mail and phone patterns (easy) and add a contact and correction address to the footer (`turkish-layer.js` already has an appeal form adapter, but its `correctionEndpoint` is empty). Then skip official notices (`resmî ilan`, icra) and write a removal procedure. | **3** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R35 | 16 of 72 feeds yield nothing | collector configuration | gercekgundem, tv100, internethaber, ekonomim, odatv, dunya, f5haber, artigercek, instacp, gazetelerdebugun, turkgun, nowhaber, szctv, mezopotamya, sendika, medyascope. Several are opposition or minority-press outlets, so the gap adds bias. | Record the reason for each. Fix, replace or officially drop them, and list them publicly. Do not work around blocks. | **3** |
| R37 | Everything depends on two providers | GitHub Actions, claude.ai | An outage of either stops collection or the site; the 15–21 December gap shows the cost. | Mirror the static site to one more host; keep a second copy of the data. | **3** |
| R40 | `main` is unprotected | repository settings | Anyone with write access, including an agent session, can push straight to it. | Require a pull request and passing checks. | **1** |
| R41 | One job breaks your own security rule | `.github/workflows/scraper-backfill.yml:254,315` | The `publish` job installs packages while it holds `contents: write`. The install is hash-locked, which lowers the risk, but CLAUDE.md says this never happens. | Split it into a build job and a push job, or document the exception. | **2** |
| R43 | Refreshing the public site is a manual, multi-step job | `scripts/final_cm.py`, runbook | The page goes stale whenever nobody runs it, and a mid-publish failure can leave versions mixed. | Script it end to end with a final comparison against the build; show “data up to …” prominently. | **3** |
| R44 | Collection runs about twice a day, not four times | collector workflow | The schedule is every 6 hours and already avoids the full hour, but GitHub still delays or skips runs, so short-lived headlines are missed. | Trigger it from an outside scheduler as well, and alert when the last success is over 9 hours old. | **2** |
| R45 | Alerts cannot fire when the platform is down | workflows | Failure notices are created by the same system that fails. | Use an outside heartbeat monitor. | **1** |
| R46 | Resolved failures stay open | issues 37 and 42 | Runs pass again but both issues are still open, so real alerts will be ignored. | Close the issue automatically on the next success. | **1** |
| R47 | No download timeout | `site/js/loader.js:35` | On a stalled connection the page loads forever. | Abort after 20–30 s and offer “retry”. | **1** |
| R48 | No content security policy; Google sees every visitor | `site/head.html` | Fonts load from fonts.googleapis.com, which receives the reader's IP address (S4, S5 in SECURITY.md). | Host the fonts yourself, then add a CSP meta tag. | **2** |

### Nice-to-Haves

None.

### Failure Mode Analysis

| Scenario | What fails | User impact | Recovery | Handled? |
|---|---|---|---|---|
| GitHub outage | Collection and analysis | Permanent gap in the data | Runbook | Partly |
| An outlet changes its page | That outlet goes silent | Looks like editorial silence | Manual | No |
| Wrong character set | Text is corrupted | Unreadable headlines | None | No |
| Artifact reaches 256 MiB | Publishing | Site stops updating | None planned | No |
| Event merged or renumbered | Shared link | “Olay bulunamadı” | None | No |
| Failed analysis run | That day's update | Yesterday's data stays | Next run | Yes |
| Legal demand to remove text | — | — | No contact, no procedure | No |

### Environment Checklist

| Concern | Test | Live | Gap? |
|---|---|---|---|
| Data size | Raw packs | Base64, a third larger | **Yes** |
| Validation | Available on request | Switched off | **Yes** |
| Network | Local | Google Fonts, claude.ai | Small |
| Build output | Assembled site | Same bytes | No |

### Verdict Details

- E2E Flow: PASS
- Error Recovery: CONCERNS
- Data Integrity: CONCERNS
- Environment Parity: CONCERNS
- Observability: CONCERNS

---

## 8. DX Engineer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

None.

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R49 | The documented checks fail on a fresh machine | `CLAUDE.md`, `site/tests/lint-page.cjs` | They stop on missing sklearn, mesa, aiohttp and the `globals` module. No install step is listed. | Add one `make setup` and one `make check`. | **1** |
| R50 | No single command runs everything | `CLAUDE.md` | Nine commands in different directories; the smoke test alone takes about 6 minutes. | `make check` in parallel, plus a quick subset under a minute. | **2** |
| R51 | Speed and accessibility are not tested in CI | `.github/workflows/checks.yml` | The 54 MB page passed every check. | Add a transfer and blocking-time limit per page, and an axe run on the main routes. | **2** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N5 | No contributor guide for people | repository root | CLAUDE.md is written for agents. | Add a one-page CONTRIBUTING.md with a data-flow picture. | **1** |

### Error Message Audit

| Scenario | Current message | Suggested message |
|---|---|---|
| Old browser | The data cannot be reached | “Your browser is too old for this page. Please update it.” |
| Event id gone | “Olay bulunamadı” | “This event was merged into: …” with a link |
| Lint without packages | `Cannot find module 'globals'` | “Run `npm ci` first.” |
| Site near the size limit | None | “Published size will be N of 256 MiB.” |

### Developer Journey

First use is slow, because packages must be found by trial and error. Daily use is good: the notes are precise, and decisions are recorded with their reasons. Power use is limited by a 6-minute browser test and by the need to understand one very large file.

### Verdict Details

- Error Quality: CONCERNS
- Defaults & Config: PASS
- Keyboard Experience: PASS (Ctrl+K)
- Discoverability: PASS
- Workflow Integration: CONCERNS

---

## 9. Performance Engineer

**Verdict**: NEEDS REWORK

### Critical Issues

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| C1 | The method page (`#/yontem`) downloads and unpacks the whole corpus | `site/js/stage.js:167`, `site/js/v7/yontem.js`, `site/js/app.js` (page method) | 54 MB transferred. Ready in 6.4 s on a fast machine and 32.6 s at 4× CPU slowdown, with 28 s blocked (longest single task 14.2 s) and about 460–490 MB of heap. Likely to crash or be killed on an ordinary phone (not tried on a real one). This is the page meant to earn trust. | Compute the few totals this page needs at build time and ship them in `core.bin`; stop requesting the `w-` and `r-` packs here. | **3** |
| C2 | The artifact runs out of room around late February 2027, and the size check cannot see it | `pipeline/capraz_pipeline/publish_checks.py:27`, `scripts/final_cm.py` | Live version is 160.6 MB of a 256 MiB limit. A November-sized month adds about 58 MB. `TOTAL_MAX` is 250 MiB on the raw site, but the publish step base64-encodes it (+33%), so the real raw limit is about 188 MiB. The date is an estimate from November's volume. | Today: lower the gate to about 185 MiB raw and warn at 75%. Then: decide on retention (drop ledes from old months, or split into quarterly editions). | **4** |

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R21 | Pages scan the whole corpus in the browser | `site/js/stage.js:167` | The code loops over up to 844,039 rows for totals that could be computed once. | Precompute at build time; keep raw rows for search only. | **3** |
| R34 | Every daily run re-reads the full history | `ingest.py`, `cluster.py` | Cost grows with the archive. TF-IDF is refitted daily too, which moves borderline events and breaks ids. | Process new days only; freeze the vocabulary and assignments of closed months. | **4** |
| R51 | Speed and accessibility are not tested in CI | `.github/workflows/checks.yml` | The 54 MB page passed every check. | Add a transfer and blocking-time limit per page, and an axe run on the main routes. | **2** |
| R52 | Kurumlar is heavy | `#/kurumlar` | 17.6 MB, 7.1 s at 4× CPU, 212 MB heap. | Precompute outlet summaries. | **3** |
| R53 | Olaylar blocks the page for 2.8 s | `#/olaylar` | 4.4 s to ready at 4× CPU, with one 2.76 s task. | Unpack in a Web Worker and render the list in pieces. | **3** |
| R54 | Home prefetches 4.3 MB | `site/js/stage.js:130` | Two seconds after home settles, the event index is fetched. Data-saver mode is respected, but slow connections are not detected. | Also skip it when `effectiveType` is not 4g, or prefetch on hover. | **1** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N6 | No offline cache | `site/js/loader.js` | Unchanged weeks may be downloaded again. | Cache packs in the browser by hash. | **3** |

### Resource Budget

Timings at 4× CPU slowdown, on a fast connection.

| Page | Data | Ready | Heap | Proposed limit |
|---|---|---|---|---|
| Home | 4.3 MB | 1.16 s | Not recorded | 2 MB, 1.5 s |
| Olaylar | Not recorded | 4.4 s | Not recorded | 5 MB, 2.5 s |
| Kurumlar | 17.6 MB | 7.1 s | 212 MB | 3 MB, 2.5 s |
| Yöntem | **54 MB** | **32.6 s** | **460–490 MB** | 1 MB, 1.5 s |

| Resource | Now | Growth |
|---|---|---|
| Artifact | 160.6 MB | About 58 MB in a busy month |
| Repo `runs/` | 61 MB | Grows with each lab run |

### Hot Path Analysis

Unpacking and joining week packs on the main thread is the bottleneck. A Web Worker would stop the freezing. Precomputed totals would remove most of the work.

### Verdict Details

- Memory Management: CONCERNS
- Network Efficiency: CONCERNS
- I/O Patterns: CONCERNS
- Startup Impact: PASS
- Long-Session Stability: CONCERNS (packs stay in memory; a long session was not tested)

---

## 10. Accessibility Engineer

**Verdict**: APPROVE WITH CHANGES

### Critical Issues

None.

### Recommendations

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| R14 | Chart text is unreadable on a phone | kurumlar, oruntu, anlati, siyaset, yontem charts | Rendered size at 390 px: anlati olay 5.4 px, dil from 5.5, yöntem veri 6.1, secim 6.5, kurumlar 6.6 (328 labels). The SVGs are simply scaled down. | Draw charts for the real container width with an 11 px minimum; show fewer labels on small screens. | **3** |
| R15 | Some colour pairs fail contrast | heatmap in Örüntüler, “Kural saptıyor” tag, Yönetim | 27 heatmap cells at 3.52:1, the tag at 4.41:1, Yönetim at 4.46:1 and 2.65:1 (4.5:1 is required). | Choose the cell's text colour from its background; darken the tag colour. | **1** |
| R51 | Speed and accessibility are not tested in CI | `.github/workflows/checks.yml` | The 54 MB page passed every check. | Add a transfer and blocking-time limit per page, and an axe run on the main routes. | **2** |
| R55 | Labels on elements that cannot carry them | `#/anlati?t=sezon` (320), oruntu dil (48), anlati olay (27) | `aria-label` on elements without a role is ignored by many screen readers, so the values are lost. | Add `role="img"`, or provide the values as text. | **2** |
| R56 | Charts have no text alternative | SVG charts | Some have `role=img` with no name; two contain focusable items inside an image. | Give every chart a name and a “show as table” option. | **3** |
| R57 | Broken table and toggle semantics | Örüntüler | `role=table` without rows; `aria-pressed` on 3 links. | Use a real `<table>`; use buttons for toggles. | **2** |
| R58 | Page structure errors | site-wide | Sub-navigation outside landmarks, two `<main>` in Yönetim, skipped heading levels on sozcuk and belediye, a scroll area on phone `#/yontem` that the keyboard cannot reach. | Fix in the page shell. | **1** |
| R59 | Very small tap targets | oruntu secim (848 of 926), kurumlar (308 of 453), siyaset (291 of 342) | Under 24 px. Most are chart points; axe itself reported 2 failures. | Enlarge the hit area; offer a list on touch screens. | **3** |

### Nice-to-Haves

| # | Issue | Where | Evidence and impact | Fix | Effort |
|---|---|---|---|---|---|
| N7 | Never tested with a screen reader or real readers | — | Automated tools find only part of the problems. | One session with an NVDA or VoiceOver user, and five ordinary readers. | **3** |

### Keyboard Navigation Walkthrough

| Step | Action | Result |
|---|---|---|
| 1 | Tab from the address bar | Skip link appears first: OK |
| 2 | Tab through the header | Logical order: OK |
| 3 | Ctrl+K | Search dialog opens with focus in the field: OK |
| 4 | Reach clickable table rows | Each row holds a real link: OK |
| 5 | Scroll the wide area on phone `#/yontem` | Not focusable: FAIL |
| 6 | Reach items inside two language charts | Focusable inside an “image”: FAIL |

### ARIA Checklist

| Element | Role | Label | Notes |
|---|---|---|---|
| Search dialog | Yes | Yes | Good |
| Season grid cells | **Missing** | Present, ignored | 320 cells |
| SVG charts | `img` | Missing on some | Add names |
| Örüntüler table | `table` | Yes | Rows missing |
| Toggle links | Link | `aria-pressed` | Should be buttons |

Low contrast that automated tools report while Örüntüler animates in is not real: with reduced motion those hits disappear on three of its views.

### Verdict Details

- Screen Reader Compatibility: CONCERNS
- Keyboard Navigation: PASS, with the exceptions above
- Focus Management: PASS
- Color Contrast: CONCERNS
- Motion Sensitivity: PASS
