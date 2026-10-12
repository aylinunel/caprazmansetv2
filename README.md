# Turkish News Scraper

Small Python 3.11+ command-line collector for **every one of the 53 publishers** in the supplied workbook's **Kayıt Defteri** sheet. `sources.json` contains the complete registry and its 117 supplied RSS addresses. No sources are filtered by the workbook's previous yes/no availability labels.

Built using the [Ponytail coding workflow](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail/SKILL.md): reuse existing libraries, keep one straightforward script, and test parsing and persistence. Ponytail is an agent instruction set, not a news scraping library; it is not a runtime dependency or an installed plugin here.

## Run

Clone the repository, then:

```bash
git clone https://github.com/aylinunel/turkish-news-scraper.git
cd turkish-news-scraper
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python news.py > news.jsonl
```

On Windows, activate with `.venv\Scripts\activate`.

Poll continuously, waiting three minutes after each round:

```bash
python news.py --interval 180 >> news.jsonl
```

Read your original workbook directly, including updated registry entries:

```bash
python news.py --sources "Turk_Haber_Analizi_Kaynak_Listesi(1).xlsx" --interval 180 >> news.jsonl
```

The workbook path is relative to your current directory. It is not included in this package because the extracted registry is sufficient to run it.

For RSS feeds, also request article pages for body text:

```bash
python news.py --full-text --limit 20 --interval 180 >> news.jsonl
```

Full-text retrieval runs **when a URL is first collected**. Use a separate database if you previously collected those URLs without enrichment:

```bash
python news.py --full-text --db news_full.sqlite3 > news_full.jsonl
```

Target specific publishers or increase the number of items per round:

```bash
python news.py --only hurriyet,sozcu,t24 --limit 50 > focused.jsonl
```

## Backfill a past window

`news.py` polls live feeds, which only hold the latest items. To collect a past window, `backfill.py` walks each publisher's own sitemaps (listed in its `robots.txt`, or at common sitemap paths), keeps URLs dated inside the window, and reads each article page for its title and publication date:

```bash
python backfill.py --from 2026-09-01 --to 2026-10-10 > backfill.jsonl
```

Restrict to specific publishers with `--only`, e.g. the 29 outlets used by Çapraz Manşet:

```bash
python backfill.py --from 2026-09-01 --to 2026-10-10 \
  --only ahaber,akit,aydinlik,birgun,cnnturk,cumhuriyet,diken,ensonhaber,gercekgundem,haber7,haberler,haberturk,halktv,hurriyet,karar,milligazete,milliyet,mynet,ntv,sabah,sozcu,star,t24,takvim,trthaber,turkiyegz,tv100,yenicag,yenisafak \
  > backfill.jsonl
```

* Records go to `backfill.sqlite3` (same schema as `news.sqlite3`) and to standard output as JSON Lines. `method` is `sitemap` when a Google News sitemap supplied the title, `sitemap+html` when it was read from the article page.
* `backfill_status.json` reports, per publisher, how many sitemaps were read, how many URLs were candidates, and how many were kept, skipped by `robots.txt`, or outside the window.
* The run is **resumable**: stop it any time and run the same command again; stored URLs are skipped.
* Day boundaries use Türkiye time (UTC+3), so a story published at 00:30 on 1 September is included.
* Coverage depends on each publisher's sitemaps. Monthly or daily archive sitemaps (e.g. Sözcü's `sitemapposts?year=2026&month=9`) are followed directly. Publishers whose sitemaps are not split by date are judged by `lastmod`; a publisher whose sitemaps list only the last few days cannot be backfilled this way and shows few or no results in the status report.
* Expect a long run: large publishers publish several hundred stories a day, and requests to each publisher are spaced (`--delay`, default 0.6 s). Publishers run in parallel.

## Output

* **Standard output:** only newly observed stories, one UTF-8 JSON object per line. Redirect to a file or pipe into another program.
* **Standard error:** per-publisher progress and round totals.
* **`news.sqlite3`:** persistent article records, used to avoid duplicates across rounds and restarts. It is the authoritative retained dataset. The package contains no prepopulated database, so your first run starts fresh.
* **`source_status.json`:** atomically replaced diagnostic report for every selected publisher on every round. `ok` means the publisher returned recognizable stories; `partial` means its time budget expired after returning some stories; `no_articles`, `timeout`, and `parse_error` distinguish unsuccessful attempts. Errors from failed feed candidates remain visible even if another candidate succeeds.

Each story includes `source`, `source_name`, `url`, `title`, `published_at`, `summary`, `text`, `method`, and `fetched_at`.

Query stored articles without additional dependencies:

```python
import json
import sqlite3

with sqlite3.connect("news.sqlite3") as db:
    articles = [json.loads(row[0]) for row in db.execute(
        "SELECT payload FROM articles ORDER BY fetched_at DESC"
    )]
```

## Collection behavior

1. Try the workbook's RSS addresses, including its category feeds.
2. If none yields articles, discover feeds from the homepage and try a small set of common feed paths. A newly discovered working feed is reused during later rounds of that process.
3. If feeds still fail, inspect homepage article links. If no usable links exist, inspect a bounded number of sitemap entries. Only pages with article metadata are accepted.
4. Remove common tracking parameters and deduplicate by publisher and URL. Different publishers carrying the same story remain separate records.

Requests run concurrently across publishers, with connection reuse, per-publisher request spacing, bounded response sizes, retry handling, and conditional requests using ETag/Last-Modified when provided. An unchanged feed returning HTTP 304 reuses its cached body without emitting duplicate stories. One unavailable publisher does not stop the other publishers. Successfully parsed feeds are retained if a later feed exceeds the publisher's time budget.

The default `--limit 20` considers the latest 20 unique RSS items per publisher each round. HTML fallback inspects at most 60 homepage candidates and emits at most 20 new articles. Increase this limit for greater coverage; this is bounded live collection, not a complete historical archive or a guarantee to capture every article between polls. Sitemap entries use publisher ordering. Updates to an already collected URL are not re-emitted.

The verified Haber Global domain migration is handled centrally: `haberglobal.com.tr` becomes `haberglobal.com`. The original workbook URLs remain unchanged. See the publisher's [migration announcement](https://haberglobal.com/bilim-teknoloji/haber-global-sitesinin-yeni-web-adresi-5-kasimdan-itibaren-haberglobalcom-487468).

`published_at` is the publisher's timestamp when it can be parsed. Zoned dates become UTC; dates without a zone retain that ambiguity. Missing or invalid dates remain `null`. `fetched_at` is the collection time, never a substitute publication date. The first run may collect older items still present in a feed; there is no automatic date cutoff.

Body extraction reads available RSS content, JSON-LD `articleBody`, and semantic article paragraphs, with a selector for T24. Empty `text` means no body could be extracted; the title and summary remain usable. Paywalls, client-rendered articles, unavailable sites, and layout changes can limit coverage. No browser automation or access-control bypass is included.

## Verify

```bash
python -m unittest -v
```

The tests exercise RSS/Atom parsing, Turkish Unicode, timezone handling, feed/article discovery, URL validation, all 53 registry entries, conditional polling, restart deduplication, independent source failures, and preservation of partially fetched feed data. `VALIDATION.md` records the live checks performed for this package.

The included `live_source_status.json` is a dated verification report, not a running feed. Run `news.py` to retrieve current data. No external scheduler or deployment is required.
