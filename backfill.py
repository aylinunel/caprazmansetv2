#!/usr/bin/env python3
"""Backfill a past date window from each publisher's own sitemaps.

news.py is a live poller: RSS feeds hold only the latest items, so it cannot
reach last month. Publishers do, however, list their archive in sitemaps that
they publish for crawlers. This script walks those sitemaps for a date window,
keeps the URLs that fall inside it, and reads each article page for its title
and publication date. Results go to the same SQLite schema and JSON Lines
output as news.py, with method "sitemap" (title taken from a Google News
sitemap) or "sitemap+html" (title read from the article page).

    python backfill.py --from 2026-09-01 --to 2026-10-10 > backfill.jsonl

Only publisher-offered sitemaps and article pages are requested, robots.txt is
honoured, and requests to one publisher are spaced (--delay). The run is
resumable: URLs already in the database are skipped.
"""
from __future__ import annotations

import argparse
import asyncio
import json
import logging
import re
import sys
import time
from datetime import date as Date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import aiohttp
from lxml import etree

import news

LOG = logging.getLogger("backfill")
COMMON_MAPS = ("/sitemap.xml", "/sitemap_index.xml", "/sitemap/index.xml", "/sitemaps/sitemap.xml",
               "/sitemap-index.xml", "/news-sitemap.xml", "/sitemap_news.xml")
# Child sitemaps that never list news articles.
SKIP_MAP = re.compile(r"(?:image|video|gallery|galeri|foto|tags?(?![a-z])|etiket|categor|kategori|author|"
                      r"sitemappages|static|eczane|namaz|hava-durumu|astroloji|burc|sozluk|bilmece|"
                      r"sondeprem|sans-oyun|ruya|webstories|amp-stories)", re.I)
MONTHS_TR = {"ocak": 1, "subat": 2, "mart": 3, "nisan": 4, "mayis": 5, "haziran": 6, "temmuz": 7,
             "agustos": 8, "eylul": 9, "ekim": 10, "kasim": 11, "aralik": 12}


def month_span(start: Date, end: Date) -> set[tuple[int, int]]:
    out, d = set(), start.replace(day=1)
    while d <= end:
        out.add((d.year, d.month))
        d = (d.replace(day=28) + timedelta(days=4)).replace(day=1)
    return out


def url_dates(url: str) -> tuple[set[tuple[int, int]], set[Date]]:
    """Months and days a URL names, e.g. ?year=2026&month=9, /2026/09/15/, 2026-09, 20260915."""
    s = news.normalize(url)
    months, days = set(), set()
    m = re.search(r"year=(\d{4}).*?month=(\d{1,2})|month=(\d{1,2}).*?year=(\d{4})", s)
    if m:
        y, mo = (m.group(1), m.group(2)) if m.group(1) else (m.group(4), m.group(3))
        months.add((int(y), int(mo)))
    for y, mo, d in re.findall(r"(?<!\d)(20\d\d)[-/_.]?(0[1-9]|1[0-2])[-/_.]?(0[1-9]|[12]\d|3[01])(?!\d)", s):
        try:
            days.add(Date(int(y), int(mo), int(d)))
            months.add((int(y), int(mo)))
        except ValueError:
            pass
    for y, mo in re.findall(r"(?<!\d)(20\d\d)[-/_](0?[1-9]|1[0-2])(?![\d])", s):
        months.add((int(y), int(mo)))
    for name, mo in MONTHS_TR.items():
        for y in re.findall(rf"{name}[-_/]?(20\d\d)|(?<!\d)(20\d\d)[-_/]?{name}", s):
            year = y[0] or y[1]
            months.add((int(year), mo))
    return months, days


def parse_day(value: str | None) -> Date | None:
    stamp = news.date(value) if value else None
    if not stamp:
        return None
    try:
        dt = datetime.fromisoformat(stamp)
    except ValueError:
        return None
    if dt.tzinfo:  # publisher timestamps: judge the day in Turkey's time zone
        dt = dt.astimezone(timezone(timedelta(hours=3)))
    return dt.date()


