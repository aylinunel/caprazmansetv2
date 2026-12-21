import json
import tempfile
import unittest
from pathlib import Path

from validation.simbench.__main__ import FILES, OUT, evaluate, fingerprint, load, read

TOPICS = ["İzmir'de deprem korkuttu", "Merkez Bankası faizi sabit tuttu", "Milli takım İtalya'yı yendi",
          "Akaryakıta yeni zam geldi", "Meclis bütçeyi kabul etti", "İstanbul'da kar yağışı başladı",
          "Borsa güne yükselişle başladı", "Asgari ücret açıklandı"]


def pairs():
    """Positives: a headline and its words reordered. Negatives: two different topics."""
    pos = [(t, " ".join(reversed(t.split()))) for t in TOPICS]
    neg = [(TOPICS[i], TOPICS[(i + 3) % len(TOPICS)]) for i in range(len(TOPICS))]
    return pos, neg


def splits(test_labels="1"):
    pos, neg = pairs()
    whole = [[a, b, "4", "4,5", "1"] for a, b in pos] + [[a, b, "4", "0,5", "0"] for a, b in neg]
    train = [[a, b, "1"] for a, b in pos[:4]] + [[a, b, "0"] for a, b in neg[:4]]
    test = [[a, b, test_labels] for a, b in pos[4:]] + [[a, b, "0"] for a, b in neg[4:]]
    return {"whole": whole, "train": train, "test": test}


class SimbenchTest(unittest.TestCase):
    def test_bare_double_quotes_do_not_merge_rows(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "f.txt"
            p.write_text('A\tB\tC\n"Zam" geldi\tzam\t1\nbir\t"iki\t0\nüç\tdört\t1\n', encoding="utf-8")
            self.assertEqual([r[2] for r in read(p)], ["1", "0", "1"])

    def test_sha_mismatch_names_both_hashes_and_no_sentence(self):
        with tempfile.TemporaryDirectory() as d:
            for name, _ in FILES.values():
                (Path(d) / name).write_text("A\tB\tC\ngizli cümle\tbaşka\t1\n", encoding="utf-8")
            with self.assertRaises(SystemExit) as cm:
                load(Path(d))
            msg = str(cm.exception)
            self.assertIn(FILES["whole"][1], msg)
            self.assertNotIn("gizli", msg)

    def test_missing_file_is_an_error(self):
        with tempfile.TemporaryDirectory() as d, self.assertRaises(FileNotFoundError):
            load(Path(d))

    def test_repeats_dropped_and_train_pairs_removed_from_test(self):
        s = splits()
        s["whole"] += [s["whole"][0][:4] + ["0"]]  # same pair, conflicting rating
        s["test"] += [s["train"][0]]
        res = evaluate(s, 0.33, boot=50)
        self.assertEqual(res["pairs"]["dropped_repeats"], 2)
        self.assertEqual(res["pairs"]["whole"], 15)
        self.assertEqual(res["pairs"]["test_also_in_train"], 1)
        self.assertEqual(res["pairs"]["test"], 8)

    def test_separable_pairs_score_perfectly_and_threshold_comes_from_train(self):
        res = evaluate(splits(), 0.33, boot=50)
        self.assertEqual(res["auc_whole"], 1.0)
        self.assertEqual(res["train_at_best"]["f1"], 1.0)
        self.assertEqual(evaluate(splits(test_labels="0"), 0.33, boot=50)["best_threshold_on_train"],
                         res["best_threshold_on_train"])

    def test_output_has_numbers_only_and_is_deterministic(self):
        res = evaluate(splits(), 0.33, boot=50)
        text = json.dumps(res, ensure_ascii=False)
        self.assertFalse(any(w in text for t in TOPICS for w in t.split()))
        self.assertEqual(res, evaluate(splits(), 0.33, boot=50))

    def test_committed_result_matches_current_vectors_and_threshold(self):
        ref = json.loads(OUT.read_text(encoding="utf-8"))
        self.assertEqual(ref["fingerprint"], fingerprint(),
                         "cluster.vectors() or the threshold changed: rerun python -m validation.simbench --tupc-dir <dir>")
        self.assertFalse(any(k in ref for k in ("sentences", "rows")))


if __name__ == "__main__":
    unittest.main()
