import json
import tempfile
import unittest
from pathlib import Path

from validation.turkishlab import hostility, spread
from validation.turkishlab.__main__ import gap


class HostilityTest(unittest.TestCase):
    def data(self):
        rows = []
        for c in ("a", "b", "c"):
            for k in range(30):
                rows.append((c, f"aptal rezil {c}{k} defol git pis herif", 0))   # offensive
                rows.append((c, f"güzel bir gün {c}{k} teşekkürler saygılar", 2))  # neutral
        return rows

    def test_loads_labels_and_ranks_held_out_configs(self):
        with tempfile.TemporaryDirectory() as d:
            for c in ("a", "b", "c"):
                Path(d, c).mkdir()
                Path(d, c, "train.jsonl").write_text(
                    "\n".join(json.dumps({"baslik": "x", "text": t, "label": y}) for cc, t, y in self.data() if cc == c),
                    encoding="utf-8")
            texts, y, cfg = hostility.load(Path(d))
            self.assertEqual((len(y), int(y.sum()), set(cfg)), (180, 90, {"a", "b", "c"}))
            transform, X = hostility.fit_text(texts)
            res = hostility.by_config(X, y, cfg)
            self.assertGreater(res["pooled_auc"], 0.95)
            self.assertEqual(set(res["per_config"]), {"a", "b", "c"})
            m = hostility.classify(X, y)
            hi, lo = m.decision_function(transform(["aptal herif defol", "teşekkürler güzel gün"]))
            self.assertGreater(hi, lo)

    def test_apply_scores_only_headlines_naming_a_group_and_is_not_validated(self):
        with tempfile.TemporaryDirectory() as d:
            for c in ("a", "b", "c"):
                Path(d, c).mkdir()
                Path(d, c, "t.jsonl").write_text("\n".join(json.dumps({"baslik": "x", "text": t, "label": y})
                                                          for cc, t, y in self.data() if cc == c), encoding="utf-8")
            core = {"S": [{"s": "sol", "lean": 10}, {"s": "sag", "lean": 90}], "meta": {"packs": {"sources": ["sol", "sag"]}},
                    "E": [{"a": ["1", "2", "3"]}]}
            packs = [{"i": ["1", "2", "3"], "s": [0, 1, 1],
                      "t": ["Mülteciler hakkında güzel bir gün", "Mülteciler aptal herif defol", "Borsa güne yükselişle başladı"]}]
            res = hostility.section(Path(d), core, packs, gap)
            self.assertIs(res["validated"], False)
            self.assertEqual(res["headlines"]["group_headlines"], 2)
        self.assertFalse(hostility.section(None, {}, [], gap)["run"])


class SpreadTest(unittest.TestCase):
    def test_first_user_of_a_phrase_absent_from_aa_is_the_introducer_and_batch_stamps_are_skipped(self):
        outlets = ["aa", "sol", "sag", "mid", "batcher"]
        core = {"S": [{"s": "sol", "lean": 10}, {"s": "sag", "lean": 90}, {"s": "mid", "lean": 50}, {"s": "batcher", "lean": 90}],
                "meta": {"packs": {"sources": outlets}}, "E": [{"a": ["1", "2", "3", "4", "5"]}]}
        packs = [{"i": ["1", "2", "3", "4", "5"], "s": [0, 1, 2, 3, 4],
                  "t": ["Bakan açıklama yaptı", "Sert çıkış yapıldı: kritik hamle", "Kritik hamle sonrası gündem",
                        "Kritik hamle tartışılıyor", "Kritik hamle ilk kez"],
                  "d": ["2026-09-01T10:01", "2026-09-01T10:05", "2026-09-01T10:09", "2026-09-01T10:12", "2026-09-01T00:00"]}]
        # the batcher's 00:00 slot is a batch minute only if it holds >= 20 headlines; pad that slot with other headlines
        pad = {"i": [f"p{k}" for k in range(25)], "s": [4] * 25, "t": ["Başka haber"] * 25, "d": ["2026-09-02T00:00"] * 25}
        res = spread.run(core, packs + [pad], {"sol": 10, "sag": 90, "mid": 50, "batcher": 90}, min_phrases=1)
        self.assertEqual(res["phrases_with_a_clear_first_user"], 1)  # "kritik hamle"; the batcher stamped 00:00 is no first user
        self.assertEqual(res["top_introducers"][0]["outlet"], "sol")
        self.assertEqual(res["top_introducers_by_bloc"], {"left": 1, "right": 1, "mid": 1})
        self.assertEqual(spread.run(core, packs + [pad], {}, )["top_introducers"], [])  # one phrase is below MIN_PHRASES

    def test_ranking_needs_enough_phrases(self):
        self.assertEqual(spread.MIN_PHRASES, 20)
        self.assertFalse(spread.run({"S": [], "meta": {"packs": {"sources": ["aa"]}}, "E": []},
                                    [{"i": ["1"], "s": [0], "t": ["x"]}], {})["run"])


if __name__ == "__main__":
    unittest.main()
