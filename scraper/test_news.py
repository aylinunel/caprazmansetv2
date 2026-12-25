import gzip
import asyncio
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from urllib.parse import urljoin

from aiohttp import web

import news

SOURCE = {"name": "Test Gazete", "slug": "test", "url": "https://example.com/", "feeds": []}
RSS = b'''<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel><item><title>First story</title><link>https://example.com/story?utm_source=x</link>
<pubDate>Mon, 12 Oct 2026 12:00:00 +0300</pubDate><description>&lt;p&gt;A summary&lt;/p&gt;</description>
<content:encoded><![CDATA[<p>Body text</p>]]></content:encoded></item>
<item><title>Offsite</title><link>https://other.com/story</link></item></channel></rss>'''
ARTICLE = b'''<html><head><meta property="og:type" content="article">
<script type="application/ld+json">{"@graph":[{"@type":"NewsArticle","headline":"A headline",
"datePublished":"2026-10-12T12:00:00+03:00","articleBody":"The complete body"}]}</script>
</head><body><h1>A headline</h1></body></html>'''


class ParsingTests(unittest.TestCase):
    def test_rss_atom_and_date(self):
        article, = news.parse_feed(RSS, SOURCE, SOURCE["url"])
        self.assertEqual(article.url, "https://example.com/story")
        self.assertEqual(article.published_at, "2026-10-12T09:00:00+00:00")
        self.assertEqual((article.summary, article.text), ("A summary", "Body text"))
        atom = b'''<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Atom</title>
        <link rel="self" href="https://example.com/feed"/><link href="/atom-story"/>
        <published>2026-10-12T10:00:00Z</published></entry></feed>'''
        self.assertEqual(news.parse_feed(atom, SOURCE, SOURCE["url"])[0].url, "https://example.com/atom-story")
        self.assertEqual(news.parse_feed(b'<html><body>Error</body></html>', SOURCE, SOURCE['url']), [])
        self.assertIsNone(news.date("not-a-date"))
        self.assertEqual(news.date("2026-10-12T12:00:00"), "2026-10-12T12:00:00")

    def test_article_and_discovery(self):
        article = news.parse_article(ARTICLE, SOURCE, "https://example.com/story")
        self.assertEqual(article.text, "The complete body")
        self.assertEqual(article.title, "A headline")
        turkish = '<meta property="og:type" content="article"><h1>Türkiye için özgürlük</h1>'.encode()
        self.assertEqual(news.parse_article(turkish, SOURCE, SOURCE['url']).title, 'Türkiye için özgürlük')
        self.assertIsNone(news.parse_article(b'<h1>Category page</h1>', SOURCE, SOURCE['url']))
        page = b'''<link type="application/rss+xml" href="/rss.xml">
        <a href="/story-with-a-long-enough-slug">A headline with enough words to be a story</a>
        <a href="https://other.com/long-story">Another long headline outside the publisher</a>'''
        self.assertEqual(news.discover_feeds(page, SOURCE['url']), ['https://example.com/rss.xml'])
        self.assertEqual(news.page_candidates(page, SOURCE['url'], 5), ['https://example.com/story-with-a-long-enough-slug'])
        maps = b'''<sitemapindex><sitemap><loc>https://example.com/archive.xml</loc></sitemap>
        <sitemap><loc>https://example.com/news.xml</loc></sitemap></sitemapindex>'''
        self.assertEqual(news.sitemap_links(maps, SOURCE['url'], 5)[1][0], 'https://example.com/news.xml')
        self.assertEqual(news.sitemap_links(gzip.compress(maps), SOURCE['url'], 5), news.sitemap_links(maps, SOURCE['url'], 5))
        self.assertEqual(news.sitemap_links(b'\x1f\x8bbroken', SOURCE['url'], 5), ([], []))

    def test_urls_and_complete_registry(self):
        self.assertEqual(news.canonical('/a?q=x&utm_medium=z#frag', SOURCE['url']), 'https://example.com/a?q=x')
        self.assertEqual(news.canonical('https://haberglobal.com.tr/rss'), 'https://haberglobal.com/rss')
        for url in ('javascript:alert(1)', 'http://localhost/a', 'http://127.0.0.1/a', 'https://user@example.com/a'):
            with self.assertRaises(ValueError):
                news.canonical(url)
        sources = news.load_sources(Path(__file__).with_name('sources.json'))
        self.assertEqual(len(sources), 72)
        by_slug = {source["slug"]: source for source in sources}
        self.assertIn("https://www.posta.com.tr/rss/anasayfa.xml", by_slug["posta"]["feeds"])
        self.assertIn("https://www.gazetevatan.com/rss/gundem.xml", by_slug["vatan"]["feeds"])
        self.assertIn("https://www.haber7.com/newsstand/latest.xml", by_slug["haber7"]["feeds"])
        self.assertIn('instacp', {s['slug'] for s in sources})
        self.assertIn('tele1', {s['slug'] for s in sources})
        self.assertIn('https://feeds.bbci.co.uk/turkce/rss.xml', by_slug['bbcturkce']['feeds'])
        # AA shares its host with ~20 foreign-language editions; only the Turkish one is counted.
        self.assertEqual(by_slug['aa']['url'], 'https://www.aa.com.tr/tr')
        self.assertEqual(by_slug['nowhaber']['story_path'], '/one-cikan-haber/')
        self.assertEqual(news.normalize('KAYIT DEFTERİ'), 'kayit defteri')


