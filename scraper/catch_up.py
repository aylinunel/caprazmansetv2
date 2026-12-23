"""First day the 6-hourly collection should cover, so a run after downtime refills the gap.

python catch_up.py <ISO time of the last data/recent commit on backfill-data, or empty>

Starts at the window the last successful run itself used (its Türkiye date minus one day), so the
days in between are collected while outlets' rolling sitemaps still list them. Never earlier than
seven days ago, never later than yesterday (the normal two-day window, also used when there is no
prior run).
"""
import sys
from datetime import date, datetime, timedelta

from news import TURKEY_TIME

CAP_DAYS = 7  # the cached database and most rolling news sitemaps keep about a week


def start_day(last_run: str, today: date) -> date:
    yesterday = today - timedelta(days=1)
    try:
        last = datetime.fromisoformat(last_run.strip()).astimezone(TURKEY_TIME).date()
    except ValueError:
        return yesterday
    return min(yesterday, max(today - timedelta(days=CAP_DAYS), last - timedelta(days=1)))


if __name__ == "__main__":
    print(start_day(sys.argv[1] if len(sys.argv) > 1 else "", datetime.now(TURKEY_TIME).date()))
