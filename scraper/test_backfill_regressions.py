import contextlib
import gzip
import io
import json
import tempfile
import types
import unittest
from datetime import date, datetime, timedelta
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import aiohttp
import backfill
from test_backfill import page

BASE = 'https://example.com'
SOURCE = dict(slug='example', name='Example', url=BASE, feeds=[])


def index(*paths):
    return ('<sitemapindex>' + ''.join(f'<sitemap><loc>{BASE}{p}</loc></sitemap>' for p in paths) + '</sitemapindex>').encode()


def urls(*entries):
    return ('<urlset>' + ''.join(f'<url><loc>{BASE}{p}</loc><lastmod>{modified}</lastmod></url>'
                               for p, modified in entries) + '</urlset>').encode()


class RegressionTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.args = SimpleNamespace(db=Path(self.tmp.name) / 'b.sqlite3', status=Path(self.tmp.name) / 'status.json',
                                    concurrency=2, delay=0, timeout=5, site_timeout=10, max_sitemaps=100,
                                    max_pages=100, lastmod_slack=3, full_text=False,
                                    limit=100, interval=0, start=date(2026, 9, 1), end=date(2026, 10, 10))

    async def run_maps(self, maps, robots=None, source=SOURCE):
        hits = []
        async def fetch(_collector, _session, url, cache=False):
            path = url.removeprefix(BASE)
            hits.append(path)
            if path == '/robots.txt':
                value = robots if robots is not None else f'Sitemap: {BASE}/sitemap.xml\n'.encode()
            else:
                value = maps.get(path)
            if isinstance(value, Exception):
                raise value
            return (value, url) if value is not None else None
        output = io.StringIO()
        with patch.object(backfill.Backfill, 'fetch', fetch), contextlib.redirect_stdout(output):
            code = await backfill.Backfill(self.args).run([source])
        status = json.loads(self.args.status.read_text())['sources'][0]
        return code, [json.loads(line) for line in output.getvalue().splitlines()], status, hits

    async def test_all_undated_archives_with_candidates_and_deep_indexes(self):
        maps = {'/sitemap.xml': index('/2026-09.xml', '/archive.xml'),
                '/2026-09.xml': urls(('/first', '2026-09-02')),
                '/archive.xml': index('/level2.xml'), '/level2.xml': index('/level3.xml'),
                '/level3.xml': index('/level4.xml'), '/level4.xml': urls(('/updated', '2026-10-20'), ('/undated', '')),
                '/first': page('First', '2026-09-02'), '/updated': page('Updated', '2026-09-03'),
                '/undated': page('Undated', '2026-09-04')}
        code, rows, status, hits = await self.run_maps(maps)
        self.assertEqual(code, 0)
        self.assertEqual({r['title'] for r in rows}, {'First', 'Updated', 'Undated'})
        self.assertIn('/level4.xml', hits)
        self.assertEqual(status['status'], 'ok')

    async def test_resume_advances_past_saved_and_out_of_window_pages(self):
        maps = {'/sitemap.xml': urls(('/event-2026-08-01', '2026-10-20'), ('/outside', '2026-10-20'), ('/third', '')),
                '/event-2026-08-01': page('September story', '2026-09-05'),
                '/outside': page('August story', '2026-08-02'), '/third': page('Third', '2026-09-06')}
        self.args.max_pages = 1
        results = [await self.run_maps(maps) for _ in range(4)]
        self.assertEqual([r[0] for r in results], [3, 3, 0, 0])
        self.assertEqual([len(r[1]) for r in results], [1, 0, 1, 0])
        self.assertNotIn('/event-2026-08-01', results[1][3])
        self.assertNotIn('/outside', results[2][3])
        self.assertNotIn('/third', results[3][3])

    async def test_sitemap_limit_reports_partial(self):
        self.args.max_sitemaps = 1
        code, _, status, _ = await self.run_maps({'/sitemap.xml': index('/archive.xml')})
        self.assertEqual(code, 2)  # nothing found
        self.assertEqual(status['status'], 'partial')
        self.assertTrue(any('--max-sitemaps' in e['error'] for e in status['errors']))

    async def test_numbered_undated_archive_is_read_newest_first(self):
        # Sondakika: 1,733 undated archive pages, oldest first; the run stopped in 2012.
        maps = {'/sitemap.xml': index(*(f'/archive.aspx?Page={n}' for n in range(1, 51)))}
        for n in range(1, 51):
            maps[f'/archive.aspx?Page={n}'] = urls((f'/haber-{n}1/', ''), (f'/haber-{n}2/', ''))
            for i in (1, 2):
                maps[f'/haber-{n}{i}/'] = page(f'Story {n}{i}', '2026-09-05' if n == 50 else '2012-01-05')
        self.args.max_sitemaps, self.args.max_pages = 12, 2  # nine standard map addresses come first
        _, rows, status, hits = await self.run_maps(maps)
        self.assertEqual({r['title'] for r in rows}, {'Story 501', 'Story 502'})
        self.assertIn('/archive.aspx?Page=1', hits)  # both ends: some archives list the newest page first

    async def test_undated_archive_stops_once_it_is_older_than_the_window(self):
        paths = [f'/haber-{n}/' for n in range(100, 200)]
        maps = {'/sitemap.xml': urls(*((p, '') for p in [*paths, '/about-us-story'])),
                '/about-us-story': page('No number', '2026-09-07'),
                **{p: page(p, '2026-09-05' if p >= '/haber-190/' else '2026-08-01') for p in paths}}
        self.args.max_pages = 1000
        with patch.object(backfill, 'OLDER_STOP', 5):
            code, rows, status, hits = await self.run_maps(maps)
        self.assertEqual(len(rows), 11)  # the ten in the window, and the page without a number
        self.assertLess(len(hits), 40)
        self.assertEqual((code, status['status']), (0, 'ok'))
        self.assertTrue(any('older than the window' in e['error'] for e in status['errors']))

    async def test_days_without_a_story_are_reported_for_a_finished_publisher(self):
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/first': page('First', '2026-09-02')}
        _, _, status, _ = await self.run_maps(maps)
        self.assertEqual((status['status'], status['days_empty']), ('ok', 39))

    async def test_sitemap_limit_is_a_note_in_a_dated_only_run(self):
        self.args.max_sitemaps, self.args.dated_only = 1, True
        maps = {'/news.xml': urls(('/first', '2026-09-02')), '/first': page('First', '2026-09-02')}
        code, rows, status, _ = await self.run_maps(maps, f'Sitemap: {BASE}/news.xml\n'.encode())
        self.assertEqual((code, status['status'], len(rows)), (0, 'ok', 1))
        self.assertTrue(any('--max-sitemaps' in e['error'] for e in status['errors']))

    async def test_robots_disallows_sitemap_requests(self):
        code, rows, status, hits = await self.run_maps({'/secret.xml': urls(('/first', '2026-09-02'))},
            f'User-agent: *\nDisallow: /secret.xml\nSitemap: {BASE}/secret.xml\n'.encode())
        self.assertEqual(code, 2)  # nothing found
        self.assertFalse(rows)
        self.assertNotIn('/secret.xml', hits)
        self.assertEqual(status['skipped_robots'], 1)

    async def test_robots_blocked_articles_do_not_consume_page_budget(self):
        self.args.max_pages = 1
        maps = {'/sitemap.xml': urls(('/blocked', '2026-09-02'), ('/allowed', '2026-09-03')),
                '/allowed': page('Allowed', '2026-09-03')}
        code, rows, status, hits = await self.run_maps(maps,
            f'User-agent: *\nDisallow: /blocked\nSitemap: {BASE}/sitemap.xml\n'.encode())
        self.assertEqual(code, 0)
        self.assertEqual([r['title'] for r in rows], ['Allowed'])
        self.assertNotIn('/blocked', hits)
        self.assertEqual(status['skipped_robots'], 1)

    async def test_unavailable_robots_blocks_origin_once(self):
        code, rows, status, hits = await self.run_maps({'/sitemap.xml': urls(('/first', '2026-09-02'))},
                                                      aiohttp.ClientConnectionError('offline'))
        self.assertEqual(code, 2)  # nothing found
        self.assertFalse(rows)
        # The publisher is asked once; only the Internet Archive fallback may follow.
        self.assertEqual([h for h in hits if 'web.archive.org' not in h], ['/robots.txt'])
        self.assertEqual(len(status['errors']), 1)

    async def test_refused_robots_is_asked_again_before_giving_up(self):
        refused = aiohttp.ClientResponseError(None, (), status=403, message='Forbidden')
        answers = [refused, refused, b'Sitemap: https://example.com/sitemap.xml\n']
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/first': page('First', '2026-09-02')}
        async def fetch(_collector, _session, url, cache=False):
            path = url.removeprefix(BASE)
            value = answers.pop(0) if path == '/robots.txt' else maps.get(path)
            if isinstance(value, Exception):
                raise value
            return (value, url) if value is not None else None
        output = io.StringIO()
        with patch.object(backfill.Backfill, 'fetch', fetch), patch('news.ROBOTS_REFUSED_WAITS', (0, 0)), \
                contextlib.redirect_stdout(output):
            code = await backfill.Backfill(self.args).run([SOURCE])
        self.assertEqual(code, 0)
        self.assertEqual([json.loads(line)['title'] for line in output.getvalue().splitlines()], ['First'])

    async def test_robots_refused_every_time_still_blocks(self):
        refused = aiohttp.ClientResponseError(None, (), status=403, message='Forbidden')
        with patch('news.ROBOTS_REFUSED_WAITS', (0, 0)):
            code, rows, _, hits = await self.run_maps({'/sitemap.xml': urls(('/first', '2026-09-02'))}, refused)
        self.assertEqual(code, 2)
        self.assertFalse(rows)
        self.assertEqual([h for h in hits if 'web.archive.org' not in h], ['/robots.txt'] * 3)

    async def test_publisher_refusing_robots_is_refused_not_unfinished(self):
        # A firewall that always answers 403 to robots.txt is a block, not work a rerun can finish:
        # it must not turn every backfill into "some publishers unfinished" (exit 3).
        info = types.SimpleNamespace(real_url='https://blocked.example/robots.txt')  # str() of a real 403 reads it
        refused = aiohttp.ClientResponseError(info, (), status=403, message='Forbidden')
        blocked = dict(SOURCE, slug='blocked', name='Blocked', url='https://blocked.example')
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/first': page('First', '2026-09-02')}
        async def fetch(_collector, _session, url, cache=False):
            if url.startswith('https://blocked.example'):
                raise refused
            value = maps.get(url.removeprefix(BASE))
            return (value, url) if value is not None else None
        with patch.object(backfill.Backfill, 'fetch', fetch), patch('news.ROBOTS_REFUSED_WAITS', (0, 0)), \
                contextlib.redirect_stdout(io.StringIO()):
            code = await backfill.Backfill(self.args).run([SOURCE, blocked])
        statuses = {s['source']: s['status'] for s in json.loads(self.args.status.read_text())['sources']}
        self.assertEqual(statuses, {'example': 'ok', 'blocked': 'refused'})
        self.assertEqual(code, 0)

    async def test_run_where_no_publisher_found_anything_fails(self):
        # A total outage must not pass as "some publishers partial" (exit 3), which CI accepts.
        other = dict(SOURCE, slug='other', name='Other')
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/robots.txt': aiohttp.ClientConnectionError('offline')}
        async def fetch(_collector, _session, url, cache=False):
            value = maps.get(url.removeprefix(BASE))
            if isinstance(value, Exception):
                raise value
            return (value, url) if value is not None else None
        with patch.object(backfill.Backfill, 'fetch', fetch), contextlib.redirect_stdout(io.StringIO()):
            code = await backfill.Backfill(self.args).run([SOURCE, other])
        statuses = json.loads(self.args.status.read_text())['sources']
        self.assertEqual({s['status'] for s in statuses}, {'partial'})
        self.assertEqual(code, 2)

    async def test_unexpected_error_in_one_publisher_does_not_stop_the_others(self):
        other = dict(SOURCE, slug='other', name='Other')
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/first': page('First', '2026-09-02')}
        async def fetch(_collector, _session, url, cache=False):
            value = maps.get(url.removeprefix(BASE))
            return (value, url) if value is not None else None
        original = backfill.Backfill.collect
        async def collect(collector, session, source):
            if source['slug'] == 'other':
                raise RuntimeError('unexpected')
            return await original(collector, session, source)
        output = io.StringIO()
        with patch.object(backfill.Backfill, 'fetch', fetch), patch.object(backfill.Backfill, 'collect', collect), \
                contextlib.redirect_stdout(output):
            code = await backfill.Backfill(self.args).run([other, SOURCE])
        statuses = json.loads(self.args.status.read_text())['sources']
        self.assertEqual([(s['source'], s['status']) for s in statuses], [('other', 'error'), ('example', 'ok')])
        self.assertEqual([json.loads(line)['title'] for line in output.getvalue().splitlines()], ['First'])
        self.assertEqual(code, 3)  # an errored publisher makes the run incomplete

    async def test_page_without_a_story_is_not_fetched_again(self):
        maps = {'/sitemap.xml': urls(('/gallery', '2026-09-02'), ('/first', '2026-09-02')),
                '/gallery': b'<h1>Photo gallery</h1>', '/first': page('First', '2026-09-02')}
        _, _, status, hits = await self.run_maps(maps)
        self.assertEqual(status['unparsed'], 1)
        self.assertEqual(status['requests'], len([h for h in hits if h != '/robots.txt']))
        _, _, status, hits = await self.run_maps(maps)
        self.assertNotIn('/gallery', hits)

    async def test_page_without_a_story_is_retried_on_a_later_day_a_bounded_number_of_times(self):
        # A bot challenge, consent wall or JS-only shell answers 200 with no story in it.
        maps = {'/sitemap.xml': urls(('/challenge', '2026-09-02')), '/challenge': b'<html>Just a moment...</html>'}
        def on(day):
            return patch('news.now', return_value=f'{day}T12:00:00+00:00')
        fetched = []
        for day in ('2026-10-01', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04'):
            with on(day):
                fetched.append('/challenge' in (await self.run_maps(maps))[3])
        # Once per day at most, and never more than backfill.EMPTY_PAGE_TRIES times in all.
        self.assertEqual(fetched, [True, False, True, True, False])
        maps['/challenge'] = page('Recovered', '2026-09-02')
        maps['/sitemap.xml'] = urls(('/challenge', '2026-09-02'), ('/later', '2026-09-02'))
        maps['/later'] = b'<html>Just a moment...</html>'
        with on('2026-10-05'):
            await self.run_maps(maps)
        with on('2026-10-06'):
            _, rows, _, hits = await self.run_maps(maps)
        self.assertNotIn('/challenge', hits)
        self.assertIn('/later', hits)  # a second empty page still gets its own retries

    async def test_page_without_a_story_falls_back_to_sitemap_title_and_date(self):
        self.args.full_text = True
        sitemap = (f'<urlset xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"><url><loc>{BASE}/story</loc>'
                   '<news:news><news:publication_date>2026-09-02T10:00:00+03:00</news:publication_date>'
                   '<news:title>Sitemap title</news:title></news:news></url></urlset>').encode()
        code, rows, status, _ = await self.run_maps({'/sitemap.xml': sitemap, '/story': b'<html>Just a moment...</html>'})
        self.assertEqual((code, [r['title'] for r in rows]), (0, ['Sitemap title']))
        self.assertEqual(status['status'], 'ok')
        # A failed download is not "no story": it is not saved from the sitemap and stays retryable.
        self.args.db.unlink()
        code, rows, _, _ = await self.run_maps({'/sitemap.xml': sitemap, '/story': aiohttp.ClientConnectionError('offline')})
        self.assertEqual((code, rows), (2, []))

    async def test_checked_pages_are_remembered_across_windows(self):
        maps = {'/sitemap.xml': urls(('/old', ''), ('/later', '')),
                '/old': page('Old', '2026-08-01'), '/later': page('Later', '2026-09-05')}
        self.args.start, self.args.end = date(2026, 9, 1), date(2026, 9, 3)
        _, rows, status, _ = await self.run_maps(maps)
        self.assertEqual((rows, status['out_of_window']), ([], 2))
        self.args.start, self.args.end = date(2026, 9, 4), date(2026, 9, 6)
        _, rows, _, hits = await self.run_maps(maps)
        self.assertNotIn('/old', hits)  # its day is known and outside this window too
        self.assertEqual([r['title'] for r in rows], ['Later'])  # its day is inside the new window

    async def test_service_pages_in_sitemaps_are_skipped(self):
        maps = {'/sitemap.xml': urls(('/namaz-vakitleri/guaruja-sp', '2026-09-02'), ('/borsa/hisse/98825-', '2026-09-02'),
                                    ('/ntvpara/altin/gram-altin/101-gram-altin-kac-tl', '2026-09-02'),
                                    ('/eshot-otobus-saatleri/102', '2026-09-02'), ('/deprem/adana', '2026-09-02'),
                                    ('/yerel-secim-2024/adana-adaylari', '2026-09-02'),
                                    ('/hava-durumu/2-eylul-hava-durumu-3487300', '2026-09-02'),
                                    ('/yazarlar/ahmet/gundem-yazisi', '2026-09-02'), ('/first', '2026-09-02')),
                '/namaz-vakitleri/guaruja-sp': page('Prayer times', '2026-09-02'),
                '/borsa/hisse/98825-': page('Stock quote', '2026-09-02'),
                '/ntvpara/altin/gram-altin/101-gram-altin-kac-tl': page('Gold price', '2026-09-02'),
                '/eshot-otobus-saatleri/102': page('Bus times', '2026-09-02'), '/deprem/adana': page('Quakes', '2026-09-02'),
                '/yerel-secim-2024/adana-adaylari': page('Results', '2026-09-02'),
                '/hava-durumu/2-eylul-hava-durumu-3487300': page('Forecast story', '2026-09-02'),
                '/yazarlar/ahmet/gundem-yazisi': page('Column', '2026-09-02'), '/first': page('First', '2026-09-02')}
        _, rows, status, hits = await self.run_maps(maps)
        # Columns and dated stories in a service section are kept; self-updating pages are not fetched.
        self.assertEqual(sorted(r['title'] for r in rows), ['Column', 'First', 'Forecast story'])
        self.assertNotIn('/namaz-vakitleri/guaruja-sp', hits)
        self.assertNotIn('/borsa/hisse/98825-', hits)
        self.assertNotIn('/ntvpara/altin/gram-altin/101-gram-altin-kac-tl', hits)
        self.assertNotIn('/eshot-otobus-saatleri/102', hits)
        self.assertEqual(status['section_skipped'], 6)

    async def test_transient_article_failure_is_retried_on_resume(self):
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02')), '/first': aiohttp.ClientConnectionError('offline')}
        self.assertEqual((await self.run_maps(maps))[0], 2)  # nothing found
        maps['/first'] = page('Recovered', '2026-09-02')
        code, rows, _, hits = await self.run_maps(maps)
        self.assertEqual(code, 0)
        self.assertEqual(rows[0]['title'], 'Recovered')
        self.assertIn('/first', hits)

    async def test_bad_article_does_not_stop_other_candidates(self):
        maps = {'/sitemap.xml': urls(('/bad', '2026-09-02'), ('/good', '2026-09-03')),
                '/bad': b'invalid', '/good': page('Good', '2026-09-03')}
        import news
        original = news.parse_article
        def parse(body, source, url):
            if body == b'invalid':
                raise ValueError('broken article')
            return original(body, source, url)
        with patch('news.parse_article', side_effect=parse):
            code, rows, status, _ = await self.run_maps(maps)
        self.assertEqual(code, 3)
        self.assertEqual([r['title'] for r in rows], ['Good'])
        self.assertEqual(status['unparsed'], 1)
        maps['/bad'] = page('Repaired', '2026-09-02')
        self.assertEqual((await self.run_maps(maps))[1][0]['title'], 'Repaired')

    async def test_t24_listing_recovers_after_soft_404_feed_and_stale_page(self):
        self.args.end = datetime.now(backfill.TURKEY_TIME).date()
        self.args.start = self.args.end - timedelta(days=1)
        months = tuple(backfill.MONTHS_TR)

        def card(story_id, day, title):
            date_label = f"{day.day} {months[day.month - 1]} {day.year} 09:15"
            return f'''<div class="aramakartalanimobilcard">
                <div class="aramakartalanimobilcardtarih"><p>{date_label}</p></div>
                <a href="/gundem/headline,{story_id}"><h4>{title}</h4></a></div>'''

        newest = card(1001, self.args.end, "Latest listing story")
        older = card(1002, self.args.start - timedelta(days=1), "Stale listing story")
        recovered = card(1003, self.args.start, "Yesterday listing story")
        source = dict(SOURCE, slug="t24", feeds=[f"{BASE}/rss"])
        maps = {"/rss": b"<html>404</html>", "/son-dakika": newest.encode(),
                "/son-dakika?page=2": older.encode(), "/son-dakika?page=3": (newest + recovered).encode()}
        code, rows, status, hits = await self.run_maps(maps, robots=b"User-agent: *\nDisallow:\n", source=source)
        self.assertEqual(code, 0)
        self.assertEqual({(row["title"], row["method"]) for row in rows},
                         {("Latest listing story", "listing"), ("Yesterday listing story", "listing")})
        self.assertEqual((status["feeds"], status["listing_pages"], status["listing_candidates"]), (0, 3, 2))
        self.assertNotIn("/gundem/headline,1001", hits)
        _, rows, status, _ = await self.run_maps(maps, robots=b"User-agent: *\nDisallow:\n", source=source)
        self.assertEqual((rows, status["found"], status["new"]), ([], 2, 0))

    async def test_recent_listing_follows_robots_and_requires_article_publication_date(self):
        today = datetime.now(backfill.TURKEY_TIME).date()
        self.args.start = self.args.end = today
        self.args.news_only = True
        source = dict(SOURCE, recent_pages=[f"{BASE}/blocked-listing", f"{BASE}/latest"])
        listing = b'''<html><a href="/this-is-a-recent-news-headline-1234">A recent and clearly recognizable headline</a>
            <a href="/this-is-an-old-news-headline-5678">An older and clearly recognizable headline</a>
            <a href="/this-is-a-blocked-news-headline-9012">A blocked and clearly recognizable headline</a>
            <a href="https://other.com/foreign-story-3333">A foreign and clearly recognizable headline</a></html>'''
        maps = {"/latest": listing, "/sitemap.xml": urls(("/spor/sport-story-1234", str(today))),
                "/this-is-a-recent-news-headline-1234": page("Allowed", str(today)),
                "/this-is-an-old-news-headline-5678": page("Outside", str(today - timedelta(days=1)))}
        robots = b"User-agent: *\nDisallow: /blocked-listing\nDisallow: /this-is-a-blocked-news-headline-9012\n"
        code, rows, status, hits = await self.run_maps(maps, robots=robots, source=source)
        self.assertEqual(code, 0)
        self.assertEqual([(row["title"], row["method"]) for row in rows], [("Allowed", "listing+html")])
        self.assertEqual((status["listing_pages"], status["listing_candidates"], status["out_of_window"]), (1, 3, 1))
        self.assertEqual(status["section_skipped"], 1)
        self.assertNotIn("/spor/sport-story-1234", hits)
        self.assertNotIn("/blocked-listing", hits)
        self.assertNotIn("/this-is-a-blocked-news-headline-9012", hits)
        self.assertNotIn("https://other.com/foreign-story-3333", hits)

        self.args.start = self.args.end = today - timedelta(days=7)
        code, rows, status, hits = await self.run_maps(maps, robots=robots, source=source)
        self.assertEqual((code, rows, status["listing_pages"]), (2, [], 0))
        self.assertNotIn("/latest", hits)

    async def test_story_path_scopes_a_source_whose_stories_live_outside_its_path(self):
        # NOW Haber is registered at /now-haber, but its stories live under each news programme's folder:
        # the path filter dropped all 20,239 sitemap entries (15-20 Dec 2026 run).
        maps = {'/sitemap.xml': urls(('/Ana-Haber/one-cikan-haber/123456/story', '2026-09-02'),
                                     ('/Dizi/ozel-sahne/123457/scene', '2026-09-03')),
                '/Ana-Haber/one-cikan-haber/123456/story': page('News', '2026-09-02'),
                '/Dizi/ozel-sahne/123457/scene': page('Scene', '2026-09-03')}
        source = dict(SOURCE, url=f'{BASE}/now-haber', story_path='/one-cikan-haber/')
        code, rows, status, hits = await self.run_maps(maps, source=source)
        self.assertEqual(code, 0)
        self.assertEqual([r['title'] for r in rows], ['News'])
        self.assertEqual(status['section_skipped'], 1)
        self.assertNotIn('/Dizi/ozel-sahne/123457/scene', hits)

    async def test_source_path_limits_candidates_to_its_edition(self):
        maps = {'/sitemap.xml': urls(('/turkce/articles/one', '2026-09-02'), ('/news/two', '2026-09-03'),
                                     ('/turkcell-three', '2026-09-04')),
                '/turkce/articles/one': page('Turkish', '2026-09-02'), '/news/two': page('English', '2026-09-03'),
                '/turkcell-three': page('Lookalike', '2026-09-04')}
        code, rows, status, hits = await self.run_maps(maps, source=dict(SOURCE, url=f'{BASE}/turkce'))
        self.assertEqual(code, 0)
        self.assertEqual([r['title'] for r in rows], ['Turkish'])
        self.assertEqual(status['section_skipped'], 2)
        self.assertIn('/sitemap.xml', hits)
        self.assertNotIn('/news/two', hits)
        self.assertEqual(len((await self.run_maps(maps))[1]), 2)  # the first run saved one of the three

    async def test_dated_only_skips_undated_sitemap_entries(self):
        maps = {'/sitemap.xml': urls(('/dated', '2026-09-02'), ('/undated', ''), ('/gundem/2026/09/03/named', '')),
                '/dated': page('Dated', '2026-09-02'), '/undated': page('Undated', '2026-09-04'),
                '/gundem/2026/09/03/named': page('Named', '2026-09-03')}
        self.args.dated_only = True
        _, rows, _, hits = await self.run_maps(maps)
        self.assertEqual(sorted(r['title'] for r in rows), ['Dated', 'Named'])  # a date in the URL counts
        self.assertNotIn('/undated', hits)

    async def test_unreadable_advertised_sitemap_marks_partial_only_when_nothing_was_found(self):
        robots = f'Sitemap: {BASE}/broken.xml\nSitemap: {BASE}/sitemap.xml\n'.encode()
        maps = {'/broken.xml': b'<html>not a sitemap</html>', '/sitemap.xml': urls(('/first', '2026-09-02')),
                '/first': page('First', '2026-09-02')}
        code, rows, status, _ = await self.run_maps(maps, robots)
        self.assertEqual((code, status['status'], len(rows)), (0, 'ok', 1))
        self.assertTrue(any('broken.xml' in e.get('url', '') for e in status['errors']))  # still reported
        self.args.db = Path(self.tmp.name) / 'empty.sqlite3'
        code, rows, status, _ = await self.run_maps({'/broken.xml': maps['/broken.xml']}, robots)
        self.assertEqual((code, status['status'], rows), (2, 'partial', []))

    async def test_gone_story_and_media_host_robots_do_not_mark_partial(self):
        from yarl import URL
        def refused(code):
            return aiohttp.ClientResponseError(aiohttp.RequestInfo(URL(BASE), 'GET', {}, URL(BASE)), (), status=code)
        gone = refused(404)
        maps = {'/sitemap.xml': urls(('/first', '2026-09-02'), ('/deleted', '2026-09-02'),
                                     ('https://media.example.com/photo', '2026-09-02')),
                '/first': page('First', '2026-09-02'), '/deleted': gone,
                'https://media.example.com/robots.txt': refused(500)}
        maps['/sitemap.xml'] = maps['/sitemap.xml'].replace(b'https://example.comhttps://', b'https://')
        code, rows, status, _ = await self.run_maps(maps)
        self.assertEqual((code, status['status'], [r['title'] for r in rows]), (0, 'ok', ['First']))
        _, _, _, hits = await self.run_maps(maps)
        self.assertNotIn('/deleted', hits)  # a 404 is final: never fetched again
        maps['/first'] = aiohttp.ClientConnectionError('offline')
        self.args.db = Path(self.tmp.name) / 'fresh.sqlite3'
        self.assertEqual((await self.run_maps(maps))[2]['status'], 'partial')  # a transient failure still is

    def test_tag_static_and_other_edition_sitemaps_are_skipped(self):
        skip = backfill.skip_map
        self.assertTrue(skip('https://onedio.com/secure/sitemap/tagsSiteMap.xml.gz'))
        self.assertTrue(skip('https://www.haberler.com/terimler_sitemap.xml'))
        # The generic filter keeps topic maps; Haberler drops its own through skip_sitemaps in sources.json
        # (its topic pages are one-segment /<slug> pages, not stories: 5,406 empty fetches on 15-20 Dec 2026).
        self.assertFalse(skip('https://www.haberler.com/konu_sitemap.xml'))
        haberler = next(s for s in json.loads(Path(backfill.__file__).with_name('sources.json').read_text())
                        if s['slug'] == 'haberler')
        self.assertTrue(skip('https://www.haberler.com/konu_sitemap.xml', '/', haberler['skip_sitemaps']))
        self.assertFalse(skip('https://www.haberler.com/sitemap_google_news.xml', '/', haberler['skip_sitemaps']))
        self.assertTrue(skip('https://www.dw.com/tr/auto-topic-sitemap.xml', '/tr/'))
        self.assertTrue(skip('https://www.trthaber.com/sitemaps/pages.xml'))
        # Ramadan timetables and city index pages: ~1,000 page requests each for Habertürk and NTV (15-20 Dec 2026).
        self.assertTrue(skip('https://www.haberturk.com/sitemap_imsakiye.xml'))
        self.assertTrue(skip('https://www.ntv.com.tr/imsakiye-sitemap'))
        self.assertTrue(skip('https://www.haberturk.com/sitemap_yerelhabercitylist.xml'))
        self.assertFalse(skip('https://www.haberturk.com/sitemap_recentlocal_news.xml'))
        self.assertTrue(skip('https://www.dw.com/de/news-sitemap.xml', '/tr/'))
        self.assertFalse(skip('https://www.dw.com/tr/news-sitemap.xml', '/tr/'))
        self.assertFalse(skip('https://www.agos.com.tr/sitemap/haberler', '/tr/'))
        self.assertFalse(skip('https://example.com/sitemap.xml?page=2'))  # pagination, not a static map
        self.assertFalse(skip('https://www.yenisafak.com/sitemap/news-sitemap?category=ozgun'))

    async def test_advertised_tag_sitemap_is_not_read(self):
        robots = f'Sitemap: {BASE}/terimler_sitemap.xml\nSitemap: {BASE}/sitemap.xml\n'.encode()
        maps = {'/terimler_sitemap.xml': urls(('/savas/', '2026-09-02')), '/sitemap.xml': urls(('/first', '2026-09-02')),
                '/first': page('First', '2026-09-02'), '/savas/': page('Tag', '2026-09-02')}
        _, rows, _, hits = await self.run_maps(maps, robots)
        self.assertEqual([r['title'] for r in rows], ['First'])
        self.assertNotIn('/terimler_sitemap.xml', hits)

    async def test_placeholder_date_costs_one_story_not_the_publisher(self):
        maps = {'/sitemap.xml': urls(('/bad', '2026-09-02'), ('/first', '2026-09-02'), ('/second', '9999-12-31T23:59:59Z')),
                '/bad': page('Bad', '0001-01-01T00:00:00+03:00'), '/first': page('First', '2026-09-02'),
                '/second': page('Second', '2026-09-03')}
        _, rows, status, _ = await self.run_maps(maps)
        self.assertEqual(sorted(r['title'] for r in rows), ['First', 'Second'])
        self.assertEqual(status['status'], 'ok')

    async def test_outlet_skip_sitemaps_drops_advertised_and_child_maps(self):
        robots = f'Sitemap: {BASE}/konu_sitemap.xml\nSitemap: {BASE}/sitemap.xml\n'.encode()
        maps = {'/konu_sitemap.xml': urls(('/savas', '2026-09-02')), '/sitemap.xml': index('/konu_sitemap2.xml', '/news.xml'),
                '/konu_sitemap2.xml': urls(('/baris', '2026-09-02')), '/news.xml': urls(('/first', '2026-09-02')),
                '/first': page('First', '2026-09-02'), '/savas': page('Topic', '2026-09-02'),
                '/baris': page('Topic', '2026-09-02')}
        _, rows, status, hits = await self.run_maps(maps, robots, dict(SOURCE, skip_sitemaps=['konu_sitemap']))
        self.assertEqual(([r['title'] for r in rows], status['status']), (['First'], 'ok'))
        self.assertFalse({'/konu_sitemap.xml', '/konu_sitemap2.xml', '/savas', '/baris'} & set(hits))
        self.args.db = Path(self.tmp.name) / 'plain.sqlite3'
        _, rows, _, _ = await self.run_maps(maps, robots)  # without the setting both topic maps are read
        self.assertEqual(sorted(r['title'] for r in rows), ['First', 'Topic', 'Topic'])

    async def test_gzipped_archive(self):
        body = urls(('/first', '2026-09-02'))
        self.assertEqual(backfill.parse_sitemap(gzip.compress(body), BASE), backfill.parse_sitemap(body, BASE))
