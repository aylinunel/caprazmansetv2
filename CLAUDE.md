# Çapraz Manşet — notes for agent sessions

**First, in a fresh container:** install graphify, which the rules below and the hooks rely on:
```
command -v graphify || uv tool install graphifyy==0.9.114   # or: pip install graphifyy==0.9.114
graphify query "pipeline entry point"                       # should print nodes from graphify-out/graph.json
```
0.9.114 built the committed graph; upgrade both together.
The cloud setup script installs it and runs `graphify update .` when code changed after the graph was last committed;
modified `graphify-out/` files at session start come from that. Use them for queries; do not commit them (see the
graphify rules below).

Read these first; they replace re-discovery:
- `.10x/status.md` and `.10x/handoff.md`: where work stands and what is next.
- `docs/architecture/ARCHITECTURE.md` (system, schedules, state stores, recovery) and
  `docs/architecture/SECURITY.md` (trust boundaries, personal-data flow, open risks S1–S7).
- `docs/adr/` for decisions (0002 pipeline, 0003 daily analysis, 0004 CI hardening).
- `graphify-out/` (see below) for "where is X / what calls Y".

## Layout
`scraper/` collector (every 6 h → `backfill-data` branch) · `pipeline/` analysis (`python -m capraz_pipeline`) ·
`biasguard/` AI review · `shared/analysis/rules.cjs` scorer · `site/` page sources (`site.assemble()` builds one
`index.html` and splits the data into stages, ADR 0005; `site/vendor/` is the source of the vendored libraries) · `validation/` feedback, gates, labs
(`mesa_bias_expanded/` is a vendored lab: excluded from ruff, checksummed) · `public/` frozen 8.2 build: never edit by hand.

## Checks (all must pass before a PR)
```
cd pipeline && python -m unittest discover -s tests
python -m unittest discover -s biasguard -t .
python -m unittest discover -s validation/tests -t .
python -m unittest discover -s tests_repo -t .
cd scraper && python -m unittest
node site/tests/logic.test.cjs
ruff check --no-cache . && actionlint
# page: assemble into a scratch dir, then
node site/tests/lint-page.cjs <dir> && node site/tests/smoke.cjs <dir> <outDir>   # smoke ≈ 6 min
node site/tests/logo.cjs <dir> <outDir>   # header, footer and compare logos ≈ 35 s
node site/tests/links.cjs <dir>   # outlet pages, dead and covered links ≈ 35 s; public/ (frozen 8.2) fails it
```
To see whether a change moved a number: `node site/tests/parity.cjs <oldSite> <newSite> [route ...]`.
Some smoke branches run only for explicit routes (`#/yontem?s=kavramlar`, `#/olaylar?t=liste&f=konu`).

## Rules that are easy to miss
- Work on a branch and open a PR; merge only when the owner asks. GitHub access is REST via `gh api`
  (GraphQL is blocked); merge with `merge_method=merge` and a `sha` guard.
- GitHub Actions runs again since 22 Dec 2026 (billing fixed); the Actions API is readable and dispatchable.
  Recovering from an outage: `docs/runbooks/outage-recovery.md`.
- Every workflow `uses:` is pinned to a 40-char SHA; a job that installs packages never holds a write token
  (`tests_repo/test_ci.py` enforces both). Python installs for pushing jobs use the hash locks.
- Never print national ID numbers; report counts only. Masking lives in `pipeline/capraz_pipeline/privacy.py`.
- Scraping: robots-aware, honest user agent, no block evasion, no live network in tests.
- The claude.ai artifact to refresh is **CM_Final_v2** (slug `ea4c98cb-2c97-4b98-962d-61b2808e2503`), by the owner's standing
  decision (24 Dec 2026); Final CM (`ceeaed71-…`) is frozen: never publish to it. CM_Final_v2 is public: every publish sets
  `shared_live="public"` and `artifact_title="CM_Final_v2"`. Run `scripts/freshness.sh` before refreshing it, then build with
  `scripts/final_cm.py --title CM_Final_v2 --public <its address>` (steps in the runbook).
- CDN fallback scripts carry SRI hashes in `site/js/v7/core.js` (`CDN_SRI`); a new CDN URL needs a hash
  (`tests_repo/test_cdn_sri.py`).

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.
Install it first (top of this file). Until then the hooks in `.claude/settings.json` only print an install reminder.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep your local graph current for queries (AST-only, no API cost).
  Caveat: it re-clusters and replaces the curated community names with hub words such as "with" or "json", so do not
  commit its `graphify-out/` output. To update the committed graph, run `/graphify --update`, which re-extracts the
  changed docs and has you name the communities.
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
