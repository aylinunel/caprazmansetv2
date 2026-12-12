# Code audit v2 — SDE (what was built)
Applied E1–E9 from `.10x/reviews/2026-12-12-karpathy-final.md` and `2026-12-12-ponytail-ultra.md`:
- Lint deletions.
- `field` → `key` rename in `scraper/news.py`.
- Specific `assertRaises` types in two tests.
- CI: new smoke job, Node 26; scraper test matrix 3.12/3.13.
- −211 dead CSS lines.
- −6 unused JS variables, plus the 4 comment blocks that only documented them.
- −4 template `shared/*.ts` files, listed in `seed.json` `removed_files`.

No behaviour change. Tech debt left: F6 complexity hotspots, F7 repo weight, F8 data-source pointers, M3 action pins.
