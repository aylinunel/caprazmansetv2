import random
import tempfile
import unittest
from pathlib import Path

from openpyxl import load_workbook

from validation import handpack
from validation.handpack import __main__ as P

CATS = ["Ekonomi", "Spor", "Diğer"]
CARD = {"id": "labeling", "name": "Labeling", "definition": "d", "necessary_conditions": ["c"], "non_examples": ["n"]}


def fixture():
    events = [{"event": f"s{i}", "status": "review_complete", "uncertain": [],
               "supported": [{"id": "labeling"}] if i < 6 else []} for i in range(12)]
    inputs = {e["event"]: {"text": f"[sozcu · 10:00] Başlık {e['event']} a@b.com\n[sabah · 11:00] İkinci"} for e in events}
    p1, k1 = P.card_items({"events": events}, inputs, random.Random(1), cards=("labeling",), flagged=3, unflagged=3)
    coded = {"w1-s1": {"status": "agent_coded", "rows": [
        {"s": "ahaber", "hl": f"Satır {i}", "blame": b, "frame": "Spor"} for i, b in enumerate(["", "Bakan", "Bakan (ima)"] * 4)]}}
    p2, k2 = P.narrative_items(coded, {"categories": CATS, "frames": {}}, random.Random(1), n=6)
    rows = [{"id": i, "outlet": "aa", "text": f"Kazada {i} kişi hayatını kaybetti" if i % 2 else f"Bakan konuştu {i}",
             "key": str(i), "tags": {"death:agentless"} if i % 2 else set(), "event": i % 3} for i in range(20)]
    p3, k3 = P.wording_items(rows, n=6, measures=("2",))
    return p1, p2, p3, {"p1": k1, "p2": k2, "p3": k3}


class PackTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p1, cls.p2, cls.p3, cls.key = fixture()
        cls.dir = tempfile.TemporaryDirectory()
        cls.path = Path(cls.dir.name) / "reviewer-A.xlsx"
        P.write_workbook(cls.path, "A", [CARD], cls.p1, cls.p2, cls.p3, cls.key["p1"], CATS)

    @classmethod
    def tearDownClass(cls):
        cls.dir.cleanup()

    def filled(self, fill):
        """A copy of the blank workbook with fill(sheet title, row) applied to every item row."""
        wb = load_workbook(self.path)
        items = set(self.key["p1"]) | set(self.key["p2"]) | set(self.key["p3"])
        for ws in wb.worksheets:
            for row in ws.iter_rows(min_row=2):
                if row[0].value in items:
                    fill(ws.title, row)
        out = Path(self.dir.name) / "filled.xlsx"
        wb.save(out)
        return out

    @staticmethod
    def agree_all(title, row):
        if title.startswith(P.P1):
            row[1].value = "yes"
        elif title.startswith(P.P2):
            row[2].value, row[3].value = "none", "Spor"
        else:
            row[2].value = 1

    def test_blank_workbook_shows_no_outlet_flag_or_address(self):
        wb = load_workbook(self.path)
        text = " ".join(str(c.value) for ws in wb.worksheets[2:] for r in ws.iter_rows() for c in r if c.value)
        for leak in ("sozcu", "sabah", "a@b.com", "ai_flagged", "death:agentless"):
            self.assertNotIn(leak, text)
        self.assertEqual(set(P.read_answers(self.path, self.key, CATS).values()), {""})

    def test_flagged_and_unflagged_items_and_blocks(self):
        flags = [(v["block"], v["ai_flagged"]) for v in self.key["p1"].values()]
        self.assertEqual(sorted(flags), [(1, False), (1, False), (1, True), (1, True), (2, False), (2, True)])

    def test_missing_item_bad_value_and_other_pack_are_refused(self):
        def bad(title, row):
            self.agree_all(title, row)
            if row[0].value == "M001":
                row[1].value = "maybe"
            if row[0].value == "N001":
                row[0].value = "N999"
        with self.assertRaisesRegex(ValueError, "maybe.*N001.*N999"):
            P.read_answers(self.filled(bad), self.key, CATS)

    def test_score_counts_agreement_precision_and_leaves_unsure_out(self):
        a = P.read_answers(self.filled(self.agree_all), self.key, CATS)
        b = dict(a, M001="unsure", M002="no")
        report, disagreements, sheets = P.score(a, b, self.key)
        self.assertEqual((report["cards"]["both"], report["cards"]["items"]), (5, 6))
        self.assertEqual(disagreements, [["M002", "yes", "no"]])
        card, flagged = report["labeling"], sum(v["ai_flagged"] for i, v in self.key["p1"].items() if i not in ("M001", "M002"))
        self.assertEqual((card["ai_flagged_agreed"], card["ai_precision"]), (flagged, 1.0))
        self.assertEqual(report["frame"]["ai_agreement_weighted"], 1.0)
        self.assertEqual(report["measure 2"]["coded_by_both"], 6)
        self.assertEqual([r["coder"] for r in sheets["2"][2]], [""] * 6)

    def test_build_refuses_a_folder_inside_the_repo(self):
        with self.assertRaises(SystemExit):
            P.build(P.REPO / "validation" / "pack")
        self.assertFalse((P.REPO / "validation" / "pack").exists())

    def test_instructions_ship_with_the_module(self):
        for name in ("INSTRUCTIONS.md", "AGREEMENT.md"):
            self.assertTrue((Path(handpack.__file__).parent / name).is_file())


if __name__ == "__main__":
    unittest.main()
