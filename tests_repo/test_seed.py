import gzip
import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# sha256 of the seed's decompressed a-*.bin JSON (seed files at 2927c16, whose gzip bytes match seed-manifest.json).
# Split packs are compared by content: re-gzipped bytes differ between zlib builds (CI vs local).
SEED_JSON = {
    "public/data/a-2026-09.bin": "e96084678e7aee2ec3fe68b09aca02e01a4bddd987e5da88b4e33b880e51b532",
    "public/data/a-2026-10.bin": "54a43e3049ebb9e9b298f9791a7b7920bce981128f1bdce6ceeea6c8fe2c5ea5",
    "public/data/a-2026-11.bin": "e7e60ee5724c3006ab440651bf2f1dbbe61c82089152dee8e54afb111d6eb491",
}
# Lede packs since 2026-12-12: the seed's ledes with Turkish national ID numbers masked
# (capraz_pipeline/privacy.py); sha256 of the decompressed JSON. Every other byte is the seed's.
MASKED_LEDES = {
    "public/data/l-2026-09.bin": "808a796e8b7d9528f615d633e5bb3d25ac579015da9fbc0c1c33885512386a14",
    "public/data/l-2026-10.bin": "3af251716f0c0e5541ac386c557761ca5889bf9409e59be28d3a99fc5b243321",
    "public/data/l-2026-11.bin": "c47efc9d2642f441c63e6a56d0bdae057b760ac1671894ef55d35eb580be4d41",
}


class SeedTest(unittest.TestCase):
    def test_provenance_names_the_source_commit(self):
        seed = json.loads((ROOT / "docs/provenance/seed.json").read_text(encoding="utf-8"))
        self.assertEqual(seed["source_repo"], "aylinunel/caprazmansetnov26")
        self.assertEqual(seed["source_commit"], "49b60bc4fd0407f8f979c08cd7e5ab0641ad040d")
        self.assertEqual(seed["source_branch"], "claude/sleepy-goodall-sd1d9r")
        self.assertIn("inherited_failures", seed)

    def test_every_source_file_is_still_present(self):
        # Checksums were verified for all files at seeding (seed.json: verified_files). Later work edits
        # seeded files on purpose, so the lasting check is that none has gone missing (deletions are listed in seed.json).
        manifest = json.loads((ROOT / "docs/provenance/seed-manifest.json").read_text(encoding="utf-8"))
        removed = json.loads((ROOT / "docs/provenance/seed.json").read_text(encoding="utf-8")).get("removed_files", {})
        self.assertGreater(len(manifest), 1300)
        missing = [rel for rel in manifest if rel not in removed and not (ROOT / rel).is_file()]
        self.assertEqual(missing, [])

    def test_headline_and_lede_packs_are_byte_identical_to_the_seed(self):
        # core.bin is repacked when BiasGuard results change (python -m biasguard.news pack); the monthly
        # headline and lede packs only change with a full pipeline build. Since 8.2 a headline pack is split in
        # two (capraz_pipeline/urlpack.py): a-*.bin for startup and u-*.bin for URLs. Joined back in the seed's
        # field order they must give the seed's bytes exactly.
        manifest = json.loads((ROOT / "docs/provenance/seed-manifest.json").read_text(encoding="utf-8"))
        packs = {rel: h for rel, h in manifest.items()
                 if rel.startswith("public/data/") and not rel.endswith("core.bin")}
        self.assertEqual(len(packs), 6)
        for rel, expected in packs.items():
            path = ROOT / rel
            data = path.read_bytes()
            url_pack = path.with_name("u-" + path.name[2:])
            if path.name.startswith("a-") and url_pack.exists():
                slim, urls = (json.loads(gzip.decompress(p.read_bytes())) for p in (path, url_pack))
                joined = {"hosts": urls["hosts"]}
                for k, v in slim.items():
                    if k == "nu":
                        continue
                    joined[k] = v
                    if k == "t":
                        joined["h"], joined["u"] = urls["h"], urls["u"]
                data, expected = json.dumps(joined, ensure_ascii=False, separators=(",", ":")).encode(), SEED_JSON[rel]
            elif rel in MASKED_LEDES:
                data, expected = gzip.decompress(data), MASKED_LEDES[rel]
            self.assertEqual(hashlib.sha256(data).hexdigest(), expected, rel)

    def test_this_repos_design_documents_survive(self):
        self.assertTrue((ROOT / "docs/superpowers/specs/2026-11-14-capraz-final-integration-design.md").is_file())


if __name__ == "__main__":
    unittest.main()
