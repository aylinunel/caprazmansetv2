# Karpathy final review: agreed edit list (2026-12-12)

Inputs: the 10x audit (F1–F9) and the modernize review (amendments plus M1–M3).
Test for each edit: it traces to "optimise the code" and is verifiable by a test.

## Apply (owner approval pending)
| # | Edit | Verify |
|---|---|---|
| E1 (F1) | `ruff --fix --select F401,F541` plus delete the unused `rep =` in `pipeline/tests/test_build.py:55`, on the 12 core files only (not vendored mesa) | ruff clean on those files; all suites green |
| E2 (F2) | `scraper/news.py:159`: loop variable `field` → `key` | scraper pytest 77 pass |
| E3 (F4) | `assertRaises(Exception)` → `ProviderCallError` (`biasguard/test_news.py:86`), `ValueError` (`validation/tests/test_sim.py:36`) | both tests pass; the types were checked by running the code |
| E4 (F5) | New `site-smoke` job in `checks.yml`: Node 26, Python 3.12, `npm i --no-save playwright@1.63.0`, `npx playwright install --with-deps chromium`, assemble, `node site/tests/smoke.cjs public out`; `timeout-minutes: 20` (smoke takes ~5 min) | job green on the PR |
| E5 (M1) | `node-version: 22` → `26` in `checks.yml` | logic 78/78 and smoke ok on Node 26, run locally |
| E6 (M2) | scraper test matrix `['3.11','3.12']` → `['3.12','3.13']` | scraper tests pass on 3.13 locally; 3.12 is what the jobs run |

## Dropped
- F3 (rename unused loop variables): cosmetic churn with no behaviour or reading benefit.
- 3.14 in the matrix (modernize M2): not verifiable here; 3.13 is, and it is supported until 2029-10-31.

## Deferred (no change now)
- F6 complexity hotspots: split on touch.
- F7 repo weight: architect step 0.
- F8 data-source pointers: when v2 collection is switched on.
- M3 action pins: owner to check releases.
