#!/usr/bin/env python3
"""Backfill a date window from publisher sitemaps, feeds, and recent listings.

Sitemaps can expose archives. RSS feeds and public listings cover recent
stories. Publication dates determine which records enter the window. Results
go to the same SQLite schema and JSON Lines output as news.py.

    python backfill.py --from 2026-09-01 --to 2026-10-10 > backfill.jsonl

Requests follow the publisher's robots policy and are spaced by --delay.
The run is resumable: URLs already in the database are skipped.
"""
from __future__ import annotations

import argparse
import asyncio
import json
from collections import Counter, deque
import logging
import re
import sys
import time
from datetime import date as Date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode, urljoin, urlsplit, urlunsplit

import aiohttp
from lxml import etree

import news
from extract import MONTHS_TR
from news import parse_sitemap
from status_summary import UNFINISHED

LOG = logging.getLogger("backfill")
TURKEY_TIME = news.TURKEY_TIME
T24_LISTING_PAGES = 10
EMPTY_PAGE_TRIES = 3  # fetches of a page that shows no story (bot challenge, soft 404) before it is skipped for good
RECENT_LISTING_LINKS = 60
# Internet Archive fallback for publishers that refuse our client or expose no archive.
WAYBACK_HOST = "web.archive.org"
WAYBACK_DELAY = 1.0  # seconds between request starts to the archive, shared by all publishers
# shortcut: at most WAYBACK_LIMIT captures per publisher and day (sorted by URL); a busy publisher's day is
# sampled, not exhausted. Add showResumeKey pagination if every story of such a day is needed.
WAYBACK_LIMIT = 300
WAYBACK_TIMEOUT = 60  # CDX index queries took over 20 s in the first live run
WAYBACK_BELOW = 10  # ask the archive for each day on which the publisher's own routes yield fewer URLs
OLDER_STOP = 300  # undated stories in a row older than the window: the rest of a newest-first archive is older still
COMMON_MAPS = ("/sitemap.xml", "/sitemap_index.xml", "/sitemap/index.xml", "/sitemaps/sitemap.xml",
               "/sitemap-index.xml", "/news-sitemap.xml", "/sitemap_news.xml",
               # Google News maps used by fundus for Habertürk and NTV.
               "/sitemap_google_news.xml", "/sitemaps/news-sitemap.xml")
# Child sitemaps that never list news articles.
# (?-i:...) keeps the word end case-sensitive, so camelCase names ("tagsSiteMap") still end the word.
SKIP_MAP = re.compile(r"(?:image|video|galler(?:y|ies)|galeri|foto|tags?(?-i:(?![a-z]))|etiket|categor|kategori|"
                      r"terim|topic|navigation|author|person|pages(?-i:(?![a-z]))|static|schedule|program|eczane|pharmacy|"
                      r"namaz|imsakiye|citylist|hava-durumu|weather|astroloji|burc|sozluk|bilmece|sondeprem|sans-oyun|ruya|"
                      r"webstories|amp-stories)", re.I)
def skip_map(url: str, root: str = "/", skip: list[str] = ()) -> bool:
    """A sitemap that never lists this publisher's news: a tag, topic or static map, one under
    another edition's folder when the publisher is registered under a path, or one whose path
    contains an entry of the outlet's skip_sitemaps setting."""
    path = urlsplit(url).path
    if any(part in path for part in skip):
        return True
    first = path.strip("/").split("/")[0]
    other_edition = root != "/" and path.count("/") > 1 and first != root.strip("/").split("/")[0] and "sitemap" not in first
    # A map named for news stays, whatever its filter says ("news-sitemap?category=ozgun").
    return other_edition or ("news" not in path.lower() and bool(SKIP_MAP.search(path + "?" + urlsplit(url).query)))


# Article paths outside general news. Used by --news-only to spend the page
# budget on agenda, politics, economy and world coverage.
NON_NEWS_PATH = re.compile(r"/(?:spor|sport|futbol|basketbol|voleybol|magazin|yasam|life|saglik|saglikli|"
                           r"teknoloji|tekno|otomobil|oto|astroloji|burc|galeri|foto|video|yemek|tarif|kadin|"
                           r"seyahat|turizm|emlak|moda|unluler|dizi|tv-rehberi|ruya|bilmece|sans-oyun|"
                           r"hava-durumu|namaz|eczane|ilan|resmi-ilan|webtv|podcast)(?:/|-|$)", re.I)


