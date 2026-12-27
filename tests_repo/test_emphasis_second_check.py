"""The second AI check of the published emphasis-framing findings stays in step with the data and quotes little."""
import json
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHECK = ROOT / "validation/reference/emphasis-second-check.json"


def published():
    d = json.loads((ROOT / "data/reference/biasguard-media.json").read_text(encoding="utf-8"))
    return {e["event"] for e in d["events"] if any(f["id"] == "emphasis-framing" for f in e["supported"])}


class SecondCheck(unittest.TestCase):
    def setUp(self):
        self.c = json.loads(CHECK.read_text(encoding="utf-8"))

    def test_covers_exactly_the_published_findings(self):
        self.assertEqual(set(self.c["events"]), published())
        self.assertEqual(self.c["summary"]["findings"], 91)

    def test_summary_matches_codes(self):
        codes = [tuple(v["codes"]) for v in self.c["events"].values()]
        real = Counter(sum(c == "A" for c in pair) for pair in codes)
        self.assertEqual((real[2], real[0], real[1]), (66, 15, 10))
        self.assertEqual(sum(a == b for a, b in codes), 79)
        s = self.c["summary"]
        self.assertEqual((s["both_real"], s["both_not"], s["split"], s["same_code"]), (66, 15, 10, 79))

    def test_reasons_quote_little(self):
        text = {json.loads(line)["event"]: json.loads(line)["text"].lower().split()
                for line in (ROOT / "runs/bgm82/inputs.jsonl").read_text(encoding="utf-8").splitlines()}
        for ev, v in self.c["events"].items():
            grams = {tuple(text[ev][i:i + 6]) for i in range(len(text[ev]) - 5)}
            for r in v["reasons"]:
                w = r.lower().split()
                hits = [w[i:i + 6] for i in range(len(w) - 5) if tuple(w[i:i + 6]) in grams]
                self.assertFalse(hits, f"{ev}: reason quotes six or more headline words")


if __name__ == "__main__":
    unittest.main()
