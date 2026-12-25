import contextlib
import io
import gzip
import json
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

from capraz_pipeline import publish_checks as pc

VALID = "10000000146"  # checksum-valid test number, not a real person
TODAY = date(2026, 12, 13)


VALIDATION = {"classify": {"section": {"accuracy": .99}, "political": {"accuracy": .99}}, "cluster": {"pair_f1": .85}, "eventTopics": {"microF1": .76}}


def per_day(counts):
    """counts for consecutive days ending today (today is the partial day)."""
    return {(TODAY - timedelta(days=len(counts) - 1 - i)).isoformat(): n for i, n in enumerate(counts)}


def write_build(d: Path, days, members, title="Haber", lede="Spot"):
    d.mkdir(parents=True, exist_ok=True)
    newest = max(days)
    core = {"meta": {"perDay": days, "v2": {"activeSet": ["aa", "sabah"]}, "validation": VALIDATION},
            "FD": [{"s": "aa", "l": newest}, {"s": "sabah", "l": newest}]}
    (d / "core.bin").write_bytes(gzip.compress(json.dumps(core).encode()))
    (d / "a-2026-12.bin").write_bytes(gzip.compress(json.dumps({"t": [title]}).encode()))
    (d / "l-2026-12.bin").write_bytes(gzip.compress(json.dumps({"l": [lede, None]}).encode()))
    (d / "events-members.json").write_text(json.dumps(members))


class PublishChecksTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.members = {f"s{i}": [f"h{i}"] for i in range(100)}

    def check(self, days, members=None, prev_members=None, **kw):
        out, prev = self.tmp / "out", self.tmp / "prev"
        write_build(out, days, members or self.members, **kw)
        write_build(prev, days, prev_members or self.members)
        return pc.run(out, prev, out, TODAY)

    def test_normal_build_passes(self):
        self.assertEqual(self.check(per_day([100] * 9 + [10])), [])

    def test_first_run_without_previous_build_passes(self):
        write_build(self.tmp / "out", per_day([100] * 9 + [10]), self.members)
        self.assertEqual(pc.run(self.tmp / "out", None, self.tmp / "out", TODAY), [])

    def test_churn_against_seed_core_without_members_file(self):
        out, prev = self.tmp / "out", self.tmp / "prev"
        write_build(out, per_day([100] * 9 + [10]), {"s1": ["h1"]})
        prev.mkdir()
        core = {"E": [{"i": "s1", "a": ["h1"]}, {"i": "s2", "a": ["h2"]}]}
        (prev / "core.bin").write_bytes(gzip.compress(json.dumps(core).encode()))
        self.assertIn("event ids: 1 of 2", pc.run(out, prev, out, TODAY)[0])

    def test_seed_allows_the_one_time_corpus_change_but_not_more(self):
        out, prev = self.tmp / "out", self.tmp / "prev"
        prev.mkdir()
        core = {"E": [{"i": f"s{i}", "a": [f"h{i}"]} for i in range(100)]}
        (prev / "core.bin").write_bytes(gzip.compress(json.dumps(core).encode()))
        keep = lambda n: {f"s{i}": [f"h{i}"] for i in range(n, 100)}
        write_build(out, per_day([100] * 9 + [10]), keep(6))       # 6 % lost: as measured
        self.assertEqual(pc.run(out, prev, out, TODAY), [])
        write_build(out, per_day([100] * 9 + [10]), keep(11))      # 11 % lost: still blocked
        self.assertIn("event ids: 11 of 100", pc.run(out, prev, out, TODAY)[0])

    def test_volume_drop_fails(self):
        self.assertIn("volume", self.check(per_day([100] * 8 + [50, 10]))[0])

    def test_volume_spike_fails(self):
        self.assertIn("volume", self.check(per_day([100] * 8 + [150, 10]))[0])

    def test_half_collected_week_does_not_fail_the_normal_days_after_it(self):
        normal, gap = [100] * 9, [48, 49, 47, 37, 34, 65]
        self.assertEqual(self.check(per_day(normal + gap + [98, 10])), [])
        self.assertIn("volume", self.check(per_day(normal + gap[:1] + [10]))[0])  # the gap itself still fails

    def test_busy_days_after_a_half_collected_week_pass(self):
        # headlines (hundreds) of 24 Nov - 22 Dec 2026; 15-21 Dec pull the 14-day median down to 93
        counts = [int(n) for n in "141 144 136 124 98 91 111 108 116 117 122 109 97 131 135 147 135 121 101 94 121 92 57 58 56 44 41 77 117".split()]
        self.assertEqual(self.check(per_day(counts + [147, 10])), [])       # 9 Dec had 14,727
        self.assertIn("volume", self.check(per_day(counts + [50, 10]))[0])  # a gap still fails
        self.assertIn("volume", self.check(per_day(counts + [200, 10]))[0])

    def test_skip_volume_drops_only_the_volume_check(self):
        days = per_day([100] * 8 + [150, 10])
        self.check(days)
        out = self.tmp / "out"
        self.assertEqual(pc.run(out, self.tmp / "prev", out, TODAY, skip_volume=True), [])
        write_build(out, days, self.members, title=f"TC {VALID}")
        self.assertTrue(pc.run(out, self.tmp / "prev", out, TODAY, skip_volume=True)[0].startswith("privacy"))

    def test_skip_volume_flag_reaches_the_check(self):
        self.check(per_day([100] * 8 + [150, 10]))
        out = str(self.tmp / "out")
        args = [out, "--prev", str(self.tmp / "prev"), "--site", out, "--today", TODAY.isoformat()]
        with contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(pc.main(args), 1)
            self.assertEqual(pc.main(args + ["--skip-volume"]), 0)

    def test_stale_collection_fails(self):
        days = {(TODAY - timedelta(days=i)).isoformat(): 100 for i in range(2, 12)}
        self.assertTrue(any(f.startswith("freshness") for f in self.check(days)))

    def test_outlet_gone_fails(self):
        days = per_day([100] * 9 + [10])
        out = self.tmp / "out"
        write_build(out, days, self.members)
        core = pc._load(out / "core.bin")
        core["FD"][1]["l"] = "2026-12-01"
        (out / "core.bin").write_bytes(gzip.compress(json.dumps(core).encode()))
        self.assertEqual(pc.run(out, None, out, TODAY), ["outlets: no stories since 2026-12-12 from sabah"])

    def test_event_id_churn_fails(self):
        kept = {k: v for k, v in list(self.members.items())[3:]}
        self.assertIn("event ids: 3 of 100", self.check(per_day([100] * 9 + [10]), members=kept)[0])

    def test_small_churn_passes(self):
        kept = {k: v for k, v in list(self.members.items())[2:]}
        self.assertEqual(self.check(per_day([100] * 9 + [10]), members=kept), [])

    def test_national_id_fails(self):
        self.assertIn("privacy: 1", self.check(per_day([100] * 9 + [10]), lede=f"Kimlik No {VALID}")[0])
        self.assertIn("privacy: 1", self.check(per_day([100] * 9 + [10]), title=f"TC {VALID}")[0])

    def test_national_id_in_any_file_the_page_loads_fails(self):
        days = per_day([100] * 9 + [10])
        pack, rows = {"P": {"t": ["Haber"]}}, {"k": ["i", "t", "sum"], "c": [["s1"], ["Olay"], [None]]}
        dirty = {"P": {"t": [f"TC {VALID}"]}}
        site = self.tmp / "site"
        (site / "data").mkdir(parents=True)
        write_build(self.tmp / "out", days, self.members)
        for name, clean, bad in [("start", {"ST": {**pack, "R": rows}}, {"ST": {**pack, "R": {**rows, "c": [["s1"], ["Olay"], [f"TC {VALID}"]]}}}),
                                 ("index", {**pack, "R": rows}, {**dirty, "R": rows}), ("w-2026-W50", pack, dirty), ("r-2026-12", pack, dirty),
                                 ("wl-2026-W50", {"l": ["Spot"]}, {"l": [f"TC {VALID}"]}), ("rl-2026-12", {"l": ["Spot"]}, {"l": [f"TC {VALID}"]}),
                                 ("wu-2026-W50", {"u": [f"haber-{VALID}"]}, None)]:
            f = site / "data" / f"{name}.bin"
            if bad:
                f.write_bytes(gzip.compress(json.dumps(bad).encode()))
                self.assertEqual(pc.run(self.tmp / "out", None, site, TODAY), ["privacy: 1 national ID numbers in the site's files"], name)
            f.write_bytes(gzip.compress(json.dumps(clean).encode()))
            self.assertEqual(pc.run(self.tmp / "out", None, site, TODAY), [], name)

    def test_a_first_file_over_its_budget_fails(self):
        (self.tmp / "data").mkdir()
        (self.tmp / "data" / "start.bin").write_bytes(b"x" * 1_500_001)
        self.assertIn("size: start.bin", pc.sizes(self.tmp)[0])

    def test_a_build_without_its_accuracy_figures_fails(self):
        self.assertEqual(pc.validation({"meta": {"validation": VALIDATION}}), [])
        self.assertIn("event pair F1", pc.validation({"meta": {"validation": {**VALIDATION, "cluster": {}}}})[0])
        self.assertIn("section accuracy", pc.validation({"meta": {}})[0])

    def test_oversized_file_fails(self):
        out = self.tmp / "out"
        write_build(out, per_day([100] * 9 + [10]), self.members)
        with open(out / "big.bin", "wb") as f:
            f.truncate(pc.PACK_MAX + 1)
        self.assertEqual(pc.run(out, None, out, TODAY), [f"size: big.bin is {pc.PACK_MAX + 1} bytes"])


if __name__ == "__main__":
    unittest.main()