class EncodingTests(unittest.TestCase):
    MAP = ('<?xml version="1.0" encoding="%s"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
           'xmlns:n="http://www.google.com/schemas/sitemap-news/0.9"><url><loc>https://example.com/a</loc>'
           '<n:news><n:title>%s</n:title></n:news></url></urlset>')
    TITLE = "Şifa Ararken Organlarınızdan Olmayın! Çığ, İğdır’da"

    def title(self, body):
        return news.parse_sitemap(body, "https://example.com/")[1][0]["title"]

    def test_a_file_that_wrongly_says_utf8_keeps_its_letters(self):
        for said, real in (("utf-8", "windows-1254"), ("utf-8", "utf-8"), ("windows-1254", "windows-1254"), ("utf-16", "utf-16")):
            self.assertEqual(self.title((self.MAP % (said, self.TITLE)).encode(real)), self.TITLE, (said, real))
        rss = f'<rss><channel><item><title>{self.TITLE}</title><link>https://example.com/a</link></item></channel></rss>'
        for real in ("windows-1254", "utf-8"):
            self.assertEqual(news.parse_feed(rss.encode(real), {"slug": "x", "name": "X", "url": "https://example.com"}, "https://example.com/")[0].title, self.TITLE)

    def test_one_broken_byte_does_not_spoil_a_utf8_file(self):
        body = (self.MAP % ("utf-8", self.TITLE + " @")).encode().replace(b"@", b"\xfe")
        self.assertEqual(self.title(body), self.TITLE + " \ufffd")


