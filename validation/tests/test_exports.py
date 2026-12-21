import tempfile
import unittest
from pathlib import Path

from validation.exports import REPO, benchmark_events, check_out, outlet_feed, urls_by_id

CORE = {
    "S": [{"s": "aa", "n": "AA", "lean": 30}, {"s": "ahaber", "n": "A Haber", "lean": 80}, {"s": "x", "n": "X"}],
    "E": [
        {"i": "e1", "tp": ["ekonomi"], "a": ["h1", "h2", "h3"]},
        {"i": "e2", "tp": [], "a": ["h4", "h5"]},  # notice event: both headlines are court notices
        {"i": "e3", "tp": [], "a": ["h6", "h7"]},  # Kurmanji headline dropped leaves one member
    ],
}
ARTS = {
    "h1": {"s": "aa", "d": "2026-09-01T10:00", "t": "Dolar yükseldi"},
    "h2": {"s": "ahaber", "d": "2026-09-01T11:00", "t": "Dolar yükseldi"},  # wire copy of h1
    "h3": {"s": "x", "d": "2026-09-01T12:00", "t": "Faiz kararı açıklandı"},
    "h4": {"s": "aa", "d": "2026-09-02T09:00", "t": "ANKARA 4. SULH HUKUK MAHKEMESİ", "nu": 1},
    "h5": {"s": "ahaber", "d": "2026-09-02T09:00", "t": "İSTANBUL İCRA DAİRESİ", "nu": 1},
    "h6": {"s": "aa", "d": "2026-09-03T08:00", "t": "Ji bo ku êrîû hat dike"},
    "h7": {"s": "x", "d": "2026-09-03T08:00", "t": "Bugün hava güzel"},
}


class ExportsTest(unittest.TestCase):
    def test_notice_and_kurmanji_handling(self):
        events, stats = benchmark_events(CORE, ARTS, {})
        self.assertEqual([e["id"] for e in events], ["e1"])
        self.assertEqual(stats["notice_events"], 1)
        self.assertEqual(stats["kurmanji_dropped"], 1)

    def test_members_bloc_wire_flag_and_urls(self):
        events, _ = benchmark_events(CORE, ARTS, {"h1": "https://www.aa.com.tr/a"})
        m = {row[0]: row for row in events[0]["members"]}
        self.assertEqual(m["h1"], ["h1", "aa", "left", "2026-09-01T10:00", "https://www.aa.com.tr/a", 0])
        self.assertEqual(m["h2"][2], "right")
        self.assertEqual(m["h2"][5], 1)  # identical text to h1: wire copy
        self.assertEqual(m["h3"][2], "unplaced")  # no lean score
        self.assertIsNone(m["h3"][4])

    def test_no_headline_text_is_written(self):
        events, _ = benchmark_events(CORE, ARTS, {})
        self.assertNotIn("Dolar", repr(events))

    def test_feed_carries_per_outlet_figures_and_source(self):
        lab = {"lexicon_version": "1", "limits": ["L"], "2_agency": {"evidential": {"outlets": {
            "aa": {"k": 3, "n": 10, "rate": 0.3, "ci95": [0.1, 0.6]}}}}, "3_quotes": {},
            "8_deference": {"erdogan": {"titled_share": {"outlets": {}}}}}
        feed = outlet_feed(CORE, ARTS, lab)
        aa = feed["outlets"]["aa"]
        self.assertEqual((aa["name"], aa["bloc"], aa["headlines"]), ("AA", "left", 2))
        self.assertEqual(aa["figures"]["agency:evidential"]["ci95"], [0.1, 0.6])
        self.assertEqual(feed["source"], "validation/reference/turkishlab.json lexicon_version 1")
        self.assertIn("L", feed["caveats"])

    def test_urls_join_host_and_path(self):
        with tempfile.TemporaryDirectory() as d:
            import gzip
            import json
            (Path(d) / "u-2026-09.bin").write_bytes(gzip.compress(json.dumps(
                {"i": ["h1"], "hosts": ["www.aa.com.tr"], "h": [0], "u": ["haber/x-1"]}).encode()))
            self.assertEqual(urls_by_id(Path(d), ["2026-09"]), {"h1": "https://www.aa.com.tr/haber/x-1"})

    def test_out_inside_repo_is_refused_unless_allowed(self):
        inside = REPO / "exports-out"
        with self.assertRaises(ValueError):
            check_out(inside)
        self.assertEqual(check_out(inside, allow_repo=True), inside.resolve())
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(check_out(Path(d)), Path(d).resolve())
