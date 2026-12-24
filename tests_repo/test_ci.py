import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
WORKFLOWS = REPO / ".github/workflows"
WORKFLOW = WORKFLOWS / "checks.yml"

# Every folder that holds tests, and the workflow command that runs it. A new test folder must be added here
# (and to a workflow), so it cannot go silently unrun.
RUNNERS = {
    "pipeline/tests": ("checks.yml", "python -m unittest discover -s tests -v"),
    "biasguard": ("checks.yml", "python -m unittest discover -s biasguard -t . -v"),
    "tests_repo": ("checks.yml", "python -m unittest discover -s tests_repo -t . -v"),
    "validation/tests": ("checks.yml", "python -m unittest discover -s validation/tests -t . -v"),
    "validation/mesa_bias_expanded/tests": ("checks.yml", "python -m pytest -q"),
    "site/tests": ("checks.yml", "node --test site/tests/logic.test.cjs"),
    "scraper": ("scraper-backfill.yml", "python -m unittest -v"),  # runs on every PR that touches scraper/
}


class CiTest(unittest.TestCase):
    def test_every_suite_has_a_ci_step(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        for command in ("python -m unittest discover -s tests -v",
                        "python -m unittest discover -s biasguard -t . -v",
                        "node --test site/tests/logic.test.cjs",
                        "node site/tests/lint-page.cjs public",
                        "node site/tests/smoke.cjs public",
                        "python -m unittest discover -s tests_repo -t . -v",
                        "python -m unittest discover -s validation/tests -t . -v",
                        "python -m pytest -q",
                        "ruff check --no-cache ."):
            self.assertIn(command, text, command)

    def test_every_test_folder_has_a_runner(self):
        found = set()
        for f in REPO.rglob("*"):
            if any(p in f.parts for p in ("node_modules", "runs", ".git", "public")):
                continue
            if f.is_file() and (re.fullmatch(r"test_.*\.py", f.name) or f.name.endswith(".test.cjs")):
                found.add(str(f.parent.relative_to(REPO)))
        unmapped = {d for d in found if not any(d == k or d.startswith(k + "/") for k in RUNNERS)}
        self.assertEqual(unmapped, set(), "test folders with no CI runner: add them to RUNNERS and a workflow")
        for folder, (workflow, command) in RUNNERS.items():
            self.assertIn(command, (WORKFLOWS / workflow).read_text(encoding="utf-8"), folder)

    def test_workflow_is_read_only_and_secret_free(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        self.assertIn("contents: read", text)
        self.assertNotIn("secrets.", text)

    def test_daily_job_checks_before_it_publishes(self):
        text = (WORKFLOWS / "daily-analysis.yml").read_text(encoding="utf-8")
        order = [text.index(step) for step in ("python -m capraz_pipeline run ",
                                               "python -m capraz_pipeline.publish_checks",
                                               "node site/tests/smoke.cjs",
                                               "name: site",
                                               "name: state",
                                               "scripts/push-state.sh state")]
        self.assertEqual(order, sorted(order))
        self.assertNotIn("public/data/", text.split("Restore the day store")[1])  # never writes the frozen site
        self.assertIn("git push -qf", (REPO / "scripts/push-state.sh").read_text(encoding="utf-8"))

    def test_only_jobs_that_install_nothing_hold_write_tokens(self):
        # ADR 0004: pip/npm install scripts never share a job with a token that can push.
        text = (WORKFLOWS / "daily-analysis.yml").read_text(encoding="utf-8")
        top, jobs = text.split("\njobs:\n")
        self.assertIn("contents: read", top)
        save = jobs.split("\n  save-state:\n")[1].split("\n  notify:\n")[0]
        self.assertIn("needs: analyse", save)
        self.assertIn("contents: write", save)
        self.assertNotIn("pip install", save)
        self.assertNotIn("npm ", save)
        self.assertEqual(jobs.count("contents: write"), 1)

    def test_collector_push_job_runs_no_scraper_code_and_saves_the_cache_last(self):
        text = (WORKFLOWS / "scraper-collect-recent.yml").read_text(encoding="utf-8")
        top, jobs = text.split("\njobs:\n")
        self.assertIn("contents: read", top)
        self.assertNotIn("contents: write", top)
        collect, rest = jobs.split("\n  push:\n")
        push = rest.split("\n  notify:\n")[0]
        self.assertEqual(jobs.count("contents: write"), 1)
        self.assertIn("contents: write", push)
        self.assertIn("needs: collect", push)
        for banned in ("pip install", "npm ", "scraper/", "backfill.py", "export_compact"):
            self.assertNotIn(banned, push.split("Keep only the last week")[0], banned)
        # A failed push must not save the database, or that run's stories are never exported again.
        self.assertLess(push.index("git push -q origin backfill-data"), push.index("actions/cache/save@"))
        self.assertNotIn("actions/cache/save@", collect)
        self.assertNotIn("git push", collect)
        # The read token that finds the last committed run is used only before any package is installed.
        self.assertNotIn("GH_TOKEN", collect.split("pip install")[1])
        self.assertIn("status_summary.py part/backfill_status.json >> \"$GITHUB_STEP_SUMMARY\"", collect)

    def test_quick_backfill_pushes_from_a_job_that_runs_no_scraper_code(self):
        # The collect jobs read untrusted publisher pages with scraper code, so they hold no write token;
        # a separate job, which installs nothing and runs no scraper code, pushes their exports.
        text = (WORKFLOWS / "scraper-backfill.yml").read_text(encoding="utf-8")
        jobs = text.split("\njobs:\n")[1]
        collect = jobs.split("\n  collect:\n")[1].split("\n  push-parts:\n")[0]
        push = jobs.split("\n  push-parts:\n")[1].split("\n  merge:\n")[0]
        self.assertNotIn("contents: write", collect)
        self.assertNotIn("git push", collect)
        self.assertNotIn("GH_TOKEN", collect)
        self.assertIn("contents: write", push)
        self.assertIn("needs: [plan, collect]", push)
        for banned in ("pip install", "setup-python", "npm ", "python", "backfill.py", "export_compact"):
            self.assertNotIn(banned, push, banned)
        self.assertIn("git push -q origin backfill-data", push)

    def test_jobs_without_a_checkout_do_not_start_in_a_repo_folder(self):
        # A default working-directory exists only after a checkout; without one, bash cannot start.
        # The first push-parts run failed this way and left its exports unsaved.
        for f in WORKFLOWS.glob("*.yml"):
            top, jobs = f.read_text(encoding="utf-8").split("\njobs:\n")
            if "working-directory:" not in top:
                continue
            for job in re.split(r"\n(?=  [\w-]+:\n)", jobs):
                if "actions/checkout@" in job:
                    continue
                for step in re.split(r"\n(?=      - )", job)[1:]:
                    if re.search(r"(?m)^(      - |        )run:", step):
                        self.assertRegex(step, r"(?m)^        working-directory: \.(\s|$)", f"{f.name}: {step[:80]}")

    def test_failures_open_an_issue(self):
        for name in ("daily-analysis.yml", "scraper-collect-recent.yml"):
            notify = (WORKFLOWS / name).read_text(encoding="utf-8").split("\n  notify:\n")[1]
            self.assertIn("if: failure()", notify, name)
            self.assertIn("issues: write", notify, name)
            self.assertIn("gh issue create", notify, name)

    def test_silent_publishers_open_an_issue(self):
        text = (WORKFLOWS / "scraper-collect-recent.yml").read_text(encoding="utf-8")
        job = text.split("\n  silent:\n")[1].split("\n  notify:\n")[0]
        self.assertIn("needs: collect", job)  # not of push: a failed check never holds back the stories
        self.assertIn("persist-credentials: false", job)
        self.assertNotIn("pip install", job)
        check, issue = job.split("Open or update the silence issue")
        self.assertIn("silent_publishers.py", check)
        self.assertNotIn("github.token", check)
        self.assertIn("gh issue create", issue)
        self.assertIn("needs: [collect, push, silent]", text)  # a broken check is itself reported

    def test_pushing_jobs_install_locked_dependencies(self):
        for name in ("daily-analysis.yml", "scraper-collect-recent.yml"):
            text = (WORKFLOWS / name).read_text(encoding="utf-8")
            self.assertIn("--require-hashes -r", text, name)
            self.assertNotIn("npm i ", text, name)
        for name in WORKFLOWS.glob("*.yml"):
            self.assertNotIn("npm i --no-save", name.read_text(encoding="utf-8"), name.name)  # tools come from package-lock.json

    def test_locks_match_their_requirements(self):
        for folder in ("pipeline", "scraper"):
            pins = {l.split("==")[0].lower(): l.split("==")[1].strip()
                    for l in (REPO / folder / "requirements.txt").read_text().splitlines() if "==" in l}
            lock = (REPO / folder / "requirements.lock").read_text()
            for name, version in pins.items():
                self.assertRegex(lock, rf"(?im)^{re.escape(name)}=={re.escape(version)} \\", f"{folder}: {name} {version}")

    def test_every_action_is_pinned_to_a_commit(self):
        for f in WORKFLOWS.glob("*.yml"):
            for ref in re.findall(r"uses:\s*([^\s#]+)", f.read_text(encoding="utf-8")):
                self.assertRegex(ref, r"@[0-9a-f]{40}$", f"{f.name}: {ref}")


if __name__ == "__main__":
    unittest.main()
