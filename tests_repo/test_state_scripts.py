"""scripts/push-state.sh against a local bare repository (no network): ADR 0004."""
import subprocess
import tempfile
import unittest
from pathlib import Path

PUSH = Path(__file__).resolve().parents[1] / "scripts" / "push-state.sh"


def git(*args, cwd=None):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


class PushStateTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.remote = self.tmp / "remote.git"
        git("init", "-q", "--bare", str(self.remote))

    def tearDown(self):
        subprocess.run(["rm", "-rf", str(self.tmp)], check=True)

    def state(self, name, content):
        d = self.tmp / name
        d.mkdir()
        (d / "core.bin").write_bytes(content)
        (d / "events-members.json").write_text("{}")
        return d

    def push(self, d, msg="Checked state"):
        return subprocess.run(["bash", str(PUSH), str(d), str(self.remote), msg], capture_output=True, text=True)

    def test_each_push_replaces_the_branch_with_one_commit(self):
        first, second = self.state("s1", b"one"), self.state("s2", b"two")
        self.assertEqual(self.push(first).returncode, 0)
        self.assertEqual(self.push(second, "Checked state (run 2)").returncode, 0)
        self.assertEqual(git("rev-list", "--count", "pipeline-state", cwd=self.remote), "1")  # history never grows
        self.assertEqual(git("show", "pipeline-state:core.bin", cwd=self.remote), "two")
        self.assertEqual(git("log", "-1", "--format=%s", "pipeline-state", cwd=self.remote), "Checked state (run 2)")
        self.assertFalse((second / ".git").exists())  # the uploaded state folder is left untouched

    def test_refuses_a_state_without_core_bin(self):
        d = self.tmp / "empty"
        d.mkdir()
        r = self.push(d)
        self.assertNotEqual(r.returncode, 0)
        self.assertIn("core.bin missing", r.stderr)
        self.assertEqual(git("branch", "--list", cwd=self.remote), "")  # nothing was pushed


if __name__ == "__main__":
    unittest.main()