def parse_sitemap(body: bytes, base: str) -> tuple[str, list[dict]]:
    """Return ("index"|"urlset"|"", entries) with loc, lastmod and Google News fields."""
    root = etree.fromstring(body, etree.XMLParser(resolve_entities=False, no_network=True, recover=True,
                                                  huge_tree=True))
    if root is None:
        return "", []
    kind = etree.QName(root).localname
    if kind not in {"sitemapindex", "urlset"}:
        return "", []
    tag = "sitemap" if kind == "sitemapindex" else "url"
    entries = []
    for node in root.xpath(f'./*[local-name()="{tag}"]'):
        def text(xpath):
            found = node.xpath(xpath)
            return news.clean("".join(found[0].itertext())) if found else ""
        try:
            loc = news.canonical(text('./*[local-name()="loc"]'), base)
        except ValueError:
            continue
        if not news.same_site(loc, base):
            continue
        entries.append({"loc": loc, "lastmod": text('./*[local-name()="lastmod"]'),
                        "title": text('.//*[local-name()="news"]/*[local-name()="title"]'),
                        "published": text('.//*[local-name()="news"]/*[local-name()="publication_date"]')})
    return ("index" if kind == "sitemapindex" else "urlset"), entries


def robots_sitemaps(body: bytes) -> list[str]:
    return re.findall(r"(?im)^\s*sitemap\s*:\s*(\S+)", body.decode("utf-8", "replace"))


