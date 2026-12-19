import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

import merge_results


def part(root, name, rows, statuses):
    folder = Path(root, name)
    folder.mkdir()
    db = sqlite3.connect(folder / "backfill.sqlite3")
    db.executescript(merge_results.SCHEMA)
    db.executemany("INSERT INTO articles VALUES (?,?,?,?,?,?,?)",
                   [(f"{s}|{u}", s, u, "T", "2026-09-02", "2026-09-03", json.dumps({"url": u})) for s, u in rows])
    db.executemany("INSERT INTO backfill_pages VALUES (?,?,?,?,?)", [(s, u + "/old", "", 2, "2026-09-03") for s, u in rows])
    db.commit()
    db.close()
    (folder / "backfill_status.json").write_text(json.dumps({"checked_at": statuses[0]["checked_at"], "sources": statuses}))


class MergeTests(unittest.TestCase):
    def test_shared_story_kept_once_and_newest_status_wins(self):
        with tempfile.TemporaryDirectory() as tmp:
            parts, out = Path(tmp, "parts"), Path(tmp, "out")
            parts.mkdir()
            part(parts, "a", [("x", "https://x.com/1"), ("x", "https://x.com/2")],
                 [{"source": "x", "checked_at": "2026-09-03T01:00:00", "status": "partial"}])
            part(parts, "b", [("x", "https://x.com/2"), ("y", "https://y.com/1")],
                 [{"source": "x", "checked_at": "2026-09-03T02:00:00", "status": "ok"},
                  {"source": "y", "checked_at": "2026-09-03T02:00:00", "status": "ok"}])
            self.assertEqual(merge_results.merge(parts, out), {"articles": 3, "sources": 2})
            merged = sqlite3.connect(out / "backfill.sqlite3")
            self.assertEqual(merged.execute("SELECT COUNT(*) FROM backfill_pages").fetchone()[0], 3)  # checked pages travel too
            self.assertEqual(merged.execute("SELECT DISTINCT tries FROM backfill_pages").fetchall(), [(2,)])  # with their retry count
            merged.close()
            self.assertEqual(len((out / "backfill.jsonl").read_text().splitlines()), 3)
            statuses = {s["source"]: s for s in json.loads((out / "backfill_status.json").read_text())["sources"]}
            self.assertEqual((statuses["x"]["status"], statuses["x"]["stored_total"]), ("ok", 2))


if __name__ == "__main__":
    unittest.main()
