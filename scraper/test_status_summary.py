import unittest

from status_summary import summary


def src(name, status, found=0, errors=0):
    return {"name": name, "status": status, "found": found, "errors": [{"error": "x"}] * errors}


class SummaryTests(unittest.TestCase):
    def test_lists_only_unfinished_publishers_worst_first(self):
        out = summary({"sources": [src("B", "partial", 5, 2), src("A", "complete", 40), src("C", "error", 0, 1),
                                   src("D", "no_articles"), src("E", "timeout", 3)]})
        self.assertIn("**3 of 5 publishers did not finish**", out)
        table = [line for line in out.splitlines() if line.startswith("| ") and not line.startswith("| Publisher")]
        self.assertEqual(table, ["| B | partial | 5 | 2 |", "| E | timeout | 3 | 0 |", "| C | error | 0 | 1 |"])

    def test_all_finished(self):
        self.assertEqual(summary({"sources": [src("A", "complete", 1)]}), "All 1 publishers finished.\n")

    def test_refused_publishers_are_named_but_do_not_count_as_unfinished(self):
        out = summary({"sources": [src("A", "complete", 1), src("Z", "refused"), src("Y", "refused")]})
        self.assertTrue(out.startswith("All 1 publishers finished."))
        self.assertIn("2 refused robots.txt (HTTP 403), so they were not collected: Y, Z.", out)

    def test_finished_publishers_with_empty_days_are_listed_worst_first(self):
        a, b, c = src("A", "ok", 40), src("B", "ok", 3), src("C", "ok", 9)
        a["days_empty"], b["days_empty"], c["days_empty"] = 2, 5, 0
        out = summary({"sources": [a, b, c, src("D", "ok", 7)]})  # D has no days_empty: older status file
        self.assertTrue(out.startswith("All 4 publishers finished."))
        self.assertIn("2 finished publishers have days with no stories", out)
        table = [line for line in out.splitlines() if line.startswith("| ") and not line.startswith("| Publisher")]
        self.assertEqual(table, ["| B | 5 | 3 |", "| A | 2 | 40 |"])

    def test_thin_publishers_do_not_count_as_unfinished(self):
        a = src("A", "ok", 4)
        a["days_empty"] = 1
        out = summary({"sources": [a, src("B", "partial", 2)]})
        self.assertIn("**1 of 2 publishers did not finish**", out)
        self.assertIn("| A | 1 | 4 |", out)

    def test_error_text_is_never_shown(self):
        s = src("B", "error")
        s["errors"] = [{"url": "https://example.test/secret-path", "error": "TimeoutError: boom"}]
        out = summary({"sources": [s]})
        self.assertNotIn("example.test", out)
        self.assertNotIn("boom", out)


if __name__ == "__main__":
    unittest.main()
