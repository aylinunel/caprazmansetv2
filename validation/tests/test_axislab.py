import random
import unittest

import numpy as np

from validation.axislab.__main__ import centred, events, run, words

LEANS = {f"o{k}": 10 * k + 5 for k in range(9)}  # o0..o8, lean 5..85
UNPLACED = ["u_low", "u_high"]


def corpus(signal: bool, n_ev: int = 40):
    """Every outlet in every event; an outlet with lean L says 'hükümet' in L% of events when signal is on."""
    src = sorted(LEANS) + UNPLACED
    like = {**LEANS, "u_low": 15, "u_high": 80}
    rnd = random.Random(3)
    pack, E = {"i": [], "s": [], "t": [], "nu": []}, []
    for e in range(n_ev):
        ids = []
        for j, o in enumerate(src):
            hit = (e * 37 % 100) < like[o] if signal else rnd.random() < 0.5
            t = f"{o} kaynağı {'hükümet' if hit else 'muhalefet'} açıklaması yaptı"
            ids.append(f"{e}-{o}")
            pack["i"].append(ids[-1]), pack["s"].append(j), pack["t"].append(t), pack["nu"].append(0)
        E.append({"i": str(e), "a": ids})
    core = {"S": [{"s": o, "lean": v} for o, v in LEANS.items()], "E": E, "meta": {"packs": {"sources": src}}}
    return core, [pack]


class AxisTest(unittest.TestCase):
    def test_words_drop_seo_formulas(self):
        self.assertEqual(words("son dakika vali açıkladı canlı izle", {}), {"vali", "açıkladı"})

    def test_events_drop_wire_copies_kurmanji_and_notices(self):
        core = {"S": [{"s": "l", "lean": 10}, {"s": "r", "lean": 90}], "meta": {"packs": {"sources": ["l", "r"]}},
                "E": [{"i": "1", "a": ["a", "b", "c", "d", "e"]}]}
        pack = {"i": list("abcde"), "s": [0, 1, 1, 0, 1], "nu": [0, 0, 0, 0, 1],
                "t": ["Vali açıkladı", "Vali açıkladı", "Bakan konuştu", "Tevî barana zêde li Wanê ji hat", "İLAN"]}
        evs, _ = events(core, [pack], {})
        self.assertEqual({o: len(h) for o, h in evs[0].items()}, {"l": 1, "r": 1})  # wire copy, Kurmanji, notice out

    def test_rows_are_centred_within_each_event(self):
        evs, _ = events(*corpus(True), {})
        Z, ev, _, _, _ = centred(evs)
        for e in range(3):
            self.assertTrue(np.allclose(Z[ev == e].sum(axis=0), 0))

    def test_gate_passes_on_a_real_signal_and_places_unplaced_outlets(self):
        r = run(*corpus(True), boot=3)
        self.assertEqual(r["gate"], "pass")
        p = r["placements"]
        self.assertLess(p["u_low"]["score"], p["u_high"]["score"])

    def test_gate_fails_on_noise_and_writes_no_placements(self):
        r = run(*corpus(False), boot=3)
        self.assertEqual(r["gate"], "fail")
        self.assertNotIn("placements", r)


if __name__ == "__main__":
    unittest.main()
