import sqlite3
import unittest
from contextlib import closing
from datetime import datetime, timedelta, timezone

from silent_publishers import silent

NOW = datetime(2026, 12, 23, 12, tzinfo=timezone.utc)


class SilentTests(unittest.TestCase):
    def check(self, found, *hours_ago):
        """silent() for one publisher whose stored stories were fetched the given hours before the run."""
        with closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE articles (source TEXT, fetched_at TEXT)")
            db.executemany("INSERT INTO articles VALUES ('aa', ?)",
                           [((NOW - timedelta(hours=h)).isoformat(),) for h in hours_ago])
            return silent({"checked_at": NOW.isoformat(), "sources": [{"source": "aa", "found": found}]}, db)

    def test_publisher_that_stopped_over_two_days_ago_is_silent(self):
        self.assertEqual(self.check(0, 100, 49), ["aa"])

    def test_a_short_gap_is_not_silence(self):
        self.assertEqual(self.check(0, 100, 47), [])

    def test_publisher_that_never_gave_stories_is_not_newly_silent(self):
        self.assertEqual(self.check(0), [])

    def test_refused_publishers_are_known_blocks_unless_they_just_started_refusing(self):
        with closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE articles (source TEXT, fetched_at TEXT)")
            db.execute("INSERT INTO articles VALUES ('new', ?)", ((NOW - timedelta(hours=60)).isoformat(),))
            sources = [{"source": slug, "status": "refused", "found": 0} for slug in ("old", "new")]
            self.assertEqual(silent({"checked_at": NOW.isoformat(), "sources": sources}, db), ["new"])

    def test_publisher_found_again_after_a_collector_outage_is_not_silent(self):
        self.assertEqual(self.check(5, 100), [])


if __name__ == "__main__":
    unittest.main()
