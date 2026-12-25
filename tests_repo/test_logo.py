"""The logo drawings in site/logo.json and the tab icon (docs/superpowers/specs/2026-12-25-logo-design.md)."""
import json
import re
import struct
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

    def test_compare_mark_is_the_block_with_only_the_two_swappable_colours(self):
        svg = LOGO["cmp"]
        root = ET.fromstring(svg)
        self.assertEqual(root.tag, "{http://www.w3.org/2000/svg}svg")  # shown as an image, so it needs its namespace
        self.assertEqual(root.get("viewBox"), ET.fromstring((REF / "mark-light.svg").read_text(encoding="utf-8")).get("viewBox"))
        self.assertEqual(set(re.findall(r"#[0-9A-Fa-f]{6}", svg)), {"#E8556B", "#4586EE", "#1B1813", "#FFFDF7"})
        self.assertNotIn("class=", svg)  # page CSS does not reach an image

    def test_thumbnails_have_the_size_claude_ai_shows(self):
        for name in ("thumb-light.png", "thumb-dark.png"):
            data = (REPO / "site" / "thumb" / name).read_bytes()
            self.assertEqual(data[:8], b"\x89PNG\r\n\x1a\n")
            self.assertEqual(struct.unpack(">II", data[16:24]), (1200, 630))
            self.assertLess(len(data), 1_000_000)

    def test_share_page_shows_the_current_thumbnail_and_opens_the_site(self):
        page = (REPO / "docs" / "index.html").read_text(encoding="utf-8")
        self.assertIn('property="og:image" content="https://aylinunel.github.io/caprazmansetv2/thumb.png"', page)
        self.assertEqual(page.count("https://claude.ai/artifact/Vw594pb6ouqW2efggEtPEJ"), 2)  # the redirect and the link
        self.assertTrue((REPO / "docs" / ".nojekyll").is_file())
        # after make_thumb.cjs: cp site/thumb/thumb-light.png docs/thumb.png
        self.assertEqual((REPO / "docs" / "thumb.png").read_bytes(), (REPO / "site" / "thumb" / "thumb-light.png").read_bytes())
        self.assertTrue((REF / "icon.svg").is_file())  # the page's tab icon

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
