# Security architecture

Trust boundaries, the path of personal data, least-privilege CI, and the open risks with their severity.
System architecture is in [ARCHITECTURE.md](ARCHITECTURE.md). Detailed reviews are in
`.10x/reviews/2026-12-17-security-review.md` and ADR [0004](../adr/0004-ci-hardening.md).

## Threat model in brief

| | |
|---|---|
| **Assets** | integrity of the published analysis (reputation); personal data that appears in news text (national ID numbers in legal notices); the repo's write access; the owner's AI provider key |
| **Adversaries** | a compromised dependency or GitHub Action; a hostile or compromised publisher page (crafted HTML/XML); someone trying to plant or alter published findings; casual scraping of personal data from public copies |
| **Not in scope** | user accounts, payments, private user data: the site has none |
| **Worst case** | altered findings published under the project's name, or national IDs republished |

## 1. Trust boundaries

Everything to the left of a boundary is less trusted than what is to its right.

```mermaid
flowchart LR
    subgraph Z0 ["Untrusted: the internet"]
        PUB["Publisher sites<br/>HTML, XML, feeds"]
        CDN["CDNs and Google Fonts"]
    end
    subgraph Z1 ["CI runner, no write token"]
        COL["collect job<br/>parses publisher content"]
        AN["analyse job<br/>pip/npm installs from locks"]
    end
    subgraph Z2 ["CI runner, write token, no installs"]
        PUSH["push job"]
        SAVE["save-state job"]
    end
    subgraph Z3 ["Repository"]
        MAIN["main<br/>PR only (owner to enable)"]
        BD[("backfill-data")]
        PS[("pipeline-state")]
    end
    subgraph Z4 ["Owner machine"]
        BG["BiasGuard runs<br/>AI key in the owner's environment"]
        AIP["AI provider"]
    end
    subgraph Z5 ["Readers"]
        CM["Final CM artifact<br/>static page, sandboxed by claude.ai"]
        R(["Reader browser"])
    end
    PUB -->|"B1 untrusted input"| COL
    COL -->|"B2 artifact, no token"| PUSH
    AN -->|"B2 artifact"| SAVE
    PUSH --> BD
    SAVE --> PS
    BD --> AN
    BG <-->|"B3 news text out,<br/>hypotheses in"| AIP
    BG -->|"PR"| MAIN
    AN -->|"B4 checked build"| CM
    CM --> R
    CDN -.->|"B5 third-party code<br/>(fallback only)"| R
```

| Boundary | Threat (STRIDE) | Controls | Status |
|---|---|---|---|
| **B1** publisher → collector | Tampering, DoS: crafted XML, huge or slow responses | lxml with `resolve_entities=False, no_network=True` (no XXE), response cap 5 MB (40 MB for archive sitemaps), per-site timeout (900 s), stored error texts cut to 300 chars, nothing from pages is executed | in place |
| **B1** collector → publisher | Abuse of publishers | robots.txt honoured, crawl-delay respected, honest user agent `TurkishNewsCollector/1.0 (public news research)`, no block evasion | in place |
| **B2** read job → write job | Elevation: a malicious package or parser bug gains push rights | write token only in jobs that install nothing and run no scraper code; actions pinned to commit SHAs; hash-locked Python; `npm ci` from a lock | in place, test-enforced |
| **B3** BiasGuard ↔ AI provider | Information disclosure; tampering with output | key never in CI, code or logs; provider errors redacted; output validated against a JSON schema (`biasguard/schemas.py`) and the explain rules; invalid files stop `apply` (exit 2) | in place |
| **B4** build → readers | Tampering: altered findings | PR review on `main`; publish checks gate every build; AI output labelled *AI hipotezi* | branch protection **pending (owner)** |
| **B5** CDN → reader | Tampering: compromised CDN file runs in the page | local `vendor/` copy loaded first; versions pinned in URLs; Subresource Integrity (`CDN_SRI` in `site/js/v7/core.js`), so a changed file is refused | in place (S3 fixed 2026-12-17) |
| page rendering | Spoofing, XSS: publisher text in the page | text from the data is escaped with `esc()` before it is inserted (315 call sites in `app.js`) | in place |

