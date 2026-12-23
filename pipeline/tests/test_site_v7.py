"""The v7 view files are inlined into app.js in V7_ORDER."""
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from capraz_pipeline import site


class V7Inline(unittest.TestCase):
    def test_v7_files_are_inlined_in_order(self):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            fake = t / "site"
            shutil.copytree(site.SITE, fake, ignore=shutil.ignore_patterns("v7", "tests"))
            (fake / "js" / "v7").mkdir()
            (fake / "js" / "v7" / "core.js").write_text("/*C*/", encoding="utf-8")
            (fake / "js" / "v7" / "logic.js").write_text("/*L*/", encoding="utf-8")
            (t / "data").mkdir()
            with mock.patch.object(site, "SITE", fake):
                out = site.assemble(t / "data", t / "out")
            html = out.read_text(encoding="utf-8")
            self.assertNotIn("/*@@V7@@*/", html)
            self.assertLess(html.index("/*L*/"), html.index("/*C*/"))
            app_start = html.rindex('<script type="text/x-cm">')
            self.assertGreater(html.index("/*L*/"), app_start)
            self.assertLess(html.index("/*C*/"), html.index("</script>", app_start))


class PackSizes(unittest.TestCase):
    def page(self, packs):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            (t / "data").mkdir()
            for name, n in packs.items():
                (t / "data" / (name + ".bin")).write_bytes(b"x" * n)
            return site.assemble(t / "data", t / "out", fragment=True).read_text(encoding="utf-8")

    def test_page_carries_real_file_sizes(self):
        packs = {"core": 5, "a-2026-11": 10, "a-2026-12": 20, "l-2026-11": 100, "l-2026-12": 200, "u-2026-12": 7}
        self.assertIn('window.CM_SIZES = {"first": 35, "l": 300};', self.page(packs))

    def test_a_missing_pack_means_no_number(self):
        self.assertNotIn("window.CM_SIZES =", self.page({}))
        html = self.page({"core": 5, "a-2026-11": 10, "a-2026-12": 20, "l-2026-12": 200})
        self.assertIn('window.CM_SIZES = {"first": 35};', html)


class VendorCopied(unittest.TestCase):
    def test_every_vendor_script_the_page_loads_is_in_the_built_site(self):
        import re
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            (t / "data").mkdir()
            out = site.assemble(t / "data", t / "out")
            wanted = set(re.findall(r"vendor/([\w.-]+\.js)", out.read_text(encoding="utf-8")))
            self.assertTrue(wanted)
            self.assertEqual({p.name for p in (t / "out" / "vendor").iterdir()} & wanted, wanted)

    def test_committed_public_vendor_matches_its_site_source(self):
        # site/vendor is the source; public/vendor is build output and must not drift from it.
        src, built = site.VENDOR, site.REPO / "public" / "vendor"
        self.assertEqual(sorted(p.name for p in src.iterdir()), sorted(p.name for p in built.iterdir()))
        for f in src.iterdir():
            self.assertEqual(f.read_bytes(), (built / f.name).read_bytes(), f.name)


if __name__ == "__main__":
    unittest.main()
