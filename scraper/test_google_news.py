import contextlib
import io
import json
import unittest
from unittest.mock import patch

import aiohttp

import backfill
import news
import test_backfill_regressions as regressions
from test_backfill_regressions import BASE, SOURCE

GOOGLE = 'https://news.google.com'
PAGE = f'{GOOGLE}/publications/CAAqTEST?hl=tr&gl=TR&ceid=TR%3Atr'  # canonical() escapes the colon
# Google News robots.txt as read on 14 Dec 2026, shortened to the rules that matter here.
GOOGLE_ROBOTS = (b'User-agent: *\nDisallow: /\nAllow: /topics/\nAllow: /publications/\n\n'
                 b'User-agent: ClaudeBot\nDisallow: /\n')
# Shortened shape of a publication page (assumed, not captured; the first real run checks it): one <article>
# per story with a ./read/ link holding the title and a <time datetime>. Times are in the 2026-09-01 window.
LISTING = '''<html><body><c-wiz>
<article><a href="./read/CBMiAAA?hl=tr" aria-hidden="true"></a><a href="./read/CBMiAAA?hl=tr">Meclis yeni yasayı kabul etti</a>
  <div><time datetime="2026-09-01T09:30:00Z">2 saat önce</time></div></article>
<article><a href="./read/CBMiBBB?hl=tr">Eski bir haber</a><time datetime="2026-08-20T09:30:00Z">dün</time></article>
<article><a href="./read/CBMiCCC?hl=tr">Tarihsiz kart</a></article>
<article><a href="./stories/XYZ">Tam haberi gör</a><time datetime="2026-09-01T10:00:00Z">1 saat önce</time></article>
</c-wiz></body></html>'''.encode()
FORBIDDEN = aiohttp.ClientConnectionError('403 Forbidden')


class GoogleNewsTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        regressions.RegressionTests.setUp(self)
        self.source = dict(SOURCE, google_news='CAAqTEST')

    async def run_source(self, robots, google_robots=GOOGLE_ROBOTS):
        hits = []

        async def fetch(_collector, _session, url, cache=False):
            hits.append(url)
            if url == f'{GOOGLE}/robots.txt':
                return google_robots, url
            if url.startswith(GOOGLE):
                self.assertEqual(url, PAGE)  # the listing only: no /read/ link is ever requested
                return LISTING, url
            if url == f'{BASE}/robots.txt':
                if isinstance(robots, Exception):
                    raise robots
                return robots, url
            return None
        output = io.StringIO()
        with patch.object(backfill.Backfill, 'fetch', fetch), contextlib.redirect_stdout(output):
            await backfill.Backfill(self.args).run([self.source])
        status = json.loads(self.args.status.read_text())['sources'][0]
        return [json.loads(line) for line in output.getvalue().splitlines()], status, hits

    async def test_refused_publisher_is_read_from_its_publication_page(self):
        rows, status, hits = await self.run_source(FORBIDDEN)
        self.assertEqual([(r['source'], r['url'], r['title'], r['published_at'], r['method']) for r in rows],
                         [('example', f'{GOOGLE}/read/CBMiAAA?hl=tr', 'Meclis yeni yasayı kabul etti',
                           '2026-09-01T09:30:00+00:00', 'google-news')])
        self.assertEqual((status['google_news_candidates'], status['methods']), (1, ['google-news']))
        self.assertEqual(hits.count(PAGE), 1)
        # A second run keeps the story once.
        rows, status, _ = await self.run_source(FORBIDDEN)
        self.assertEqual((rows, status['found']), ([], 1))

    async def test_publisher_that_disallows_us_is_not_read_through_google(self):
        rows, _, hits = await self.run_source(b'User-agent: *\nDisallow: /\n')
        self.assertFalse(rows)
        self.assertNotIn(PAGE, hits)

    async def test_google_robots_rules_apply(self):
        rows, status, hits = await self.run_source(FORBIDDEN, google_robots=b'User-agent: *\nDisallow: /\n')
        self.assertFalse(rows)
        self.assertNotIn(PAGE, hits)
        self.assertEqual(status['skipped_robots'], 1)

    async def test_cards_without_article_tags_are_read_from_their_time(self):
        global LISTING
        listing, LISTING = LISTING, '''<html><body><main><c-wiz>
<div><a href="./read/AAA"><img></a><div><a href="./read/AAA">Birinci haber</a></div>
  <div><time datetime="2026-09-02T08:00:00Z">dün</time></div></div>
<div><a href="./read/BBB">İkinci haber</a><span><time datetime="2026-09-03T08:00:00Z">bugün</time></span></div>
<div><a href="./read/CCC"><img></a><time datetime="2026-09-04T08:00:00Z">bugün</time></div>
</c-wiz></main></body></html>'''.encode()
        try:
            rows, status, _ = await self.run_source(FORBIDDEN)
        finally:
            LISTING = listing
        # The third card's link has no title: the nearest titled links around its time belong to two
        # other stories, so it is skipped rather than given one of their headlines.
        self.assertEqual(sorted((r['url'], r['title'], r['published_at']) for r in rows),
                         [(f'{GOOGLE}/read/AAA', 'Birinci haber', '2026-09-02T08:00:00+00:00'),
                          (f'{GOOGLE}/read/BBB', 'İkinci haber', '2026-09-03T08:00:00+00:00')])
        self.assertEqual(status['google_news_candidates'], 2)

    async def test_empty_publication_page_reports_its_shape(self):
        global LISTING
        listing, LISTING = LISTING, b'<html><script>AF_initDataCallback({})</script></html>'
        try:
            rows, status, _ = await self.run_source(FORBIDDEN)
        finally:
            LISTING = listing
        self.assertFalse(rows)
        self.assertIn({'url': PAGE.replace('%3A', ':'), 'error': 'No stories in window: article=0, read_links=0, time=0, script=1, '
                                             'data_callbacks=1, bytes=53'}, status['errors'])

    async def test_outlet_without_publication_id_never_contacts_google(self):
        del self.source['google_news']
        _, _, hits = await self.run_source(FORBIDDEN)
        self.assertFalse([h for h in hits if h.startswith(GOOGLE)])


class RegistryTests(unittest.TestCase):
    def test_publication_id_must_be_a_plain_token(self):
        for bad in ('../x', 'a b', 'x?y=1', 7):
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, 'google_news'):
                self._load(dict(SOURCE, google_news=bad))
        self.assertEqual(self._load(dict(SOURCE, google_news='CAAqBwgKMK_x-1'))[0]['google_news'], 'CAAqBwgKMK_x-1')

    def _load(self, source):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as t:
            path = Path(t) / 's.json'
            path.write_text(json.dumps([source]))
            return news.load_sources(path)


if __name__ == '__main__':
    unittest.main()
