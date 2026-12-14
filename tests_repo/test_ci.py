import unittest
from pathlib import Path

WORKFLOW = Path(__file__).resolve().parents[1] / ".github/workflows/checks.yml"


class CiTest(unittest.TestCase):
    def test_every_suite_has_a_ci_step(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        for command in ("python -m unittest discover -s tests -v",
                        "python -m unittest biasguard.test_news -v",
                        "python -m unittest biasguard.test_routing -v",
                        "python -m unittest biasguard.test_catalog_media -v",
                        "node --test site/tests/logic.test.cjs",
                        "node site/tests/smoke.cjs public",
                        "python -m unittest discover -s tests_repo -t . -v",
                        "python -m unittest discover -s validation/tests -t . -v",
                        "python -m pytest -q"):
            self.assertIn(command, text, command)

    def test_workflow_is_read_only_and_secret_free(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("contents: read", text)
        self.assertNotIn("secrets.", text)

    def test_daily_job_checks_before_it_publishes(self):
        text = (WORKFLOW.parent / "daily-analysis.yml").read_text(encoding="utf-8")
        order = [text.index(step) for step in ("python -m capraz_pipeline run ",
                                               "python -m capraz_pipeline.publish_checks",
                                               "node site/tests/smoke.cjs",
                                               "upload-artifact@", "git push -qf")]
        self.assertEqual(order, sorted(order))
        self.assertNotIn("public/data/", text.split("Restore the day store")[1])  # never writes the frozen site


if __name__ == "__main__":
    unittest.main()
