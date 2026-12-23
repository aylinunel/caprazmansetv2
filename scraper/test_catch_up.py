import unittest
from datetime import date

from catch_up import start_day

TODAY = date(2026, 12, 23)


class StartDayTests(unittest.TestCase):
    def test_no_prior_state_keeps_the_two_day_window(self):
        self.assertEqual(start_day("", TODAY), date(2026, 12, 22))
        self.assertEqual(start_day("not a date", TODAY), date(2026, 12, 22))

    def test_no_gap_keeps_the_two_day_window(self):
        self.assertEqual(start_day("2026-12-23T03:29:58Z", TODAY), date(2026, 12, 22))
        self.assertEqual(start_day("2026-12-22T23:29:58Z", TODAY), date(2026, 12, 22))  # 02:29 on the 23rd in Türkiye

    def test_gap_refills_from_the_last_runs_own_window(self):
        # Last push on the 18th (Türkiye time) covered the 17th and 18th; start there so nothing in between is missed.
        self.assertEqual(start_day("2026-12-18T10:00:00Z", TODAY), date(2026, 12, 17))

    def test_gap_longer_than_the_cap_stops_at_seven_days(self):
        self.assertEqual(start_day("2026-11-01T10:00:00Z", TODAY), date(2026, 12, 16))

    def test_a_clock_ahead_of_today_keeps_the_two_day_window(self):
        self.assertEqual(start_day("2026-12-30T10:00:00Z", TODAY), date(2026, 12, 22))


if __name__ == "__main__":
    unittest.main()