def story_number(url: str) -> int:
    """The number a story URL ends with (haber-...-20552314/), which grows over time; 0 without one."""
    m = re.search(r"(\d+)(?:-haberi)?(?:\.html?)?/?$", urlsplit(url).path)
    return int(m.group(1)) if m else 0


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
    # Monthly archive names: sitemap_post_202612.xml (Habertürk), 12-2026.xml.gz (Onedio).
    for y, mo in re.findall(r"(?<!\d)(20\d\d)(0[1-9]|1[0-2])(?!\d)", s):
        months.add((int(y), int(mo)))
    for mo, y in re.findall(r"(?<!\d)(0?[1-9]|1[0-2])[-_](20\d\d)(?!\d)", s):
        months.add((int(y), int(mo)))
    # Year-letter names: sitemap-posts-y2023-m3 (SZC TV).
    for y, mo in re.findall(r"(?<![a-z\d])y(20\d\d)-m(0?[1-9]|1[0-2])(?!\d)", s):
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
        dt = dt.astimezone(TURKEY_TIME)
    return dt.date()


def t24_listing(body: bytes, base: str) -> list[dict]:
    """Read the dated story cards in T24's public Son Dakika listing."""
    entries = []
    for card in news.document(body).find_class("aramakartalanimobilcard"):
        published = news.date(" ".join(node.text_content() for node in card.find_class("aramakartalanimobilcardtarih")))
        for link in card.xpath('.//a[@href]'):
            try:
                url = news.canonical(link.get("href"), base)
            except ValueError:
                continue
            title = news.clean(link.text_content())
            if published and title and news.same_site(url, base) and re.search(r",[0-9]+/?$", urlsplit(url).path):
                entries.append({"loc": url, "lastmod": "", "published": published, "title": title, "method": "listing"})
                break
    return entries


