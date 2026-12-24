import contextlib
import io
import json
import types
import unittest
from unittest.mock import patch

import aiohttp
import backfill
import test_backfill_regressions as regressions
from test_backfill import page
from test_backfill_regressions import BASE, SOURCE, urls

ARCHIVE = 'https://web.archive.org/'
STORY = '/gundem/meclis-yeni-yasayi-kabul-etti-123456'
OLD = '/gundem/eski-bir-haberin-uzun-basligi-654321'
CDX = json.dumps([['timestamp', 'original'],
                  ['20260902101500', f'http://www.example.com:80{STORY}'],
                  ['20260903101500', f'{BASE}{OLD}'],
                  ['20260903111500', f'{BASE}/etiket/meclis-haberleri-ve-gelismeleri'],
                  ['20260903121500', f'{BASE}/'],
                  ['20260903131500', 'https://other.example.org/gundem/baska-sitenin-haberi-111111']]).encode()
CAPTURES = {f'{ARCHIVE}web/20260902101500id_/http://www.example.com:80{STORY}': page('Archived', '2026-09-02'),
            f'{ARCHIVE}web/20260903101500id_/{BASE}{OLD}': page('Old', '2026-08-01')}
FORBIDDEN = aiohttp.ClientConnectionError('403 Forbidden')


def pages(hits):
    return [h for h in hits if '/cdx/' not in h]


class WaybackTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        regressions.RegressionTests.setUp(self)
        self.args.wayback = True

    async def run_source(self, robots, publisher=(), source=SOURCE):
        """Returns rows, status and the archive URLs requested. `publisher` maps paths to bodies."""
        publisher, hits = dict(publisher), []

        async def fetch(_collector, _session, url, cache=False):
            if url.startswith(ARCHIVE):
                hits.append(url)
                return (CDX if url.startswith(ARCHIVE + 'cdx/') else CAPTURES[url]), url
            path = url.removeprefix(BASE)
            if path == '/robots.txt':
                if isinstance(robots, Exception):
                    raise robots
                return robots, url
            if path not in publisher:
                return None  # like the regression fakes: nothing there
            return publisher[path], url
        output = io.StringIO()
        with patch.object(backfill.Backfill, 'fetch', fetch), contextlib.redirect_stdout(output):
            await backfill.Backfill(self.args).run([source])
        status = json.loads(self.args.status.read_text())['sources'][0]
        return [json.loads(line) for line in output.getvalue().splitlines()], status, hits

    async def test_forbidden_publisher_is_read_from_archive_and_resumes(self):
        rows, status, hits = await self.run_source(FORBIDDEN)
        self.assertEqual([(r['url'], r['title'], r['method']) for r in rows],
                         [(BASE + STORY, 'Archived', 'wayback+html')])
        self.assertEqual(status['wayback_candidates'], 2)  # tag page, home page and other site are dropped
        self.assertEqual(status['methods'], ['wayback+html'])
        self.assertEqual(status['out_of_window'], 1)
        self.assertIn('url=example.com%2F&matchType=prefix&from=20260901&to=20260901', hits[0])
        self.assertEqual(len(pages(hits)), 2)  # plus one index query per day of the window
        # Resume: the saved story and the out-of-window capture are not downloaded again.
        rows, status, hits = await self.run_source(FORBIDDEN)
        self.assertFalse(rows)
        self.assertEqual((status['found'], len(pages(hits))), (1, 0))

    async def test_publisher_refusing_robots_with_403_is_read_from_archive(self):
        # The real refusal: a firewall answers 403 to robots.txt on every try (17 outlets, Dec 2026).
        info = types.SimpleNamespace(real_url=BASE + '/robots.txt')  # str() of a real 403 reads it
        refused = aiohttp.ClientResponseError(info, (), status=403, message='Forbidden')
        with patch('news.ROBOTS_REFUSED_WAITS', (0, 0)):
            rows, status, hits = await self.run_source(refused)
        self.assertEqual([(r['url'], r['method']) for r in rows], [(BASE + STORY, 'wayback+html')])
        self.assertEqual(status['status'], 'partial')  # the publisher's own routes stayed closed
        self.assertFalse([h for h in hits if not h.startswith(ARCHIVE)])  # nothing but the archive was asked

    async def test_robots_rules_still_apply_to_archived_urls(self):
        rows, status, hits = await self.run_source(b'User-agent: *\nDisallow: /\n')
        self.assertFalse(rows or hits)
        rows, status, hits = await self.run_source(b'User-agent: *\nDisallow: /gundem/meclis\n')
        self.assertFalse(rows)
        self.assertEqual((status['skipped_robots'], len(pages(hits))), (1, 1))

    async def test_readable_robots_without_sitemaps_uses_archive(self):
        rows, status, _ = await self.run_source(b'User-agent: *\nAllow: /\n')
        self.assertEqual([r['url'] for r in rows], [BASE + STORY])
        self.assertEqual(status['status'], 'ok')

    async def test_archive_is_asked_only_for_days_the_sitemap_leaves_thin(self):
        names = [f'/story-{n}' for n in range(backfill.WAYBACK_BELOW)]
        publisher = {'/sitemap.xml': urls(*((n, '2026-09-02') for n in names)),
                     **{n: page('First', '2026-09-02') for n in names}}
        rows, status, hits = await self.run_source(f'Sitemap: {BASE}/sitemap.xml\n'.encode(), publisher)
        self.assertEqual(sum(r['method'] == 'sitemap+html' for r in rows), backfill.WAYBACK_BELOW)
        # Only the days the sitemap leaves thin are looked up in the archive.
        self.assertFalse([h for h in hits if 'from=20260902' in h])
        self.assertTrue([h for h in hits if 'from=20260903' in h])

    async def test_path_scoped_source_uses_prefix_query(self):
        _, status, hits = await self.run_source(FORBIDDEN, source=SOURCE | {'url': BASE + '/turkce'})
        self.assertIn('url=example.com%2Fturkce&matchType=prefix', hits[0])
        self.assertEqual(status['wayback_candidates'], 0)  # no capture lives under /turkce


if __name__ == '__main__':
    unittest.main()
