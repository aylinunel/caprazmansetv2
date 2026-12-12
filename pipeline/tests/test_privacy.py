import unittest

from capraz_pipeline.privacy import MASK, is_national_id, mask_national_ids

VALID = "10000000146"  # checksum-valid test number, not a real person


class PrivacyTest(unittest.TestCase):
    def test_checksum(self):
        self.assertTrue(is_national_id(VALID))
        self.assertFalse(is_national_id("10000000147"))

    def test_masks_ids_and_keeps_other_numbers(self):
        text = f"T.C. Kimlik No: {VALID} Esas No: 2026/65 tel 05321234567 dosya 10000000147"
        out = mask_national_ids(text)
        self.assertNotIn(VALID, out)
        self.assertIn(f"No: {MASK} Esas", out)
        self.assertIn("05321234567", out)   # leading 0: never an ID
        self.assertIn("10000000147", out)   # fails the checksum

    def test_only_whole_eleven_digit_runs(self):
        self.assertEqual(mask_national_ids("9" + VALID), "9" + VALID)


if __name__ == "__main__":
    unittest.main()
