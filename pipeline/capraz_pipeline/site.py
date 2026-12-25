"""Assemble the static site: one HTML page (styles, logo, loader, app scripts) + the data packs.

The page has no build-time data in it; everything the app shows comes from data/*.bin. stage.cjs splits the
build's core.bin and month packs into the files the page loads in stages (ADR 0005), so every route to a page
goes through here.
"""
from __future__ import annotations

import base64
import shutil
import subprocess
import tempfile
from pathlib import Path

from .config import REPO, SCORER

SITE = REPO / "site"
VENDOR = SITE / "vendor"
V7_ORDER = ["logic", "core", "graph", "viz", "dots", "press", "motion", "home", "anlati", "anlativ", "cizgi", "olay", "oruntu", "kurum", "parti", "yontem", "ilan", "yenilikler", "aiimza", "sozcuk", "iller", "belediye", "lens", "desk"]


def split(data_dir: Path, app: str, out: Path) -> None:
    """The files the page loads (stage.cjs), written to out. A build whose page scripts fail stops here."""
    with tempfile.TemporaryDirectory() as t:
        js = Path(t) / "app.js"
        js.write_text(app, encoding="utf-8")
        subprocess.run(["node", "--max-old-space-size=6144", str(Path(__file__).with_name("stage.cjs")),
                        str(SITE / "js" / "turkish-layer.js"), str(js), str(data_dir), str(out)], check=True)


def assemble(data_dir: Path, dest: Path, title: str = "Çapraz Manşet 8.2", fragment: bool = False) -> Path:
    """fragment=True: no doctype/html/head/body wrapper (claude.ai artifacts add their own)."""
    rules = SCORER.read_text(encoding="utf-8")
    app = (SITE / "js" / "app.js").read_text(encoding="utf-8")
    assert "/*@@RULES@@*/" in app, "app.js lost its shared-rules marker"
    app = app.replace("/*@@RULES@@*/", rules)
    assert "/*@@STAGE@@*/" in app, "app.js lost its staged-data marker"
    assert "/*@@V7@@*/" in app, "app.js lost its v7 marker"
    v7 = [SITE / "js" / "v7" / (n + ".js") for n in V7_ORDER]
    app = app.replace("/*@@V7@@*/", "\n".join(f.read_text(encoding="utf-8") for f in v7 if f.exists()))
    app = app.replace("/*@@STAGE@@*/", (SITE / "js" / "stage.js").read_text(encoding="utf-8"))
    code = lambda s: s.replace("</script", "<\\/script")  # keep inline code from closing its tag
    (dest / "data").mkdir(parents=True, exist_ok=True)
    first = 0  # bytes of start.bin, for the loading screen; loader.js adds the base64 third when CM_PACK_SUFFIX is set
    if (data_dir / "core.bin").exists():
        with tempfile.TemporaryDirectory() as t:
            split(data_dir, app, Path(t))
            for f in sorted(Path(t).glob("*.bin")):
                if fragment:
                    # shortcut: claude.ai artifacts serve no binary files, so packs go as base64 text (+33 %).
                    (dest / "data" / (f.name + ".txt")).write_bytes(base64.b64encode(f.read_bytes()))
                else:
                    shutil.copyfile(f, dest / "data" / f.name)
            first = (Path(t) / "start.bin").stat().st_size
    html = "\n".join([
        "<!doctype html>", '<html lang="tr">', "<head>", '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
        f"<title>{title}</title>", (SITE / "head.html").read_text(encoding="utf-8"),
        "<style>", (SITE / "styles.css").read_text(encoding="utf-8"), "</style>", "</head>", "<body>",
        '<div id="app"></div>', '<div class="tip" id="tip"></div>',
        '<script type="application/json" id="cm-logo">' + (SITE / "logo.json").read_text(encoding="utf-8").strip() + "</script>",
        ('<script>window.CM_PACK_SUFFIX = ".txt";</script>' if fragment else ""),
        (f"<script>window.CM_START = {first};</script>" if first else ""),
        "<script>" + code((SITE / "js" / "loader.js").read_text(encoding="utf-8")) + "</script>",
        '<script type="text/x-cm">' + code((SITE / "js" / "turkish-layer.js").read_text(encoding="utf-8")) + "</script>",
        '<script type="text/x-cm">' + code(app) + "</script>",
        "</body>", "</html>", ""])
    if fragment:
        for tag in ("<!doctype html>", '<html lang="tr">', "<head>", "</head>", "<body>", "</body>", "</html>"):
            html = html.replace(tag + "\n", "", 1)
    (dest / "index.html").write_text(html, encoding="utf-8")
    # The graph, motion and AI-signature views load these libraries from vendor/ at run time.
    if VENDOR.resolve() != (dest / "vendor").resolve():
        shutil.copytree(VENDOR, dest / "vendor", dirs_exist_ok=True)
    return dest / "index.html"
