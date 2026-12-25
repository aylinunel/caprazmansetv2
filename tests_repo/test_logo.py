"""The logo drawings in site/logo.json and the tab icon (docs/superpowers/specs/2026-12-25-logo-design.md)."""
import json
import re
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import unquote

REPO = Path(__file__).resolve().parents[1]
REF = REPO / "docs" / "superpowers" / "specs" / "2026-12-25-logo-design"
LOGO = json.loads((REPO / "site" / "logo.json").read_text(encoding="utf-8"))
HEAD = (REPO / "site" / "head.html").read_text(encoding="utf-8")


class LogoTest(unittest.TestCase):
    def test_drawings_are_valid_and_complete(self):
        for key, prefix in (("b1", "lgb-"), ("c", "lgc-")):
            with self.subTest(key):
                svg = LOGO[key]
                self.assertIn("viewBox", ET.fromstring(svg).attrib)
                for cls in ("lg-up", "lg-lo", "lg-hl", "lg-plate"):
                    self.assertIn(cls, svg)
                ids = re.findall(r'\bid="([^"]+)"', svg)
                self.assertTrue(ids and all(i.startswith(prefix) for i in ids))
                self.assertEqual(len(ids), len(set(ids)))
                self.assertEqual(set(re.findall(r'(?:url\(#|href="#)([^)"]+)', svg)) - set(ids), set())
                self.assertIn("#E8556B", svg)
                self.assertIn("#4586EE", svg)
        self.assertIn("lg-name", LOGO["b1"])

    def test_no_old_drawings_are_left(self):
        self.assertEqual(set(LOGO), {"b1", "c", "cmp"})

    def test_plate_and_name_colours_come_from_css(self):
        self.assertNotRegex(LOGO["b1"] + LOGO["c"], r"#FFFDF7|#F5F0E3")

    def test_drawings_stay_small(self):
        self.assertLess(len(LOGO["b1"]) + len(LOGO["c"]), 16000)

    def test_tab_icon_is_the_approved_one(self):
        href = re.search(r'rel="icon"[^>]*href="data:image/svg\+xml;charset=utf-8,([^"]+)"', HEAD).group(1)
        self.assertEqual(unquote(href).strip(), (REF / "icon.svg").read_text(encoding="utf-8").strip())


if __name__ == "__main__":
    unittest.main()
