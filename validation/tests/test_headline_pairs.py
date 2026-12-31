"""The fixed snapshot behind Anlatım › Sözcük seçimi's job-title and death-verb findings: its sums must hold and its
sentences (site/js/v7/sozcuk.js) must stay true of it."""
import json
import unittest
from pathlib import Path

DATA = json.loads((Path(__file__).parents[1] / "reference" / "headline-pairs.json").read_text(encoding="utf-8"))


class HeadlinePairs(unittest.TestCase):
    def test_job_counts_add_up(self):
        jobs = DATA["jobs"]
        for r in jobs["rows"]:
            self.assertEqual(sum(r["topics"]), r["stories"], r["job"])
        self.assertEqual(sum(r["stories"] for r in jobs["rows"]), jobs["stories"])
        self.assertEqual(sum(r["men_stories"] for r in jobs["rows"]), jobs["men_stories"])
        self.assertEqual(sum(jobs["topics"]), jobs["stories"])
        self.assertGreater(jobs["stories"], jobs["men_stories"])  # "Çoğunlukla “kadın”."

    def test_death_verb_sentences_hold(self):
        death = DATA["death"]
        diken = next(o for o in death["outlets"] if o["name"] == "Diken")
        self.assertGreater(diken["lo"][0], 0)
        gaps = {o["name"]: o["self"][0] - o["others"][0] for o in death["outlets"]}
        del gaps[death["questions"]["outlet"]]
        self.assertEqual(max(gaps, key=gaps.get), "Diken")  # "en büyük fark Diken’de"
        # "no left–right gap survives seven tests": Bonferroni at 0.05 / 7
        self.assertTrue(all(p >= 0.05 / len(death["verbs"]) for _, p in death["left_right"]))

    def test_holds_counts_only(self):
        keys = {k for r in DATA["jobs"]["rows"] + DATA["death"]["outlets"] for k in r}
        self.assertEqual(keys, {"job", "named", "women", "stories", "men_stories", "topics", "old_named", "old_women",
                                "name", "side", "n", "self", "others", "lo", "hi"})


if __name__ == "__main__":
    unittest.main()
