import json
import unittest
from pathlib import Path

# Every key an outlet may carry in sources.json and its JSON type, so a typo in a setting fails CI
# instead of being silently ignored.
KEYS = {"name": str, "slug": str, "url": str, "feeds": list, "sitemaps": list, "recent_pages": list,
        "skip_sitemaps": list, "story_path": str, "closed": str, "feed_gmt_is_local": bool}
LISTS_OF_STRINGS = {k for k, t in KEYS.items() if t is list}


class SourcesSchemaTest(unittest.TestCase):
    def test_keys_and_types(self):
        sources = json.loads(Path(__file__).with_name("sources.json").read_text(encoding="utf-8"))
        for source in sources:
            with self.subTest(slug=source.get("slug")):
                self.assertLessEqual(source.keys(), KEYS.keys(), "unknown key")
                self.assertLessEqual({"name", "slug", "url"}, source.keys())
                for key, value in source.items():
                    self.assertIs(type(value), KEYS[key], key)
                    if key in LISTS_OF_STRINGS:
                        self.assertTrue(all(isinstance(v, str) and v for v in value), key)

    def test_skip_sitemaps_never_skips_a_registered_sitemap(self):
        for source in json.loads(Path(__file__).with_name("sources.json").read_text(encoding="utf-8")):
            for pattern in source.get("skip_sitemaps", []):
                self.assertFalse([m for m in source.get("sitemaps", []) if pattern in m], source["slug"])


if __name__ == "__main__":
    unittest.main()
