# Runbook: recover from a collection outage and refresh CM_Final_v2

Use this when `scripts/freshness.sh` reports a stale branch, or the workflows have stopped (the December 2026
billing outage stopped every job from 14 to 22 Dec).

## 1. Find the cause
```
scripts/freshness.sh
gh api "repos/aylinunel/caprazmansetv2/actions/workflows/scraper-collect-recent.yml/runs?per_page=5" --jq '.workflow_runs[]|"\(.created_at) \(.conclusion) \(.id)"'
```
For a failed run, read its job annotations. "recent account payments have failed" means billing: only the owner can
fix it. Nothing inside GitHub can alert during a billing outage, because the notify job does not start either.

## 2. Backfill the gap in parallel
Use `quick` mode with one outlet per job (it collects news sections only unless `all_sections` is set). A single `full` run is serial: for six days it ran out of time with 31 of
69 outlets unfinished.
```
gh api -X POST repos/aylinunel/caprazmansetv2/actions/workflows/scraper-backfill.yml/dispatches -f ref=main \
  -f "inputs[start]=YYYY-MM-DD" -f "inputs[end]=YYYY-MM-DD" -f "inputs[mode]=quick" \
  -f "inputs[per_day]=0" -f "inputs[per_job]=1" -f "inputs[minutes]=300"
```
- Exit code 3 means some outlets are unfinished. Read `backfill_status.json` in the run's `backfill-results`
  artifact: `partial` means the outlet stopped early (time or sitemap limit) with stories left to collect; `no_articles` means it had none; `refused` means the outlet's firewall answered 403 to robots.txt on every try, so nothing was read from its own site. Backfills then look for its stories in the Internet Archive only (`--wayback`, on in every mode); an outlet that yields stories that way stays `partial`. To collect it directly, ask the publisher.
- To finish the unfinished outlets, dispatch again with `inputs[sources]=<their slugs>` and
  `inputs[resume_run]=<run id>`. Stories already saved are skipped.
- Leave out an outlet whose `candidates` count is in the hundreds of thousands (Sondakika: 821,173): it times out
  every time.

## 3. Publish the backfill
```
gh api -X POST repos/aylinunel/caprazmansetv2/actions/workflows/scraper-backfill.yml/dispatches -f ref=main \
  -f "inputs[start]=YYYY-MM-DD" -f "inputs[end]=YYYY-MM-DD" -f "inputs[mode]=publish" -f "inputs[resume_run]=<run id>"
```
This writes masked compact data to `backfill-data` (`export_compact.py` masks national ID numbers).

## 4. Run the daily analysis
```
gh api -X POST repos/aylinunel/caprazmansetv2/actions/workflows/daily-analysis.yml/dispatches -f ref=main
```
If it fails only on the volume check because the backfilled days are thin, rerun it with
`-F "inputs[skip_volume]=true"`. Every other check still runs.

## 5. Refresh CM_Final_v2
Final CM is frozen; the slug and address of CM_Final_v2 are in `CLAUDE.md` and `.10x/handoff.md`.
1. Run `scripts/freshness.sh`; both branches should be `ok`.
2. Download the run's `data` artifact (runs before 24 Dec 2026: the `data` folder of `site`) into a new, empty directory.
   If files under `data/reference/`, `validation/reference/` or `validation/turkishlab/data/` changed after that run, its `core.bin` lacks them: update it with
   `build.review_keys(Path("data/reference"))` and then `narratives.merge(core)`, as the daily run does. Leaving out `merge` puts old AI charts back. `merge` also loads the committed `lens-82.json` and `aix-82.json`: keep the run's `LENS` and `AIX` keys across it.
3. Save the artifact's `list_files` answer as `live.json`, then build from current `main`:
   ```
   python scripts/final_cm.py <data> <out> --live live.json --title CM_Final_v2 --public https://claude.ai/artifact/Vw594pb6ouqW2efggEtPEJ
   ```
   It always assembles the page from this checkout, never from the run, so newer page changes are kept. It prints
   only the files that differ from the live version, in batches that each fit one `publish_files` call (64 MiB). Send the batches in order:
   `index.html` and `start.bin.txt` come last, once the files they name are live (ADR 0005). Keep the live-only files.
   The preview images `thumb-light.png` and `thumb-dark.png` are copied from `site/thumb/`. Redraw them with
   `node scripts/make_thumb.cjs` only when the logo or the tagline changes.
   The link to share is https://aylinunel.github.io/caprazmansetv2/ (`index.html` in the repository root, GitHub Pages from `main`, `/ (root)`),
   because claude.ai shows its own card in link previews.
4. Run `node site/tests/lint-page.cjs <out>` and `node site/tests/smoke.cjs <out> <smokeDir>` (about 6 minutes), then `node site/tests/links.cjs <out>`.
5. Publish each batch with `base_version` set to the version `list_files` gave, `shared_live="public"` and
   `artifact_title="CM_Final_v2"`. If the answer is a conflict, someone else published: run `list_files` again,
   rerun step 3 against the new answer, and send only what still differs.
