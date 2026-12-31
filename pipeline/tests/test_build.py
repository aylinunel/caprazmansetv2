"""End to end on a tiny synthetic corpus: every stage runs and the bundle decodes."""
import gzip
import json
import random
import tempfile
import unittest
from pathlib import Path

from capraz_pipeline.build import build
from capraz_pipeline.ingest import ingest
from capraz_pipeline.site import REPO, assemble
from capraz_pipeline.store import Store, article_id

OUTLETS = {"o1": 20, "o2": 30, "o3": 40, "o4": 50, "o5": 60, "o6": 70, "o7": 80, "o8": 90}
WORDS = "deprem faiz seçim maç yangın zam okul dava fon göç kriz rekor".split()


def corpus():
    rnd = random.Random(1)
    rows = []
    for st in range(24):
        day = 1 + st % 3
        topic = f"{WORDS[st % len(WORDS)]} {WORDS[(st * 5) % len(WORDS)]} haberi numara{st}"
        for k, o in enumerate(rnd.sample(sorted(OUTLETS), 6)):
            rows.append({"source": o, "url": f"https://{o}.com/h/{st}/{k}", "title": f"{topic} açıklandı {'!' if k % 2 else ''}",
                         "summary": f"{topic} hakkında ayrıntılar" + (" T.C. Kimlik No 10000000146" if st == k == 0 else ""), "published_at": f"2026-09-0{day}T1{k}:00:00+03:00"})
    for n in range(60):
        o = sorted(OUTLETS)[n % 8]
        rows.append({"source": o, "url": f"https://{o}.com/x/{n}", "title": f"tekil haber {n} {WORDS[n % 12]}",
                     "summary": "", "published_at": f"2026-09-0{1 + n % 3}T09:{n % 60:02d}:00+03:00"})
    return rows