## 2. Personal data: national ID numbers

Legal notices in Turkish news can carry 11-digit national ID numbers (T.C. kimlik). They are masked at
the first point where the project stores anything, and checked again before anything is published.

```mermaid
flowchart LR
    A["Publisher article<br/>may contain an ID"] --> B["collector DB<br/>Actions cache, 7 days,<br/>not published"]
    B --> C["export_compact.py<br/>mask_national_ids()<br/>title + summary"]
    C --> D[("backfill-data<br/>masked")]
    D --> E["pipeline ingest<br/>and build"]
    E --> F{"publish_checks<br/>privacy gate:<br/>any checksum-valid ID?"}
    F -->|"none"| G["packs → site, Final CM,<br/>BiasGuard input"]
    F -->|"found"| H["build fails:<br/>nothing saved or published"]
```

- One implementation: `pipeline/capraz_pipeline/privacy.py` (`mask_national_ids`, checksum-aware). The scraper
  loads the same file; it does not copy the regex.
- Tests: `scraper/test_export_compact.py` (synthetic checksum-valid number is masked),
  `pipeline/tests/test_privacy.py` and `test_publish_checks.py`. Reports print counts, never numbers.
- History: `backfill-data` was rewritten to one masked commit on 2026-12-17 (559 IDs removed, 0 remaining).

## 3. CI tokens

```mermaid
flowchart TB
    T["GITHUB_TOKEN<br/>default for every workflow: contents: read"]
    T --> W1["save-state<br/>contents: write"]
    T --> W2["collector push<br/>contents: write"]
    T --> W3["notify jobs<br/>issues: write"]
    W1 -->|"step-scoped auth header<br/>(checkout: persist-credentials false)"| PS[("pipeline-state")]
    W2 -->|"step-scoped auth header"| BD[("backfill-data")]
    X["No repository secrets used by CI<br/>(AI and news-API keys stay on the owner's machine)"]
```

## 4. Open risks

| ID | Risk | Severity | Owner action / fix |
|---|---|---|---|
| S1 | The old public repo `caprazmansetfinal` still has unmasked national IDs in its history | **HIGH** | make it private (owner) |
| S2 | `main` has no branch protection: a leaked token or mistake can push or force-push | MEDIUM | Settings → Branches: require PR, block force pushes and deletion (owner) |
| S3 | ~~CDN fallback scripts load without Subresource Integrity~~ | fixed | SRI hashes on all five fallbacks; `tests_repo/test_cdn_sri.py`. Note: the G6 fallback pins 5.0.51, the local copy is 5.1.1 |
| S4 | No Content-Security-Policy on the page | LOW | add a CSP meta tag once inline scripts get hashes; the claude.ai sandbox limits impact today |
| S5 | Google Fonts sees readers' IP addresses (KVKK/GDPR) | LOW | self-host the three font families |
| S6 | Unreachable objects from the old `backfill-data` history may stay on GitHub until garbage collection | LOW | ask GitHub Support to purge (optional) |
| S7 | `esc()` does not escape `'` | LOW | no single-quoted attribute takes data today; escape it anyway on the next site change |

## 5. How the controls are verified

| Control | Check |
|---|---|
| Write token only in install-free jobs | `tests_repo/test_ci.py` (daily and collector) |
| Actions pinned to SHAs | `tests_repo/test_ci.py` |
| Locks match requirements, installs use hashes | `tests_repo/test_ci.py` |
| Masking at export | `scraper/test_export_compact.py` |
| Privacy gate before publish | `pipeline/tests/test_privacy.py`, `test_publish_checks.py`; runs in every daily build |
| Invalid AI review files stop publishing | `biasguard/test_news.py` |
| Every CDN fallback has an SRI hash; hashes match the local copies | `tests_repo/test_cdn_sri.py` |
| No undefined names in the shipped page | `site/tests/lint-page.cjs` in CI |
| Dependency advisories | `npm audit` 0 findings at phase 1; re-run on each lock change |
