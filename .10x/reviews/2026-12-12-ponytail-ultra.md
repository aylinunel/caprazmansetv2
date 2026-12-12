# Ponytail (ultra) final review: whole codebase (2026-12-12)

Scope: all 72,693 lines of code (py/js/cjs/ts/sh/yml/css/html) outside generated data, including the parts the
first audit skipped: the vendored simulator, CSS, top-level JS state, `shared/` and the validation tools.
The question asked of every part: does it need to exist?

| Area | Lines | Verdict |
|---|---|---|
| `validation/mesa_bias_expanded` (vendored simulator) | 39,727 (55 %) | **Keep.** Checksum-pinned (`SHA256SUMS.json`, `test_vendored`); the lab's cases come from it. Its CI suite (1531 tests) takes 7 s, so there is nothing to save. |
| Site JS (`app.js`, `turkish-layer.js`, `v7/*`) | 12,317 | Parsed with acorn and traced reachability from page-load code: **0 of 339 top-level functions unreachable**. 6 top-level variables are never read (7 lines). |
| `site/styles.css` | 2,720 | **93 class names never produced** by any JS, HTML or dynamic `"prefix-" +` build (cm3-*, x*, v7-intro*, mh-*, or-w*, how-*, …). Leftovers of 7.x layouts: **~390 lines (14 %)**. |
| `shared/*.ts`, `shared/_core/errors.ts` | 190 | **Template boilerplate** from a web-app scaffold (`COOKIE_NAME="webdev_app_session"`, axios timeouts, login errors). Nothing imports it. Kept alive only by `tests_repo/test_seed.py`, which requires every seeded file to still exist. |
| Python (pipeline, biasguard, scraper, validation tools) | ~11k | No unused functions. Vulture's variable hits are dataclass/JSON fields (false positives); `reference.py` helpers are a documented CLI. |
| `pipeline/.../whatsnew82.py` | 131 | One-off generator for the 8.2 "what's new" page; output committed. Keep until 8.3 replaces it. |

## Additions to the Karpathy edit list (E1–E6)
| # | Edit | Verify | Risk |
|---|---|---|---|
| E7 | Delete the CSS rules whose selectors use only the 93 dead classes (~390 lines) | smoke render + a DOM sweep collecting every class on every route, to confirm none is used at runtime | a class built in a way the static scan missed; the sweep closes this |
| E8 | Delete 6 unused top-level JS variables in `app.js`: `POLARFIT`, `MAPFILTER`, `CMPDIMS`, `BSSIDE`, `V3_RULE`, `FORMEX7` | logic + smoke | none |
| E9 | Delete the 4 boilerplate `shared/*.ts` files; record them as intentionally removed in `docs/provenance/seed.json` (`removed_files`); `test_seed` skips listed files | tests_repo | changes the provenance rule, so owner call |

Net: about −590 lines plus E1's lint deletions, with no behaviour change.