class BuildTest(unittest.TestCase):
    def test_full_build_and_site(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / "run"; src.mkdir()
            rows = corpus()
            (src / "articles.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in rows))
            ingest(Store(tmp / "root" / "store"), src)
            ref = tmp / "ref"; ref.mkdir()
            with gzip.open(ref / "labels.jsonl.gz", "wt") as fh:
                for i, r in enumerate(rows):
                    fh.write(json.dumps({"id": article_id(r["url"]), "s": r["source"], "c": "spor" if i % 3 == 0 else "gundem",
                                         "p": int(i % 3 != 0)}) + "\n")
            story = lambda st: [article_id(r["url"]) for r in rows if f"/h/{st}/" in r["url"]]
            (ref / "events.json").write_text(json.dumps({
                "hand": [{"refId": "s1", "members": story(0), "t": "Elle başlık", "sum": "Özet", "tp": ["afet"], "hand": True}],
                "topics": [{"members": story(st), "tp": [["afet"], ["ekonomi"], ["spor"]][st % 3]} for st in range(24)]}))
            (ref / "editorial.json").write_text(json.dumps({
                "S": [{"s": s, "n": s.upper(), "lean": v} for s, v in OUTLETS.items()], "_eventMembers": {"s1": story(0)},
                "_topicNames": {"afet": "Afet"}, "_feeds": [{"s": "o1", "u": "https://o1.com"}], "_themes": [], "B": []}))
            (ref / "lens-groups.json").write_text("{}")
            out = tmp / "out"
            build(tmp / "root", ref, out, validate=False)
            core = json.loads(gzip.decompress((out / "core.bin").read_bytes()))
            self.assertEqual(core["LENS"]["params"]["season_days"], 3)   # computed from this build, not the committed file
            hand = [e for e in core["E"] if e.get("hand")]
            self.assertEqual([e["i"] for e in hand], ["s1"])
            self.assertEqual(hand[0]["t"], "Elle başlık")              # supplied text kept
            self.assertGreaterEqual(len(core["E"]), 5)                 # synthetic stories became events
            self.assertNotIn("s1", [e["i"] for e in core["E"] if e.get("auto")])
            pack = json.loads(gzip.decompress((out / "a-2026-09.bin").read_bytes()))
            self.assertEqual(len(pack["i"]), len(rows))
            ledes = gzip.decompress((out / "l-2026-09.bin").read_bytes()).decode()
            self.assertIn("Kimlik No ***********", ledes)               # national ID masked in the public bundle
            self.assertNotIn("10000000146", ledes)
            self.assertEqual(sorted(core["meta"]["perDay"]), ["2026-09-01", "2026-09-02", "2026-09-03"])
            # Second build reuses event ids.
            ids1 = sorted(e["i"] for e in core["E"])
            build(tmp / "root", ref, out, validate=False)
            core2 = json.loads(gzip.decompress((out / "core.bin").read_bytes()))
            self.assertEqual(sorted(e["i"] for e in core2["E"]), ids1)
            # A model trained without validation is measured by the next validated build, not left blank.
            self.assertNotIn("section", core2["meta"]["validation"]["classify"])
            build(tmp / "root", ref, tmp / "valid", validate=True)
            valid = json.loads(gzip.decompress((tmp / "valid" / "core.bin").read_bytes()))["meta"]["validation"]
            self.assertIn("accuracy", valid["classify"]["section"])
            self.assertIn("pair_f1", valid["cluster"])
            # With AI reviews present, the AI-against-rules findings come from this build too.
            for name in ("biasguard.json", "biasguard-media.json"):
                (out / name).write_text(json.dumps({"summary": {}, "events": []}))
            build(tmp / "root", ref, out, validate=False)
            aix = json.loads(gzip.decompress((out / "core.bin").read_bytes()))["AIX"]
            self.assertEqual(aix["wording"]["outlets"], [])             # no reviewed events here; the committed file lists dozens
            for name in ("biasguard.json", "biasguard-media.json"):
                (out / name).unlink()
            # Without events-members.json (fresh checkout of the build dir) the previous core.bin
            # seeds the ids, and the high-water mark keeps new ids above every id ever issued.
            auto1 = sorted((e["i"] for e in core2["E"] if e.get("auto")), key=lambda i: int(i[1:]))
            renamed = {i: f"s{100 + k}" for k, i in enumerate(auto1)}
            for e in core2["E"]:
                e["i"] = renamed.get(e["i"], e["i"])
            core2["meta"]["eventIdHigh"] = 500
            (out / "core.bin").write_bytes(gzip.compress(json.dumps(core2).encode()))
            (out / "events-members.json").unlink()
            build(tmp / "root", ref, out, validate=False)
            core3 = json.loads(gzip.decompress((out / "core.bin").read_bytes()))
            self.assertEqual(sorted(e["i"] for e in core3["E"]), sorted(renamed.get(i, i) for i in ids1))
            self.assertEqual(core3["meta"]["eventIdHigh"], 500)
            # A window without a single hand-labelled story still builds; its events just have no topic.
            late = [{**r, "url": r["url"] + "-n", "published_at": r["published_at"].replace("09-0", "09-2")} for r in rows]
            (src / "articles.jsonl").write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in late))
            ingest(Store(tmp / "root" / "store"), src)
            build(tmp / "root", ref, tmp / "late", since="2026-09-20", validate=True)
            core4 = json.loads(gzip.decompress((tmp / "late" / "core.bin").read_bytes()))
            self.assertTrue(core4["E"])
            self.assertEqual([e["tp"] for e in core4["E"] if e.get("hand") or e["tp"]], [])
            # The page's registry comes from the frozen site; this small build has none.
            frozen = json.loads(gzip.decompress((REPO / "public" / "data" / "core.bin").read_bytes()))
            core3 = {**{k: v for k, v in frozen.items() if k not in ("E", "BG", "BGM")}, **core3}
            (out / "core.bin").write_bytes(gzip.compress(json.dumps(core3).encode()))
            page = assemble(out, tmp / "site")
            html = page.read_text()
            self.assertIn("function runRules", html)                   # shared scorer inlined
            self.assertNotIn("@@RULES@@", html)
            self.check_split(out, core3, tmp / "site" / "data")
            frag = assemble(out, tmp / "frag", fragment=True).read_text()
            self.assertNotIn("<html", frag)
            txt = (tmp / "frag" / "data" / "start.bin.txt").read_bytes()
            self.assertTrue(txt.startswith(b"H4sI"))                    # what loader.js checks for

    def check_split(self, out, core, data):
        """The files the page loads (stage.cjs) hold the build: nothing lost, nothing twice."""
        load = lambda p: json.loads(gzip.decompress(p.read_bytes()))
        files = {p.stem: load(p) for p in data.glob("*.bin")}
        pack, urls, spots = (load(out / f"{k}-2026-09.bin") for k in "aul")
        start = files.pop("start")
        listed = {n: tuple(v) for n, v in start["ST"]["files"].items()}
        self.assertEqual(listed, {n: (f["stamp"], (data / f"{n}.bin").stat().st_size) for n, f in files.items()})
        self.assertNotIn("E", start)
        joined = lambda kinds, get: [x for n, f in files.items() if n.split("-")[0] in kinds for x in get(f)]
        self.assertEqual(sorted(joined("wr", lambda f: zip(f["P"]["i"], f["P"]["t"], f["P"]["d"], strict=True))),
                         sorted(zip(pack["i"], pack["t"], pack["d"], strict=True)))
        self.assertEqual(sorted(joined(("wu", "ru"), lambda f: [(i, f["hosts"][h], u) for i, h, u in zip(f["i"], f["h"], f["u"], strict=True)])),
                         sorted((i, urls["hosts"][h], u) for i, h, u in zip(pack["i"], urls["h"], urls["u"], strict=True)))
        self.assertEqual(sorted(joined(("wl", "rl"), lambda f: zip(f["i"], f["l"], strict=True))), sorted(zip(spots["i"], spots["l"], strict=True)))
        self.assertEqual(sorted((i, a) for i, a, _ in joined("w", lambda f: f["M"])), sorted((e["i"], e["a"]) for e in core["E"]))
        rows = files["index"]["R"]
        self.assertEqual(rows["c"][rows["k"].index("i")], [e["i"] for e in core["E"]])
        self.assertEqual(sum(s["n"] for s in start["ST"]["T"]["STAT"].values()), len(pack["i"]))


