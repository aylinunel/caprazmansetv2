import random
import tempfile
import unittest
from pathlib import Path

from validation.turkishlab import handcheck as H


def row(i, outlet, text, bloc="left", event=0):
    low = H.tr_lower(text)
    return {"id": i, "outlet": outlet, "bloc": bloc, "text": text, "key": low, "tags": H.tags(low), "event": event}


class SamplerTest(unittest.TestCase):
    def rows(self):
        rs = [row(i, f"o{i}", f"Kazada {i} kişi hayatını kaybetti", event=i % 5) for i in range(30)]
        return rs + [row(100 + i, f"p{i}", f"Bakan açıklama yaptı {i}", event=i % 5) for i in range(60)]

    def test_half_tagged_half_untagged_and_weights_restore_the_population(self):
        s = H.sample(self.rows(), "2", 20)
        self.assertEqual([bool(r["lab_tag"]) for r in s].count(True), 10)
        self.assertEqual(round(sum(r["w"] for r in s)), 90)  # 30 tagged + 60 untagged stand for themselves

    def test_wire_copy_is_sampled_once(self):
        rs = [row(i, f"o{i}", "Kazada 3 kişi hayatını kaybetti") for i in range(10)]
        self.assertEqual(len(H.sample(rs, "2", 20)), 1)

    def test_refuses_paths_inside_the_repo_and_accepts_outside(self):
        with self.assertRaises(SystemExit):
            H._outside_repo(H.REPO / "validation" / "tmp-sheet")
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(H._outside_repo(Path(d)), Path(d).resolve())

    def test_pairs_cross_blocs_within_one_event(self):
        rs = [row(1, "sol", "Başlık bir", "left", 1), row(2, "sag", "Başlık iki", "right", 1), row(3, "sag2", "Yalnız sağ", "right", 2)]
        p = H.pairs(rs, 10)
        self.assertEqual(len(p), 1)
        self.assertEqual({p[0]["a"]["bloc"], p[0]["b"]["bloc"]}, {"left", "right"})


class AgreeTest(unittest.TestCase):
    def sheet(self, coder, tagged):
        return [{"measure": "2", "id": str(i), "lab_tag": "death:sacred" if i in tagged else "", "w": "2" if i in tagged else "10",
                 "coder": c} for i, c in enumerate(coder)]

    def test_kappa_perfect_chance_and_disagreement(self):
        self.assertEqual(H.kappa([1, 0, 1, 0], [1, 0, 1, 0]), 1.0)
        self.assertEqual(H.kappa([1, 1, 0, 0], [1, 0, 1, 0]), 0.0)
        self.assertEqual(H.kappa([1, 0, 1, 0], [0, 1, 0, 1]), -1.0)

    def test_precision_recall_use_only_consensus_rows_and_weights(self):
        a = self.sheet(["1", "1", "0", "1", "0", ""], tagged={0, 1, 2})
        b = self.sheet(["1", "1", "0", "0", "0", "1"], tagged={0, 1, 2})
        r = H.agree(a, b)
        self.assertEqual((r["coded_by_both"], r["consensus"]), (5, 4))  # row 3 splits, row 5 is uncoded by A
        self.assertEqual(r["precision"], 0.667)  # tagged consensus rows 0,1,2 -> codes 1,1,0
        self.assertEqual(r["recall"], 1.0)  # consensus positives are rows 0,1, both tagged


class BradleyTerryTest(unittest.TestCase):
    def judged(self, strength, n=1500, seed=3):
        rnd, names = random.Random(seed), list(strength)
        out = []
        for _ in range(n):
            a, b = rnd.sample(names, 2)
            pa = strength[a] / (strength[a] + strength[b])
            out.append({"a_outlet": a, "b_outlet": b, "more_loaded": "A" if rnd.random() < pa else "B"})
        return out

    def test_recovers_the_true_order_with_intervals_that_separate_the_ends(self):
        res = H.bt(self.judged({"a": 8.0, "b": 4.0, "c": 2.0, "d": 1.0, "e": 0.25}), reps=100)
        self.assertEqual([r["outlet"] for r in res["outlets"]], list("abcde"))
        top, bottom = res["outlets"][0], res["outlets"][-1]
        self.assertGreater(top["ci95"][0], bottom["ci95"][1])
        self.assertAlmostEqual(top["score"] - res["outlets"][1]["score"], 0.69, delta=0.3)  # log(8/4)

    def test_unbeaten_outlet_stays_finite_and_ties_count_half(self):
        res = H.bt([{"a_outlet": "x", "b_outlet": "y", "more_loaded": "A"}] * 5, reps=20)
        self.assertTrue(all(abs(r["score"]) < 5 for r in res["outlets"]))
        tie = H.bt([{"a_outlet": "x", "b_outlet": "y", "more_loaded": "="}] * 5, reps=20)
        self.assertEqual({r["score"] for r in tie["outlets"]}, {0.0})


class GateTest(unittest.TestCase):
    LAB = {"limits": [], "2_agency": {"death:a": {"within_event": {"right_minus_left": -0.07, "ci95": [-0.1, -0.03]}}},
           "3_quotes": {"quote:own": {"within_event": {"right_minus_left": -0.07, "ci95": [-0.1, 0.03]}}},
           "6_languages": {"kurmanji_in_events": 6}}
    GOOD = {"coded_by_both": 180, "kappa": 0.7, "precision": 0.85, "recall": 0.5}

    def test_nothing_is_public_without_a_hand_check(self):
        g = H.gate(self.LAB, {})["measures"]
        self.assertEqual({m: v["public"] for m, v in g.items()}, {"2_agency": False, "3_quotes": False, "6_languages": False})
        self.assertIn("no_handcheck", g["2_agency"]["reasons"])
        self.assertIn("ci_includes_zero", g["3_quotes"]["reasons"])
        self.assertIn("no_within_event_ci", g["6_languages"]["reasons"])

    def test_public_needs_both_the_interval_and_each_threshold(self):
        ok = H.gate(self.LAB, {"2_agency": self.GOOD})["measures"]["2_agency"]
        self.assertTrue(ok["public"])
        self.assertEqual(ok["public_features"], ["death:a"])
        for bad, reason in (({"kappa": 0.59}, "kappa_low"), ({"precision": 0.79}, "precision_low"), ({"coded_by_both": 20}, "too_few_coded")):
            g = H.gate(self.LAB, {"2_agency": {**self.GOOD, **bad}})["measures"]["2_agency"]
            self.assertFalse(g["public"])
            self.assertEqual(g["reasons"], [reason])
        # a good hand check does not rescue an interval that includes 0
        self.assertFalse(H.gate(self.LAB, {"3_quotes": self.GOOD})["measures"]["3_quotes"]["public"])

    def test_committed_gate_file_matches_the_lab_and_has_every_measure_closed(self):
        import json
        g = json.loads(H.GATES.read_text(encoding="utf-8"))["measures"]
        self.assertEqual(sorted(g), sorted(k for f in (H.LAB, H.choices.OUT) for k in json.loads(f.read_text(encoding="utf-8")) if k[0].isdigit()))
        if not H.CHECKS.exists():
            self.assertFalse(any(v["public"] for v in g.values()))


class SheetTest(unittest.TestCase):
    def test_sheet_round_trips_turkish_text(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "s.csv"
            H._write(p, ["id", "headline"], [[1, "İstanbul’da şehit"]])
            self.assertEqual(H._read(p), [{"id": "1", "headline": "İstanbul’da şehit"}])


if __name__ == "__main__":
    unittest.main()
