# Code audit — caprazmansetv2 (2026-12-12)

Scope: branch `caprazmansetv2` (PR aylinunel/caprazmansetv2#1), all code outside generated data
(`public/`, `runs/`, `data/`, `graphify-out/`, `docs/`). About 70k lines: Python pipeline, BiasGuard, validation
lab, scraper; plain-JS site. The lenses were 10x-Team roles: staff engineer, QA, security, devops, SRE and DBA.

Tools: ruff (F, B, E9, PLE), vulture (≥60 %), radon cc (≥D), jscpd (≥12 lines), and a custom unused-JS-function scan.
I also measured page weight and test timing.

## Baseline (healthy)
- Duplication: 0 clones of 12+ lines across 153 JS/Python files (jscpd).
- Dead code: none in the site JS. Vulture flags only `reference.py` helpers, which are a documented CLI API, so keep them.
- Heavy charts (G6 1.4 MB, D3 280 kB) are loaded lazily on first use, with a CDN fallback.
- Tests: all suites green. CI runs pipeline, biasguard (4 modules = every test file), site logic, tests_repo, lab and mesa. The scraper has its own workflow.

## Findings

| # | Lens | File:line | Finding | Proposed action | Risk |
|---|---|---|---|---|---|
| F1 | Staff | 13 core files (list below) | 20 unused imports, 4 f-strings with no placeholders, 1 unused local (`pipeline/tests/test_build.py:55 rep`) | `ruff --fix` on core code only (not the vendored `mesa_bias_expanded`) | none |
| F2 | Staff | `scraper/news.py:159` | Loop variable `field` shadows `from dataclasses import field` (line 19) | Rename the loop variable to `key` | none |
| F3 | Staff | `pipeline/capraz_pipeline/events.py:90`, `narratives.py:57`, `scraper/backfill.py:461` | Unused loop variables (`jac`, `label`, `entry`) | Rename to `_` | none |
| F4 | QA | `biasguard/test_news.py:86`, `validation/tests/test_sim.py:36` | `assertRaises(Exception)` would also pass on an unrelated crash (a typo or AttributeError) | Assert the real types: `ProviderCallError`, `ValueError` | none |
| F5 | DevOps/QA | `.github/workflows/checks.yml` | `site/tests/smoke.cjs` (headless render of every page, the page investors see) is not in CI; only the logic tests are | Add a smoke step: install Playwright Chromium, assemble, run smoke | +~1 min CI |
| F6 | Staff | `biasguard/news.py:apply` (cc 76), `pipeline/build.py:build` (85), `scraper/extract.py:extract` (94), `pipeline/aix.py:compute` (74), `engine._normalize_review` (41) | Very high cyclomatic complexity | Do **not** refactor before the funding round. Record as debt and split only when one of them next changes for a feature | refactor risk |
| F7 | DevOps | repo | 36 MB `runs/` (3088 files), 58 MB `public/data/*.bin`, 5.7 MB stale `graphify-out/` (built from 8c6b6c08) are committed, and every rebuild adds a copy to history | Leave for now; already covered by architect plan step 0 (`data` branch / release assets) | clone size |
| F8 | SRE | `pipeline/README.md:35`, `capraz_pipeline/build.py:210` | Still point at `turkish-news-scraper`'s `backfill-data`; after v2's collector runs, new data lands in `caprazmansetv2`'s branch | Update once v2 collection is switched on (one-line doc + source note) | stale docs |
| F9 | Security | — | No secrets in history; tokens scoped to the push steps; `persist-credentials: false` everywhere | none | — |

False positives (checked and dismissed): eight `B023` loop-closure warnings in `biasguard/news.py:273-296`
and `scraper/news.py:197,295`. Each closure is called in the same iteration that defines it. The 48 `B905`
warnings (`zip()` without `strict=`) are all in vendored or test code.

F1 files: analyze.py, build.py, narratives.py, topics.py, whatsnew82.py (pipeline); biasguard/news.py;
pipeline/tests/test_build.py; scraper/test_efficiency.py; validation/biaslab/run.py, learning/__main__.py,
tests/test_media_cards.py, tests/test_snapshot.py.