class Backfill(news.Collector):
    def __init__(self, args):
        super().__init__(args)
        news.MAX_BYTES = 40 * 1024 * 1024  # monthly archive sitemaps can be large
        self.start, self.end = args.start, args.end
        self.months = month_span(self.start, self.end)

    def in_window(self, day: Date | None) -> bool:
        return day is not None and self.start <= day <= self.end

    def child_relevant(self, entry: dict) -> bool | None:
        """True: names a month in the window. False: names only other months or is
        clearly not news. None: no date information."""
        if SKIP_MAP.search(urlsplit(entry["loc"]).path + "?" + urlsplit(entry["loc"]).query):
            return False
        months, days = url_dates(entry["loc"])
        if days:
            return any(self.in_window(d) for d in days)
        if months:
            return bool(months & self.months)
        lastmod = parse_day(entry["lastmod"])
        if lastmod and lastmod < self.start:
            return False  # nothing in it changed since before the window began
        return None

    async def collect(self, session, source):
        started = time.monotonic()
        status = {"source": source["slug"], "name": source["name"], "url": source["url"],
                  "checked_at": news.now(), "status": "no_articles", "window": [str(self.start), str(self.end)],
                  "sitemaps": 0, "candidates": 0, "found": 0, "new": 0, "skipped_robots": 0,
                  "out_of_window": 0, "unparsed": 0, "methods": [], "errors": []}

        async def get(url):
            try:
                return await self.fetch(session, url)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, etree.Error) as exc:
                status["errors"].append({"url": url, "error": f"{type(exc).__name__}: {exc}"[:300]})
                return None

        robots = RobotFileParser()
        robots.parse([])
        try:
            async with asyncio.timeout(self.args.site_timeout):
                roots = []
                result = await get(urljoin(source["url"], "/robots.txt"))
                if result:
                    text = result[0].decode("utf-8", "replace")
                    robots.parse(text.splitlines())
                    roots += robots_sitemaps(result[0])
                roots += [urljoin(source["url"], p) for p in COMMON_MAPS]
                queue, visited, candidates = [], set(), {}
                for url in dict.fromkeys(roots):
                    try:
                        queue.append((news.canonical(url), 0, False))
                    except ValueError:
                        pass
                # Breadth-first over sitemap indexes. Dated children in the window are
                # followed; undated ones are followed only while nothing dated is found.
                undated = []
                while (queue or (undated and not candidates)) and len(visited) < self.args.max_sitemaps:
                    if not queue:
                        queue.extend(undated[:self.args.max_undated])
                        undated = undated[self.args.max_undated:]
                    url, depth, scoped = queue.pop(0)
                    if url in visited or not news.same_site(url, source["url"]):
                        continue
                    visited.add(url)
                    result = await get(url)
                    if not result:
                        continue
                    try:
                        kind, entries = parse_sitemap(*result)
                    except (etree.Error, ValueError) as exc:
                        status["errors"].append({"url": url, "error": str(exc)[:300]})
                        continue
                    if not kind:
                        continue
                    status["sitemaps"] += 1
                    if kind == "index":
                        if depth >= 3:
                            continue
                        for entry in entries:
                            rel = self.child_relevant(entry)
                            if rel:
                                queue.append((entry["loc"], depth + 1, True))
                            elif rel is None:
                                undated.append((entry["loc"], depth + 1, False))
                        continue
                    for entry in entries:
                        if not robots.can_fetch(news.USER_AGENT, entry["loc"]):
                            status["skipped_robots"] += 1
                            continue
                        published = parse_day(entry["published"])
                        _, url_days = url_dates(entry["loc"])
                        if published:
                            keep = self.in_window(published)
                        elif url_days:
                            keep = any(self.in_window(d) for d in url_days)
                        else:
                            lastmod = parse_day(entry["lastmod"])
                            # lastmod is the latest edit, never earlier than publication.
                            keep = (scoped and not (lastmod and lastmod < self.start)) or \
                                   (lastmod is not None and lastmod >= self.start and
                                    lastmod <= self.end + timedelta(days=self.args.lastmod_slack))
                        if keep:
                            candidates.setdefault(entry["loc"], entry)
                        else:
                            status["out_of_window"] += 1
                status["candidates"] = len(candidates)
                for url, entry in list(candidates.items())[:self.args.max_pages]:
                    if self.seen(source["slug"], url):
                        status["found"] += 1
                        continue
                    if entry["title"] and entry["published"] and not self.args.full_text:
                        article = news.Article(source["slug"], source["name"], url, news.plain(entry["title"]),
                                               news.date(entry["published"]), method="sitemap")
                    else:
                        result = await get(url)
                        article = news.parse_article(result[0], source, url) if result else None
                        if article:
                            article.method = "sitemap+html"
                            if not article.published_at and entry["published"]:
                                article.published_at = news.date(entry["published"])
                    if not article:
                        status["unparsed"] += 1
                        continue
                    if not self.in_window(parse_day(article.published_at)):
                        status["out_of_window"] += 1
                        continue
                    status["found"] += 1
                    if article.method not in status["methods"]:
                        status["methods"].append(article.method)
                    status["new"] += self.save(article)
                if status["found"]:
                    status["status"] = "ok"
                if len(candidates) > self.args.max_pages:
                    status["status"] = "partial"
                    status["errors"].append({"error": f"{len(candidates)} candidates; --max-pages {self.args.max_pages} reached"})
        except TimeoutError:
            status["status"] = "partial" if status["found"] else "timeout"
            status["errors"].append({"error": "Publisher time budget exceeded; rerun to resume"})
        status["seconds"] = round(time.monotonic() - started, 1)
        LOG.info("%-18s %-11s sitemaps=%d candidates=%d found=%d new=%d", source["slug"], status["status"],
                 status["sitemaps"], status["candidates"], status["found"], status["new"])
        return status


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--from", dest="start", required=True, type=Date.fromisoformat, help="First day, YYYY-MM-DD")
    p.add_argument("--to", dest="end", required=True, type=Date.fromisoformat, help="Last day, YYYY-MM-DD")
    p.add_argument("--sources", type=Path, default=Path(__file__).with_name("sources.json"))
    p.add_argument("--db", type=Path, default=Path("backfill.sqlite3"))
    p.add_argument("--status", type=Path, default=Path("backfill_status.json"))
    p.add_argument("--only", help="Comma-separated source slugs")
    p.add_argument("--concurrency", type=int, default=12)
    p.add_argument("--timeout", type=float, default=20)
    p.add_argument("--site-timeout", type=float, default=14400, help="Budget per publisher in seconds (default 4 h; rerun to resume)")
    p.add_argument("--delay", type=float, default=0.6, help="Minimum spacing between requests to one publisher")
    p.add_argument("--max-sitemaps", type=int, default=120)
    p.add_argument("--max-undated", type=int, default=6, help="Undated child sitemaps to try when no dated ones exist")
    p.add_argument("--max-pages", type=int, default=30000, help="Article pages per publisher")
    p.add_argument("--lastmod-slack", type=int, default=3, help="Days after the window a lastmod may fall")
    p.add_argument("--full-text", action="store_true", help="Read article pages even when the sitemap has titles")
    args = p.parse_args()
    if args.end < args.start:
        p.error("--to is before --from")
    args.limit, args.interval = args.max_pages, 0
    sources = news.load_sources(args.sources)
    if args.only:
        wanted = set(args.only.split(","))
        unknown = wanted - {s["slug"] for s in sources}
        if unknown:
            p.error("Unknown sources: " + ", ".join(sorted(unknown)))
        sources = [s for s in sources if s["slug"] in wanted]
    logging.basicConfig(level=logging.INFO, format="%(message)s", stream=sys.stderr)
    try:
        return asyncio.run(Backfill(args).run(sources))
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
