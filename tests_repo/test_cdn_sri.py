import base64
import hashlib
import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
JS = REPO / "site" / "js"
SRI = dict(re.findall(r'"(https://[^"]+)": "(sha384-[^"]+)"', (JS / "v7" / "core.js").read_text(encoding="utf-8")))
# The pinned G6 5.0.51 CDN build is not the local vendor/g6.min.js (a 5.1.1 build), so it cannot be checked offline.
NOT_LOCAL = {"g6.min.js"}


class CdnSriTests(unittest.TestCase):
    def test_every_cdn_script_has_an_integrity_hash(self):
        urls = {u for f in JS.rglob("*.js") for u in re.findall(r'"(https://[^"]+\.js)"', f.read_text(encoding="utf-8"))}
        self.assertTrue(urls)
        self.assertEqual(sorted(urls - set(SRI)), [])

    def test_hashes_match_the_identical_local_copies(self):
        checked = 0
        for url, sri in SRI.items():
            name = url.rsplit("/", 1)[1]
            if name in NOT_LOCAL:
                continue
            digest = base64.b64encode(hashlib.sha384((REPO / "site" / "vendor" / name).read_bytes()).digest()).decode()
            self.assertEqual(sri, "sha384-" + digest, url)
            checked += 1
        self.assertEqual(checked, 4)


if __name__ == "__main__":
    unittest.main()
