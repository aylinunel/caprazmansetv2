"""Build the Final CM artifact from a daily-analysis run's `data` artifact, on the checked-out code.

    python scripts/final_cm.py <data_dir> <out_dir> [--live live.json] [--title T --public URL]

data_dir holds core.bin and the month packs. The page and the files it loads are always made from this
checkout, never taken from the run, because a run built from an older commit would drop newer page changes. live.json is the artifact's list_files answer (or its "files" list); with it the script
prints only the files that differ from the live version, grouped into publish batches that fit one
publish_files call. Publish them in that order: the page and its file list come last, once the files they name are live.
"""
import argparse
import base64
import hashlib
import json
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
from capraz_pipeline import site  # noqa: E402

TITLE = "Final CM"
SEARCH = ('<meta name="claude:search" content="Çapraz Manşet compares how Turkish news outlets headline the same '
          'events. Readers browse events, outlets, parties and patterns of loaded language, see each outlet side by '
          'side, and read the method behind every finding. A newspaper-style media-monitoring site with charts, '
          'network maps and AI-reviewed findings marked as hypotheses.">')
THUMB = ('<link rel="artifact-thumbnail" href="thumb-light.png">\n'
         '<link rel="artifact-thumbnail" href="thumb-dark.png" media="(prefers-color-scheme: dark)">')
LOADER = "<script>/* Çapraz Manşet data loader"
BATCH_MAX = 60 * 2**20  # publish_files takes at most 64 MiB in one call


LAST = ("index.html", "start.bin.txt")


def build(data_dir: Path, out: Path, title: str = TITLE, public: str = "") -> Path:
    if not (data_dir / "core.bin").exists():
        raise SystemExit(f"{data_dir} has no core.bin: use the run's `data` artifact, not its `site` artifact")
    if out.exists():
        shutil.rmtree(out)
    site.assemble(data_dir, out, title=title)
    idx = out / "index.html"
    s = idx.read_text(encoding="utf-8")
    for marker in (f"<title>{title}</title>", LOADER):
        assert s.count(marker) == 1, f"page lost its marker: {marker}"
    s = s.replace(f"<title>{title}</title>", f"<title>{title}</title>\n{THUMB}\n{SEARCH}")
    s = s.replace(LOADER, '<script>window.CM_PACK_SUFFIX = ".txt";' + (f"window.CM_PUBLIC = {json.dumps(public)};" if public else "") + "</script>\n" + LOADER)
    idx.write_text(s, encoding="utf-8")
    for f in sorted((site.SITE / "thumb").glob("*.png")):  # drawn by scripts/make_thumb.cjs
        shutil.copyfile(f, out / f.name)
    for f in sorted((out / "data").glob("*.bin")):  # the artifact serves text files only
        f.with_name(f.name + ".txt").write_text(base64.b64encode(f.read_bytes()).decode())
        f.unlink()
    return out


def changed(out: Path, live: list[dict]) -> list[Path]:
    have = {f["path"]: f["sha256"] for f in live}
    return [p for p in sorted(out.rglob("*")) if p.is_file()
            and have.get(p.relative_to(out).as_posix()) != hashlib.sha256(p.read_bytes()).hexdigest()]


def batches(files: list[Path], limit: int = BATCH_MAX) -> list[list[Path]]:
    out, size = [[]], 0
    for f in sorted(files, key=lambda p: (p.name in LAST, -p.stat().st_size)):
        n = f.stat().st_size
        assert n <= limit, f"{f} alone is over one publish call"
        if size + n > limit:
            out.append([])
            size = 0
        out[-1].append(f)
        size += n
    return [b for b in out if b]


def main(argv=None) -> int:
    p = argparse.ArgumentParser(prog="final_cm.py")
    p.add_argument("data_dir", type=Path)
    p.add_argument("out_dir", type=Path)
    p.add_argument("--live", type=Path, help="the artifact's list_files answer, as JSON")
    p.add_argument("--title", default=TITLE)
    p.add_argument("--public", default="", help="address that share links use, for an artifact other than Final CM")
    a = p.parse_args(argv)
    out = build(a.data_dir, a.out_dir, a.title, a.public)
    print(f"built {out}")
    if a.live:
        live = json.loads(a.live.read_text(encoding="utf-8"))
        files = changed(out, live["files"] if isinstance(live, dict) else live)
        ours = {p.relative_to(out).as_posix() for p in out.rglob("*") if p.is_file()}
        extra = sorted({f["path"] for f in (live["files"] if isinstance(live, dict) else live)} - ours)
        print(f"{len(files)} files differ from the live version" + (f"; live-only files kept: {extra}" if extra else ""))
        for i, b in enumerate(batches(files), 1):
            print(f"batch {i}: " + ", ".join(f.relative_to(out).as_posix() for f in b))
    return 0


if __name__ == "__main__":
    sys.exit(main())