class ClosedOutletTests(unittest.TestCase):
    def test_closed_outlet_is_kept_for_older_days_only(self):
        from datetime import date
        closed = dict(SOURCE, slug="kapandi", closed="2026-10-14")
        both = [dict(SOURCE), closed]
        self.assertEqual([s["slug"] for s in news.open_on(both, date(2026, 10, 14))], ["test", "kapandi"])
        self.assertEqual([s["slug"] for s in news.open_on(both, date(2026, 10, 15))], ["test"])

    def test_closed_must_be_a_date(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "s.json"
            path.write_text(json.dumps([dict(SOURCE, closed="October")]))
            with self.assertRaisesRegex(ValueError, "closed must be a YYYY-MM-DD date"):
                news.load_sources(path)

    def test_story_path_must_be_a_regular_expression(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "s.json"
            path.write_text(json.dumps([dict(SOURCE, story_path="(")]))
            with self.assertRaisesRegex(ValueError, "story_path must be a regular expression"):
                news.load_sources(path)

    def test_registry_marks_halk_tv_closed(self):
        sources = news.load_sources(Path(__file__).with_name("sources.json"))
        self.assertEqual({s["slug"]: s.get("closed") for s in sources}["halktv"], "2026-10-14")


class FeedTimeZoneTests(unittest.TestCase):
    def test_feed_that_labels_turkiye_time_as_gmt(self):
        rss = RSS.replace(b"Mon, 12 Oct 2026 12:00:00 +0300", b"Mon, 12 Oct 2026 12:00:00 GMT")
        self.assertEqual(news.parse_feed(rss, SOURCE, SOURCE["url"])[0].published_at, "2026-10-12T12:00:00+00:00")
        local = dict(SOURCE, feed_gmt_is_local=True)
        self.assertEqual(news.parse_feed(rss, local, SOURCE["url"])[0].published_at, "2026-10-12T09:00:00+00:00")
        # A real offset is never shifted.
        self.assertEqual(news.parse_feed(RSS, local, SOURCE["url"])[0].published_at, "2026-10-12T09:00:00+00:00")


class PollingTests(unittest.IsolatedAsyncioTestCase):
    async def test_slow_feed_preserves_already_fetched_stories(self):
        with tempfile.TemporaryDirectory() as directory:
            args = SimpleNamespace(db=Path(directory)/'db.sqlite3', concurrency=2,
                                   site_timeout=0.02, limit=2, full_text=False)
            collector = news.Collector(args)
            async def fetch(session, url, cache=True):
                if url.endswith('/slow'):
                    await asyncio.sleep(1)
                return RSS, url
            source = dict(SOURCE, feeds=['https://example.com/rss', 'https://example.com/slow'])
            with patch.object(collector, 'fetch', side_effect=fetch), contextlib.redirect_stdout(io.StringIO()):
                result = await collector.collect(None, source)
            self.assertEqual((result['status'], result['found'], result['new']), ('partial', 1, 1))
            self.assertTrue(collector.seen('test', 'https://example.com/story'))
            collector.db.close()

    async def collect_with_answers(self, answer):
        """Collect SOURCE when every fetch gets answer(url): an HTTP status to raise, or None for an empty feed."""
        async def fetch(session, url, cache=True):
            code = answer(url)
            if code:
                raise news.aiohttp.ClientResponseError(SimpleNamespace(real_url=url), (), status=code)
            return b'<rss><channel></channel></rss>', url
        with tempfile.TemporaryDirectory() as directory:
            args = SimpleNamespace(db=Path(directory)/'db.sqlite3', concurrency=2,
                                   site_timeout=5, limit=2, full_text=False)
            collector = news.Collector(args)
            with patch.object(collector, 'fetch', side_effect=fetch), patch('news.ROBOTS_REFUSED_WAITS', ()):
                result = await collector.collect(None, dict(SOURCE, feeds=['https://example.com/rss']))
            collector.db.close()
        return result['status']

    async def test_publisher_refusing_robots_or_every_page_is_refused(self):
        # Same label as the backfill: a block by the publisher, not unfinished work.
        self.assertEqual(await self.collect_with_answers(lambda url: 403), news.REFUSED)
        no_robots_all_pages_403 = lambda url: 404 if url.endswith('/robots.txt') else 403  # noqa: E731
        self.assertEqual(await self.collect_with_answers(no_robots_all_pages_403), news.REFUSED)
        self.assertNotIn(news.REFUSED, news.UNFINISHED)

    async def test_some_pages_answering_is_no_articles_not_refused(self):
        some_pages_403 = lambda url: 404 if url.endswith(('/robots.txt', '/rss')) else 403  # noqa: E731
        self.assertEqual(await self.collect_with_answers(some_pages_403), news.NO_ARTICLES)
        self.assertEqual(await self.collect_with_answers(lambda url: 404 if url.endswith('/robots.txt') else None),
                         news.NO_ARTICLES)

    async def test_conditional_polling_restart_and_source_failure_isolation(self):
        calls = []
        async def feed(request):
            calls.append(request.headers.get('If-None-Match'))
            if calls[-1] == 'v1':
                return web.Response(status=304)
            body = RSS.replace(b'https://example.com', base.encode())
            return web.Response(body=body, headers={'ETag': 'v1'}, content_type='application/rss+xml')
        app = web.Application()
        app.router.add_get('/rss.xml', feed)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, '127.0.0.1', 0)
        await site.start()
        base = f'http://127.0.0.1:{site._server.sockets[0].getsockname()[1]}'
        source = dict(SOURCE, url=base + '/', feeds=[base + '/rss.xml'])
        broken = {'name': 'Broken', 'slug': 'broken', 'url': 'http://127.0.0.1:1/', 'feeds': []}
        try:
            with tempfile.TemporaryDirectory() as directory:
                args = SimpleNamespace(db=Path(directory)/'db.sqlite3', status=Path(directory)/'status.json',
                                       concurrency=2, delay=0, timeout=1, site_timeout=5,
                                       limit=2, full_text=False, interval=0)
                collector = news.Collector(args)
                # Loopback exists only in this controlled test; production URL checks remain strict.
                with patch('news.canonical', side_effect=lambda u, b='': urljoin(b, u)):
                    async with news.aiohttp.ClientSession(timeout=news.aiohttp.ClientTimeout(total=1)) as session:
                        output = io.StringIO()
                        with contextlib.redirect_stdout(output):
                            first = await collector.collect(session, source)
                            second = await collector.collect(session, source)
                        self.assertEqual((first['new'], second['new']), (1, 0))
                        self.assertEqual(calls, [None, 'v1'])
                        self.assertEqual(len(output.getvalue().splitlines()), 1)
                        collector.db.close()
                        restarted = news.Collector(args)
                        self.assertTrue(restarted.seen('test', json.loads(output.getvalue())['url']))
                        restarted.db.close()
                    final = news.Collector(args)
                    with contextlib.redirect_stdout(io.StringIO()):
                        self.assertEqual(await final.run([source, broken]), 0)
                    statuses = json.loads(args.status.read_text())['sources']
                    self.assertEqual([s['source'] for s in statuses], ['test', 'broken'])
                    self.assertEqual(statuses[0]['status'], 'ok')
                    self.assertIn(statuses[1]['status'], {'no_articles', 'timeout'})
                    self.assertTrue(statuses[1]['errors'])
        finally:
            await runner.cleanup()


    async def test_unexpected_error_in_one_source_does_not_stop_the_others(self):
        broken = dict(SOURCE, slug='broken', name='Broken')
        async def collect(_collector, _session, source):
            if source['slug'] == 'broken':
                raise KeyError('missing field')
            return {'source': source['slug'], 'status': 'ok', 'found': 1, 'new': 1, 'methods': [], 'errors': []}
        with tempfile.TemporaryDirectory() as directory:
            args = SimpleNamespace(db=Path(directory)/'db.sqlite3', status=Path(directory)/'status.json',
                                   concurrency=2, delay=0, timeout=1, site_timeout=5, limit=2, full_text=False, interval=0)
            with patch.object(news.Collector, 'collect', collect):
                self.assertEqual(await news.Collector(args).run([broken, SOURCE]), 0)
            statuses = json.loads(args.status.read_text())['sources']
        self.assertEqual([(s['source'], s['status']) for s in statuses], [('broken', 'error'), ('test', 'ok')])
        self.assertIn('KeyError', statuses[0]['errors'][0]['error'])

if __name__ == '__main__':
    unittest.main()