if __name__ == "__main__":
    unittest.main()


class OptionalReviewKeysTest(unittest.TestCase):
    def test_review_keys_are_added_only_when_their_files_exist(self):
        from capraz_pipeline.build import review_keys
        with tempfile.TemporaryDirectory() as d:
            out = Path(d)
            self.assertNotIn("BG", review_keys(out))
            self.assertNotIn("BGM", review_keys(out))
            (out / "biasguard-media.json").write_text(json.dumps({"summary": {}, "events": []}))
            keys = review_keys(out)
            self.assertEqual(keys["BGM"], {"summary": {}, "events": []})
            self.assertNotIn("BG", keys)

    def test_lab_gates_are_copied_to_core_as_WG_only_when_the_file_exists(self):
        from unittest import mock
        from capraz_pipeline import build
        with tempfile.TemporaryDirectory() as d:
            repo = Path(d)
            with mock.patch.object(build, "REPO", repo):
                self.assertNotIn("WG", build.review_keys(repo))
                g = repo / "validation" / "reference"
                g.mkdir(parents=True)
                (g / "turkishlab-gates.json").write_text(json.dumps({"measures": {"2_agency": {"public": False}}}))
                self.assertEqual(build.review_keys(repo)["WG"]["measures"]["2_agency"]["public"], False)
                self.assertNotIn("HC", build.review_keys(repo))
                (g / "headline-choices.json").write_text(json.dumps({"version": "1"}))
                self.assertEqual(build.review_keys(repo)["HC"], {"version": "1"})

    def test_municipality_changes_are_published_oldest_first_without_unlisted_columns(self):
        from unittest import mock
        from capraz_pipeline import build
        with tempfile.TemporaryDirectory() as d, mock.patch.object(build, "REPO", Path(d)):
            self.assertNotIn("MC", build.review_keys(Path(d)))
            lab = Path(d) / "validation" / "turkishlab" / "data"
            lab.mkdir(parents=True)
            (lab / "municipalities.json").write_text(json.dumps({"changes_checked": "2026-12-25"}))
            head = (*build.MC_FIELDS, "note")
            rows = [["2026-01-02", *["b"] * 12, "private"], ["2025-01-02", *["a"] * 12, "private"]]
            (lab / "municipality_changes.tsv").write_text("\n".join("\t".join(r) for r in [head, *rows]))
            mc = build.review_keys(Path(d))["MC"]
            self.assertEqual((mc["checked"], [r["date"] for r in mc["rows"]]), ("2026-12-25", ["2025-01-02", "2026-01-02"]))
            self.assertNotIn("private", json.dumps(mc))