class Backfill(news.Collector):
    def __init__(self, args):
        super().__init__(args)
        self.max_bytes = 40 * 1024 * 1024  # monthly archive sitemaps can be large
        self.start, self.end = args.start, args.end
        self.months = month_span(self.start, self.end)
        self.request_delays = {WAYBACK_HOST: WAYBACK_DELAY}
        self.host_timeouts = {WAYBACK_HOST: WAYBACK_TIMEOUT}
        # Read-only now: rows from older runs, which only knew their own window.
        self.db.execute("""CREATE TABLE IF NOT EXISTS backfill_checked (
            source TEXT, url TEXT, start TEXT, end TEXT,
            PRIMARY KEY(source, url, start, end))""")
        # A checked page's publication day ('' for a page with no story), valid for every window.
        # A page with no story may be a bot challenge or a soft 404, so it is fetched again on a
        # later day (tries, checked), up to EMPTY_PAGE_TRIES times in all.
        self.db.execute("""CREATE TABLE IF NOT EXISTS backfill_pages (
            source TEXT, url TEXT, day TEXT, PRIMARY KEY(source, url))""")
        if "tries" not in {row[1] for row in self.db.execute("PRAGMA table_info(backfill_pages)")}:
            # Old rows do not record whether a page was an Internet Archive capture, so existing empty
            # rows (captures included) start at 0 tries: each is refetched at most EMPTY_PAGE_TRIES times.
            self.db.execute("ALTER TABLE backfill_pages ADD COLUMN tries INTEGER NOT NULL DEFAULT 0")
            self.db.execute("ALTER TABLE backfill_pages ADD COLUMN checked TEXT NOT NULL DEFAULT ''")

    def mark_checked(self, source, url, day=None, tries=1):
        with self.db:  # the first day seen wins; a page with no story counts one more try
            self.db.execute("""INSERT INTO backfill_pages VALUES (?, ?, ?, ?, ?) ON CONFLICT(source, url)
                DO UPDATE SET day=excluded.day, tries=tries + excluded.tries, checked=excluded.checked WHERE day=''""",
                            (source, url, str(day) if day else "", tries, news.now()[:10]))

    async def run(self, sources):
        code = await super().run(sources)
        statuses = json.loads(self.args.status.read_text())["sources"]
        if not any(s["found"] for s in statuses):
            return 2  # nothing from any publisher is an outage, not a partial run
        return 3 if any(s["status"] in UNFINISHED for s in statuses) else code

    def in_window(self, day: Date | None) -> bool:
        return day is not None and self.start <= day <= self.end

    def stale_child(self, entry: dict) -> bool:
        """A child sitemap last modified before the window (minus --lastmod-slack days) cannot
        list a story published inside it. Only used when its URL names no date."""
        lastmod = parse_day(entry["lastmod"])
        slack = timedelta(days=getattr(self.args, "lastmod_slack", 3))
        return lastmod is not None and lastmod < self.start - slack

    def child_relevant(self, entry: dict, root: str = "/", skip: list[str] = ()) -> bool | None:
        """True: names a month in the window. False: names only other months, another
        edition of a shared host (dw.com/de/… for dw.com/tr) or is clearly not news.
        None: no date information."""
        if skip_map(entry["loc"], root, skip):
            return False
        months, days = url_dates(entry["loc"])
        if days:
            return any(self.in_window(d) for d in days)
        if months:
            return bool(months & self.months)
        return None

    async def recent_candidates(self, source, get, status):
        """A bounded fallback when the publisher's feeds and sitemaps yielded no candidates."""
        candidates = {}
        t24 = source["slug"] == "t24"
        if t24:
            listing = urljoin(source["url"], "/son-dakika")
            listings = [listing, *(f"{listing}?page={n}" for n in range(2, T24_LISTING_PAGES + 1))]
        else:
            listings = source.get("recent_pages") or [source["url"]]
        for listing in listings:
            result = await get(listing, required=False)
            if not result:
                continue
            try:
                if t24:
                    entries = t24_listing(*result)
                else:
                    entries = [{"loc": url, "lastmod": "", "published": "", "title": "", "method": "listing"}
                               for url in news.page_candidates(*result, RECENT_LISTING_LINKS)]
            except (etree.Error, ValueError) as exc:
                status["errors"].append({"url": listing, "error": f"{type(exc).__name__}: {exc}"[:300]})
                continue
            if entries:
                status["listing_pages"] += 1
            for entry in entries:
                if not entry["published"] or self.in_window(parse_day(entry["published"])):
                    candidates.setdefault(entry["loc"], entry)
        return candidates

    async def wayback_candidates(self, source, get, status, days):
        """Pages the Internet Archive captured on the given days, read without contacting the publisher."""
        site = urlsplit(source["url"])
        host, prefix = site.hostname.removeprefix("www."), site.path.rstrip("/")
        candidates, failures = {}, 0
        for day in days:
            # One small query per day: a whole-window query times out and truncates by URL, not by date.
            query = urlencode([("url", host + (prefix or "/")), ("matchType", "prefix"),
                               ("from", f"{day:%Y%m%d}"), ("to", f"{day:%Y%m%d}"), ("output", "json"),
                               ("fl", "timestamp,original"), ("filter", "statuscode:200"),
                               ("filter", "mimetype:text/html"), ("collapse", "urlkey"), ("limit", WAYBACK_LIMIT)])
            cdx = f"https://{WAYBACK_HOST}/cdx/search/cdx?{query}"
            result = await get(cdx, required=False, archive=True)
            if not result:
                failures += 1
                if failures >= 3:  # the archive is down or refusing us: stop asking
                    break
                continue
            failures = 0
            try:
                rows = json.loads(result[0])[1:] if result[0].strip() else []  # first row names the fields
                for stamp, original in rows:
                    if not stamp.isdigit():
                        continue
                    try:
                        url = news.canonical(original)
                    except ValueError:
                        continue
                    parts = urlsplit(url)
                    if parts.hostname.removeprefix("www.") == host:
                        # Captures mix http, www and :80 spellings: store the registry's own form.
                        url = urlunsplit((site.scheme, site.netloc, parts.path, parts.query, ""))
                    if news.story_url(url, source["url"]) and parts.path.startswith(prefix):
                        # The capture day stands in for lastmod so --per-day spreads fetches over the window.
                        candidates.setdefault(url, {"loc": url, "lastmod": str(day), "published": "", "title": "",
                                                    "method": "wayback",
                                                    "archive": f"https://{WAYBACK_HOST}/web/{stamp}id_/{original}"})
            except (ValueError, TypeError, AttributeError) as exc:
                status["errors"].append({"url": cdx, "error": f"{type(exc).__name__}: {exc}"[:300]})
        return candidates

    async def collect(self, session, source):
        started = time.monotonic()
        status = {"source": source["slug"], "name": source["name"], "url": source["url"],
                  "checked_at": news.now(), "status": news.NO_ARTICLES, "window": [str(self.start), str(self.end)],
                  "sitemaps": 0, "candidates": 0, "found": 0, "new": 0, "requests": 0, "skipped_robots": 0,
                  "out_of_window": 0, "unparsed": 0, "section_skipped": 0, "sitemaps_pruned": 0,
                  "feeds": 0, "listing_pages": 0, "listing_candidates": 0, "wayback_candidates": 0,
                  "methods": [], "errors": []}

        incomplete = False
        refused = False  # the publisher's own robots.txt answered 403 on every try: a block, not unfinished work
        gone = set()  # pages with a permanent answer (404/410, off-site): a rerun cannot finish them
        own_origin = "{0.scheme}://{0.netloc}".format(urlsplit(source["url"]))
        map_failed = False  # an advertised sitemap failed: only unfinished if nothing was found either
        roots = []
        reported = set()

        async def policy_for(url):
            nonlocal incomplete, refused
            policy, sitemaps, error = await self.robots(session, url)
            origin = urlsplit(url).scheme + "://" + urlsplit(url).netloc
            if origin not in reported:  # report each origin once per publisher
                reported.add(origin)
                roots.extend(sitemaps)
                if error:
                    # A robots failure blocks that origin, rather than silently allowing it; only the
                    # publisher's own origin leaves the run unfinished (not an image or media host).
                    incomplete |= origin == own_origin
                    refused |= origin == own_origin and error.startswith("ClientResponseError: 403")
                    status["errors"].append({"url": origin + "/robots.txt", "error": error})
            return policy

        async def get(url, required=True, archive=False):
            nonlocal incomplete
            raw = url
            try:
                url = news.canonical(url)
                if archive:  # Internet Archive copy: no request reaches the publisher
                    status["requests"] += 1
                    return await self.fetch(session, url)
                if not news.same_site(url, source["url"]):
                    raise ValueError("Cross-publisher request")
                policy = await policy_for(url)
                if policy is None:
                    return None
                if not policy.can_fetch(news.USER_AGENT, url):
                    status["skipped_robots"] += 1
                    incomplete |= required
                    return None
                status["requests"] += 1
                return await self.fetch(session, url)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError, etree.Error) as exc:
                status["errors"].append({"url": url, "error": f"{type(exc).__name__}: {exc}"[:300]})
                if isinstance(exc, ValueError) or getattr(exc, "status", None) in (404, 410):
                    gone.update((raw, url))
                else:
                    incomplete |= required
                return None

        try:
            async with asyncio.timeout(self.args.site_timeout):
                # Load robots and its advertised roots before guessing common paths.
                # A robots failure blocks that origin, rather than silently allowing it.
                await policy_for(source["url"])
                # Sitemaps verified for this publisher (registry "sitemaps") are read like advertised ones.
                roots += source.get("sitemaps", [])
                advertised = set(roots)
                roots += [urljoin(source["url"], p) for p in COMMON_MAPS]
                queue, visited, candidates = deque(), set(), {}
                edition = urlsplit(source["url"]).path.rstrip("/") + "/"
                for url in dict.fromkeys(roots):
                    if url not in source.get("sitemaps", []) and skip_map(url, edition, source.get("skip_sitemaps", [])):
                        continue
                    try:
                        queue.append((news.canonical(url), False, url in advertised))
                    except ValueError:
                        pass
                async def read_map(item):
                    nonlocal map_failed
                    url, scoped, required = item
                    result = await get(url, required=False)
                    if not result:
                        map_failed |= required
                        return item, None, []
                    try:
                        kind, entries = parse_sitemap(*result)
                    except (etree.Error, ValueError, OSError, EOFError) as exc:
                        status["errors"].append({"url": url, "error": str(exc)[:300]})
                        map_failed |= required
                        return item, None, []
                    return item, kind, entries

                while queue and len(visited) < self.args.max_sitemaps:
                    batch = []
                    while queue and len(batch) < self.site_concurrency and len(visited) < self.args.max_sitemaps:
                        item = queue.popleft()
                        url = item[0]
                        if url in visited or not news.same_site(url, source["url"]):
                            continue
                        visited.add(url)
                        batch.append(item)
                    async with news.aclosing(news.bounded_map(read_map, batch, self.site_concurrency)) as results:
                        async for (url, scoped, required), kind, entries in results:
                            if kind is None:
                                continue
                            if not kind:
                                map_failed |= required
                                if required:
                                    status["errors"].append({"url": url, "error": "Advertised sitemap could not be read as a sitemap index or URL set"})
                                continue
                            status["sitemaps"] += 1
                            if kind == "index":
                                children, stale = [], []
                                prune = getattr(self.args, "prune_sitemaps", True)
                                for entry in entries:
                                    rel = self.child_relevant(entry, edition, source.get("skip_sitemaps", []))
                                    if rel is False:
                                        continue
                                    child = (entry["loc"], scoped or rel is True, True)
                                    (stale if prune and rel is None and self.stale_child(entry) else children).append(child)
                                # An index whose every child looks stale is more likely to carry
                                # wrong lastmod values than to be empty: visit them all then.
                                if children:
                                    status["sitemaps_pruned"] += len(stale)
                                else:
                                    children = stale
                                # Which end of a numbered, undated archive is new is unknown: read from both, last page first,
                                # so --max-sitemaps cannot spend a run on the oldest years.
                                if not any(entry["lastmod"] for entry in entries):
                                    children = [c for pair in zip(reversed(children), children, strict=True) for c in pair][:len(children)]
                                # Prioritize dated archives, but always visit undated children too.
                                children.sort(key=lambda item: not item[1])
                                queue.extend(children)
                                continue
                            for entry in entries:
                                published = parse_day(entry["published"])
                                lastmod = parse_day(entry["lastmod"])
                                # lastmod is an edit date, never a publication date or upper bound.
                                # URLs may name an event date: only publication metadata decides inclusion.
                                if published:
                                    keep = self.in_window(published)
                                elif lastmod:
                                    keep = lastmod >= self.start
                                else:  # undated: archive pages, unless --dated-only drops them (a new story carries a date)
                                    keep = not getattr(self.args, "dated_only", False) or any(map(self.in_window, url_dates(entry["loc"])[1]))
                                if keep:
                                    previous = candidates.get(entry["loc"])
                                    if previous is None or (entry["published"] and not previous["published"]):
                                        candidates[entry["loc"]] = entry
                                else:
                                    status["out_of_window"] += 1
                if any(item[0] not in visited for item in queue):
                    # shortcut: a --dated-only (recent) run treats the cap as a note, because 2-4x the cap found
                    # about 1 more story each on 3 outlets (19 Dec 2026); upgrade if recent runs miss stories.
                    incomplete |= not getattr(self.args, "dated_only", False)
                    status["errors"].append({"error": "--max-sitemaps reached; raise it to traverse remaining archives"})
                # Publisher feeds hold only recent items, but for an outlet without a news sitemap they
                # are the only route; they go through the same robots check as everything else.
                for feed in source.get("feeds", []):
                    result = await get(feed, required=False)
                    if not result:
                        continue
                    try:
                        items = news.parse_feed(result[0], source, result[1])
                    except (etree.Error, ValueError) as exc:
                        status["errors"].append({"url": feed, "error": f"{type(exc).__name__}: {exc}"[:300]})
                        continue
                    if not items:
                        status["errors"].append({"url": feed, "error": "No recognizable publisher stories in feed"})
                        continue
                    status["feeds"] += 1
                    for item in items:
                        if not self.in_window(parse_day(item.published_at)):
                            status["out_of_window"] += 1
                            continue
                        entry = candidates.setdefault(item.url, {"loc": item.url, "lastmod": "", "title": item.title,
                                                                 "published": item.published_at, "method": "rss"})
                        entry["summary"] = entry.get("summary") or item.summary  # sitemaps carry no lede
                def filter_sections(entries):
                    # A source registered under a path (bbc.com/turkce) shares its host with other editions.
                    root = urlsplit(source["url"]).path.rstrip("/") + "/"
                    # A registry story_path replaces the path rule: NOW Haber's stories sit outside /now-haber.
                    story_path = re.compile(source["story_path"]) if source.get("story_path") else None
                    news_only = getattr(self.args, "news_only", False)
                    kept = {url: entry for url, entry in entries.items()
                            if (story_path.search(urlsplit(url).path) if story_path
                                else (urlsplit(url).path + "/").startswith(root))
                            and not news.service_page(urlsplit(url).path)
                            and not (news_only and NON_NEWS_PATH.search(urlsplit(url).path))}
                    status["section_skipped"] += len(entries) - len(kept)
                    return kept

                candidates = filter_sections(candidates)
                today = datetime.now(TURKEY_TIME).date()
                if not candidates and self.start <= today and self.end >= today - timedelta(days=2):
                    listings = await self.recent_candidates(source, get, status)
                    candidates = filter_sections(listings)
                    status["listing_candidates"] = len(candidates)
                home_policy = await policy_for(source["url"])
                # Last resort. Unreadable robots.txt (None) does not stop it: only the archive is asked.
                # Days the publisher's own routes barely cover (rolling sitemaps and feeds hold recent items only).
                dated = Counter(parse_day(e["published"]) or parse_day(e["lastmod"]) for e in candidates.values())
                days = [self.start + timedelta(days=i) for i in range((self.end - self.start).days + 1)]
                thin = [d for d in days if dated[d] < WAYBACK_BELOW]
                if len(candidates) >= WAYBACK_BELOW and set(dated) == {None}:
                    thin = []  # undated sitemaps: coverage per day is unknown, trust the publisher's own list
                if getattr(self.args, "wayback", False) and thin and (
                        home_policy is None or home_policy.can_fetch(news.USER_AGENT, source["url"])):
                    archived = filter_sections(await self.wayback_candidates(source, get, status, thin))
                    status["wayback_candidates"] = len(archived)
                    candidates = {**archived, **candidates}
                status["candidates"] = len(candidates)
                per_day = getattr(self.args, "per_day", 0) or 0
                counts = dict.fromkeys(days, 0)
                if per_day:
                    for (stamp,) in self.db.execute("SELECT published_at FROM articles WHERE source=?", (source["slug"],)):
                        day = parse_day(stamp)
                        if day in counts:
                            counts[day] += 1

                # Compute date hints once per candidate, rather than reparsing
                # publication dates and URL dates in every sort and quota check.
                hints = {}
                for url, entry in candidates.items():
                    published = parse_day(entry["published"])
                    if self.in_window(published):
                        hints[url] = (0, published)
                        continue
                    url_day = next((d for d in sorted(url_dates(url)[1]) if self.in_window(d)), None)
                    lastmod = parse_day(entry["lastmod"])
                    hints[url] = ((1, url_day) if url_day else
                                  (2, lastmod) if self.in_window(lastmod) else (3, None))
                # Undated stories newest first (highest number), so a time limit cuts the oldest ones.
                ordered = sorted(candidates.items(), key=lambda item: (
                    hints[item[0]][0], -story_number(item[0]) if hints[item[0]][0] == 3 else 0))
                if per_day:
                    # Round-robin across days so a capped run covers the whole window evenly
                    # instead of filling the first days and timing out on the rest.
                    rank, by_day = {}, {}
                    for url, entry in ordered:
                        day = hints[url][1]
                        rank[url] = (by_day.get(day, 0), 0 if day else 1)
                        by_day[day] = by_day.get(day, 0) + 1
                    ordered.sort(key=lambda item: (rank[item[0]][1], rank[item[0]][0], hints[item[0]][0]))

                saved = {row[0] for row in self.db.execute("SELECT url FROM articles WHERE source=?", (source["slug"],))}
                today = news.now()[:10]
                checked = {url for url, day, tries, last in self.db.execute(
                    "SELECT url, day, tries, checked FROM backfill_pages WHERE source=?", (source["slug"],))
                    if (not self.in_window(Date.fromisoformat(day)) if day
                        else tries >= EMPTY_PAGE_TRIES or last == today)}
                checked |= {row[0] for row in self.db.execute(
                    "SELECT url FROM backfill_checked WHERE source=? AND start=? AND end=?",
                    (source["slug"], str(self.start), str(self.end)))}

                attempted = 0
                page_limit = False
                older = Counter()  # undated stories in a row before the window, per number length (one id sequence each)
                # Quota runs fetch concurrently but reserve a day's slot before each request,
                # so filled days are never overfetched (in-flight requests count against the cap).
                pending = dict.fromkeys(days, 0)
                full_days = 0

                async def check_page(item):
                    url, entry = item
                    if per_day:
                        if full_days == len(days):
                            return
                        day = hints[url][1]
                        if day is not None and url not in saved and counts[day] + pending[day] >= per_day:
                            return
                        if day is not None and url not in saved and url not in checked:
                            pending[day] += 1
                            try:
                                return await check_one(url, entry)
                            finally:
                                pending[day] -= 1
                    return await check_one(url, entry)

                async def check_one(url, entry):
                    nonlocal attempted, incomplete, page_limit, full_days
                    if url in saved:
                        status["found"] += 1
                        return
                    if url in checked or page_limit:
                        return
                    digits = len(str(number)) if hints[url][0] == 3 and (number := story_number(url)) else 0
                    if older[digits] >= OLDER_STOP:
                        return
                    # Robots also applies when metadata means no page request is needed.
                    policy = await policy_for(url)
                    wayback = entry.get("method") == "wayback"
                    if policy is None and not wayback:
                        return
                    if policy is not None and not policy.can_fetch(news.USER_AGENT, url):
                        status["skipped_robots"] += 1
                        return
                    if attempted >= self.args.max_pages:
                        incomplete = True
                        if not page_limit:
                            status["errors"].append({"error": "--max-pages reached; rerun to resume"})
                        page_limit = True
                        return
                    attempted += 1
                    fetched = False
                    if entry["title"] and entry["published"] and not self.args.full_text:
                        article = news.Article(source["slug"], source["name"], url, news.plain(entry["title"]),
                                               news.date(entry["published"]), summary=entry.get("summary", ""),
                                               method=entry.get("method", "sitemap"))
                    else:
                        result = await (get(entry["archive"], archive=True) if wayback else get(url))
                        fetched = result is not None
                        try:
                            article = news.parse_article(result[0], source, url) if result else None
                        except (ValueError, TypeError, etree.Error) as exc:
                            status["errors"].append({"url": url, "error": f"{type(exc).__name__}: {exc}"[:300]})
                            article, fetched = None, False  # a parser failure stays retryable
                        if article:
                            article.method = {"listing": "listing+html", "wayback": "wayback+html"}.get(
                                entry.get("method"), "sitemap+html")
                            if not article.published_at and entry["published"]:
                                article.published_at = news.date(entry["published"])
                        elif fetched and entry["title"] and entry["published"]:  # page loaded, no story: use the sitemap's own
                            article = news.Article(source["slug"], source["name"], url, news.plain(entry["title"]),
                                                   news.date(entry["published"]), summary=entry.get("summary", ""),
                                                   method=entry.get("method", "sitemap"))
                        if wayback and result and not (article and parse_day(article.published_at)):
                            # A capture never changes and many are not stories: do not refetch on resume.
                            status["unparsed"] += 1
                            self.mark_checked(source["slug"], url, tries=EMPTY_PAGE_TRIES)
                            return
                    article_day = parse_day(article.published_at) if article else None
                    if not article_day:
                        status["unparsed"] += 1
                        if fetched:  # no dated story: retried on a later day, a bounded number of times
                            self.mark_checked(source["slug"], url)
                        elif url in gone:  # never refetched
                            self.mark_checked(source["slug"], url, tries=EMPTY_PAGE_TRIES)
                        else:
                            incomplete = True
                        return
                    if digits:
                        older[digits] = older[digits] + 1 if article_day < self.start else 0
                        if older[digits] == OLDER_STOP:
                            status["errors"].append({"error": f"{OLDER_STOP} undated stories in a row were older than the window; skipped the rest"})
                    if not self.in_window(article_day):
                        status["out_of_window"] += 1
                        self.mark_checked(source["slug"], url, article_day)
                        return
                    if per_day and counts[article_day] >= per_day:
                        return
                    status["found"] += 1
                    if article.method not in status["methods"]:
                        status["methods"].append(article.method)
                    status["new"] += self.save(article)
                    # Saved articles already have durable restart deduplication.
                    # Avoid a second SQLite commit for every accepted story.
                    if per_day:
                        counts[article_day] += 1
                        if counts[article_day] == per_day:
                            full_days += 1
                # Quota runs consume candidates in order to avoid overfetching
                # filled days. Full backfills overlap bounded article requests.
                if per_day:
                    full_days = sum(counts[d] >= per_day for d in days)
                workers = self.site_concurrency
                def remaining():
                    for item in ordered:
                        if page_limit:
                            return
                        yield item
                async with news.aclosing(news.bounded_map(check_page, remaining(), workers)) as results:
                    async for _ in results:
                        if per_day and full_days == len(days):
                            break
                        # On a page limit, drain requests already inside the budget;
                        # remaining() stops scheduling more candidates.
                if per_day:
                    status["per_day"] = per_day
                    status["days_full"] = sum(counts[d] >= per_day for d in days)
                    if all(counts[d] >= per_day for d in days):
                        status["found"] = max(status["found"], sum(counts.values()))
                have = {parse_day(row[0]) for row in self.db.execute("SELECT published_at FROM articles WHERE source=?", (source["slug"],))}
                status["days_empty"] = sum(d not in have for d in days)  # "ok" only means the publisher's own lists were read
                if status["found"]:
                    status["status"] = news.OK
                incomplete |= map_failed and not status["found"]
                if incomplete and not (per_day and all(counts[d] >= per_day for d in days)):
                    status["status"] = news.REFUSED if refused and not status["found"] else news.PARTIAL
        except TimeoutError:
            status["status"] = news.PARTIAL if status["found"] else news.TIMEOUT
            status["errors"].append({"error": "Publisher time budget exceeded; rerun to resume"})
        status["seconds"] = round(time.monotonic() - started, 1)
        LOG.info("%-18s %-11s sitemaps=%d candidates=%d found=%d new=%d days_empty=%s", source["slug"], status["status"],
                 status["sitemaps"], status["candidates"], status["found"], status["new"], status.get("days_empty", "?"))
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
    p.add_argument("--per-site-concurrency", type=int, default=2, help="Concurrent requests per publisher; --delay and robots pacing still apply")
    p.add_argument("--cache-mb", type=int, default=32, help="Maximum HTTP body cache in MiB (0 disables it)")
    p.add_argument("--timeout", type=float, default=20)
    p.add_argument("--site-timeout", type=float, default=14400, help="Budget per publisher in seconds (default 4 h; rerun to resume)")
    p.add_argument("--delay", type=float, default=0.6, help="Minimum spacing between requests to one publisher")
    p.add_argument("--max-sitemaps", type=int, default=120)
    p.add_argument("--max-pages", type=int, default=30000, help="Article pages per publisher")
    p.add_argument("--lastmod-slack", type=int, default=3,
                   help="Days of slack when skipping child sitemaps last modified before the window "
                        "(story edit dates never exclude stories)")
    p.add_argument("--no-prune-sitemaps", dest="prune_sitemaps", action="store_false",
                   help="Visit every child sitemap, even ones last modified before the window")
    p.add_argument("--full-text", action="store_true", help="Read article pages even when the sitemap has titles")
    p.add_argument("--per-day", type=int, default=0,
                   help="Keep at most N stories per publisher per day, spread evenly over the window (0 = all)")
    p.add_argument("--wayback", action="store_true",
                   help="Read Internet Archive copies when a publisher's own routes yield almost nothing")
    p.add_argument("--dated-only", action="store_true",
                   help="Skip sitemap entries with no publication or edit date (for recent windows)")
    p.add_argument("--news-only", action="store_true",
                   help="Skip sport, magazine, lifestyle and other non-news sections")
    args = p.parse_args()
    if args.end < args.start:
        p.error("--to is before --from")
    if args.delay < 0 or args.cache_mb < 0 or min(args.concurrency, args.per_site_concurrency, args.timeout, args.site_timeout,
                             args.max_sitemaps, args.max_pages) <= 0 or args.lastmod_slack < 0:
        p.error("Limits and timeouts must be positive; delay and slack cannot be negative")
    args.limit, args.interval = args.max_pages, 0
    sources = news.open_on(news.load_sources(args.sources), args.start)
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
