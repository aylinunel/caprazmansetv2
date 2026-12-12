# Modernization review of the 10x audit (2026-12-12)

Lens: incremental change on a running system (strangler / change-on-touch), with nothing rewritten. Current runtimes
were checked against vendor support dates (see INTENT.md).

| Audit item | Verdict | Note |
|---|---|---|
| F1 unused imports / f-strings / local | **Confirm** | Behaviour-neutral. Keep vendored `mesa_bias_expanded` untouched: vendored code is updated by re-vendoring, never patched in place. |
| F2 `field` shadowing | **Confirm** | |
| F3 unused loop vars | **Confirm** (low value) | Only worth doing alongside F1 in the same lint pass. |
| F4 blind `assertRaises` | **Confirm** | Characterization tests must pin the *specific* failure, or they hide regressions. |
| F5 smoke render in CI | **Amend** | Yes, it is the only end-to-end check of the investor-facing page. Pin the Playwright version (`npm i --no-save playwright@<ver>` + `npx playwright install --with-deps chromium`) so CI does not drift. |
| F6 complexity hotspots | **Confirm defer** | Split on touch, behind the existing tests, never as a big-bang refactor. |
| F7 repo weight | **Confirm defer** | Belongs to architect plan step 0 (`data` branch). Do not rewrite history now: it would break every clone and the open PR. |
| F8 stale data-source pointers | **Confirm defer** | Change when v2 collection is switched on, not before. |
| F9 security | **Confirm** | |

## Additions from version currency
| # | Finding | Proposed action |
|---|---|---|
| M1 | CI runs Node 22, which ends support 2027-04-30 (4 months away). Newest LTS is 26 (to 2029-04-30). | Bump `node-version: 22` → `26` in `checks.yml` (2 places) once the logic and smoke tests pass on 26. |
| M2 | The scraper test matrix includes Python 3.11, which ends 2027-10-31. Every other job runs 3.12. | Matrix `['3.11','3.12']` → `['3.12','3.14']`: the runtime in use plus a current release. 3.15 is skipped until its wheels for lxml and Brotli are confirmed. |
| M3 | Actions are SHA-pinned v4 lines; their newest majors could not be checked here. | No change now; open item for the owner (check releases; Dependabot for `github-actions` would keep the pins current). |
