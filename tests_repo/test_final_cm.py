"""scripts/final_cm.py: the Final CM build on synthetic data (no network)."""
import base64
import gzip
import hashlib
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("final_cm", Path(__file__).resolve().parents[1] / "scripts" / "final_cm.py")
fc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fc)


class FinalCmTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.data = self.tmp / "data"
        self.data.mkdir()
        self.pack = gzip.compress(json.dumps({"t": ["x"]}).encode())
        (self.data / "a-2026-12.bin").write_bytes(self.pack)
        (self.data / "core.bin").write_bytes(gzip.compress(b"{}"))

    def test_build_makes_the_artifact_page(self):
        out = fc.build(self.data, self.tmp / "out")
        s = (out / "index.html").read_text(encoding="utf-8")
        self.assertEqual(s.count("<title>Final CM</title>"), 1)
        self.assertIn('name="claude:search"', s)
        self.assertLess(s.index('CM_PACK_SUFFIX = ".txt"'), s.index(fc.LOADER))
        self.assertEqual(base64.b64decode((out / "data" / "a-2026-12.bin.txt").read_text()), self.pack)
        self.assertFalse(list((out / "data").glob("*.bin")))

    def test_only_files_that_differ_from_live_are_listed(self):
        out = fc.build(self.data, self.tmp / "out")
        sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
        live = [{"path": p.relative_to(out).as_posix(), "sha256": sha(p)}
                for p in out.rglob("*") if p.is_file() and p.parent.name != "data"]
        live.append({"path": "data/core.bin.txt", "sha256": "old"})  # a-2026-12 is not live yet
        names = {p.relative_to(out).as_posix() for p in fc.changed(out, live)}
        self.assertEqual(names, {"data/core.bin.txt", "data/a-2026-12.bin.txt"})

    def test_batches_stay_under_the_publish_limit(self):
        files = []
        for i, n in enumerate([50, 30, 30, 20]):
            f = self.tmp / f"f{i}"
            f.write_bytes(b"x" * n)
            files.append(f)
        groups = fc.batches(files, limit=60)
        self.assertEqual(sorted(len(g) for g in groups), [1, 1, 2])
        self.assertTrue(all(sum(f.stat().st_size for f in g) <= 60 for g in groups))
        self.assertEqual(sum(len(g) for g in groups), 4)


if __name__ == "__main__":
    unittest.main()
