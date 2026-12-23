"""Slugs of publishers that recently gave stories and then stopped, comma-separated.

python silent_publishers.py part/backfill_status.json part/backfill.sqlite3

Silent: nothing found in this run and no new story stored for SILENT_HOURS. The database keeps a week of
stories, so publishers that never gave any (blocked sites) are not listed. Standard library only: the
workflow job that runs this installs nothing.
"""
import json
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timedelta
from pathlib import Path

SILENT_HOURS = 48  # over the 96 runs of Nov-Dec 2026: 6 alerts at 48 h, 17 at 24 h


def silent(status: dict, db: sqlite3.Connection) -> list[str]:
    cutoff = (datetime.fromisoformat(status["checked_at"]) - timedelta(hours=SILENT_HOURS)).isoformat()
    stopped = {slug for slug, last in db.execute("SELECT source, MAX(fetched_at) FROM articles GROUP BY source")
               if last < cutoff}
    return sorted(s["source"] for s in status["sources"] if not s["found"] and s["source"] in stopped)


if __name__ == "__main__":
    with closing(sqlite3.connect(sys.argv[2])) as database:
        print(",".join(silent(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")), database)))
