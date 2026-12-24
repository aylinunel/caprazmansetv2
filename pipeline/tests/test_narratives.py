import json
import tempfile
import unittest
from pathlib import Path


class CardConditionsTest(unittest.TestCase):
    def test_words_are_lowered_the_turkish_way(self):
        from capraz_pipeline.narratives import _words
        self.assertEqual(_words("KIZIL İSTANBUL"), _words("kızıl istanbul"))

    def test_only_cards_with_findings_are_shipped_with_their_conditions(self):
        from capraz_pipeline.narratives import _card_conditions
        core = {"BG": {"events": [{"supported": [], "uncertain": [{"id": "framing-effect"}]}]},
                "BGM": {"events": [], "pending": {"events": [{"supported": [{"id": "labeling"}], "uncertain": []}]}}}
        got = _card_conditions(core)
        self.assertEqual(sorted(got), ["framing-effect", "labeling"])
        self.assertTrue(got["framing-effect"]["c"] and got["labeling"]["n"])

    def test_merge_ships_blind_packets_without_the_key_and_narrative_quality(self):
        from capraz_pipeline.config import REPO
        from capraz_pipeline.narratives import merge
        core = {}
        merge(core)
        self.assertEqual(core.get("BLIND"), json.loads((REPO / "data/reference/blind-packets.json").read_text(encoding="utf-8")))
        self.assertNotIn("ai_shown", json.dumps(core["BLIND"]))
        self.assertEqual(core.get("NQ"), json.loads((REPO / "data/reference/narrative-quality.json").read_text(encoding="utf-8")))

    def test_examples_never_include_an_event_of_the_batch(self):
        from capraz_pipeline.narratives import tasks
        gold = [{"key": k, "q": {}, "rows": [{"s": "a", "hl": "H"}], "score": s} for k, s in (("g1", 3.0), ("g2", 2.0), ("g3", 1.0))]
        items = [{"event": "g1", "week": "w1", "title": "t", "headlines": []}]
        with tempfile.TemporaryDirectory() as d:
            b = json.loads(tasks(items, gold, Path(d), batch=12, n_examples=2)[0].read_text())
        self.assertEqual([x["key"] for x in b["examples"]], ["g2", "g3"])
        self.assertEqual(b["events"][0]["event"], "g1")
        self.assertIn("frame", b["dimensions"])

    def test_example_without_headlines_is_never_chosen(self):
        from capraz_pipeline.narratives import tasks
        row = {"s": "a", "hl": "H", "frame": "F"}
        gold = [{"key": "nohl", "q": {}, "rows": [{"s": "a", "frame": "F"}], "score": 9.0},
                {"key": "empty", "q": {}, "rows": [], "score": 8.0},
                {"key": "ok", "q": {}, "rows": [row], "score": 1.0}]
        items = [{"event": "x", "week": "w1", "title": "t", "headlines": []}]
        with tempfile.TemporaryDirectory() as d:
            b = json.loads(tasks(items, gold, Path(d))[0].read_text())
        self.assertEqual([x["key"] for x in b["examples"]], ["ok"])

    def test_tasks_split_events_into_batches(self):
        from capraz_pipeline.narratives import tasks
        items = [{"event": f"e{i}", "week": "w1", "title": "t", "headlines": []} for i in range(5)]
        with tempfile.TemporaryDirectory() as d:
            files = tasks(items, [], Path(d), batch=2)
        self.assertEqual([f.name for f in files], ["batch-1.json", "batch-2.json", "batch-3.json"])


class ReferenceNarratives(unittest.TestCase):
    def test_smoke_event_keeps_its_coded_summary(self):
        # site/tests/smoke.cjs opens #/olay?e=s4374 and expects its "Ayrışan nokta" split panels. The 8.2 coding
        # of this event (and 23 others) lived only in the 8.2 core.bin until it was restored to this file.
        from capraz_pipeline import narratives
        n = json.loads(narratives.OUT.read_text(encoding="utf-8"))["N"]
        self.assertEqual(n["w9-s4374"]["ev"], "s4374")
        self.assertTrue(n["w9-s4374"]["q"]["differ"])


if __name__ == "__main__":
    unittest.main()


class WeeklyTest(unittest.TestCase):
    def test_weeks_after_w11_are_whole_saturday_to_friday_weeks(self):
        from capraz_pipeline.narratives import weeks
        self.assertEqual(weeks("2026-11-19")[-1][0], "w11")
        got = weeks("2026-12-11")[-4:]
        self.assertEqual([w[0] for w in got], ["w12", "w13", "w14", "w15"])
        self.assertEqual(got[0], ("w12", "14–20 Kasım", "2026-11-14", "2026-11-20"))
        self.assertEqual(got[2][1], "28 Kasım–4 Aralık")

    def test_finalize_writes_only_the_new_week_and_keeps_the_others(self):
        from unittest import mock
        from capraz_pipeline import narratives
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            out = d / "out.json"
            old = {"N": {"w11-e1": {"w": "w11", "rows": []}}, "NW": [{"k": "w11", "l": "x", "keys": ["w11-e1"], "pool": 1}]}
            out.write_text(json.dumps(old))
            hl = [{"s": s, "hl": f"başlık {s}"} for s in ("a", "b", "c")]
            (d / "candidates.json").write_text(json.dumps([
                {"event": "e1", "week": "w11", "headlines": hl}, {"event": "e2", "week": "w12", "headlines": hl}]))
            (d / "coded").mkdir()
            rows = [{"s": s, "frame": f, "blame": b} for s, f, b in (("a", "ekonomi", "hükümet"), ("b", "güvenlik", "muhalefet"), ("c", "ekonomi", "dış güçler"))]
            for e in ("e1", "e2"):
                (d / "coded" / f"{e}.json").write_text(json.dumps({"q": {"happened": "olay"}, "rows": rows}))
            with mock.patch.object(narratives, "OUT", out):
                self.assertEqual(narratives.finalize(d), {"w12": (1, 1)})
            got = json.loads(out.read_text())
            self.assertEqual([w["k"] for w in got["NW"]], ["w11", "w12"])
            self.assertEqual(got["N"]["w11-e1"], old["N"]["w11-e1"])  # w11 not recoded
            self.assertEqual(got["N"]["w12-e2"]["status"], "agent_coded")
