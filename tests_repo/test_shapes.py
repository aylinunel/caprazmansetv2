"""Corner radii in site/styles.css come from the shape tokens (:root --r, --r-s, --pill), so card and chip variants do not grow back.
Free: 0, 50%, inherit and marks up to 4px (bars, dots, swatches, highlights). Showpieces with their own shape are listed."""
import re
import unittest
from pathlib import Path

CSS = Path(__file__).resolve().parent.parent / "site" / "styles.css"
FREE = re.compile(r"0|50%|inherit|[1-4]px|var\(--(r|r-s|pill)\)")
# hero, comparison panel, event-page split section and press blocks, Yöntem paper style, intro zoom, Yönetim logo mark, search box, differing words
OWN = re.compile(r"\.fh|\.xsplit|\.xvs|\.ayn|\.tix|\.pc-band|\.p-glass|\.ym-plain|^from$|\.admtop \.mk|\.xsearch|mark\.mw")


def offenders(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    return [f"{sel.strip()} {{border-radius:{value}}}" for sel, body in re.findall(r"([^{}]*)\{([^{}]*)\}", css)
            for value in re.findall(r"border-radius\s*:\s*([^;]+)", body)
            if not OWN.search(sel.strip()) and not all(FREE.fullmatch(v) for v in value.split())]


class Shapes(unittest.TestCase):
    def test_css(self):
        self.assertEqual(offenders(CSS.read_text()), [])

    def test_check_catches_offenders(self):
        self.assertEqual(len(offenders(".a{border-radius:6px}.b{border-radius:0 12px 12px 0}.c{border-radius:99px}")), 3)
        self.assertEqual(offenders(".a{border-radius:0 var(--r) var(--r) 0}.b{border-radius:50%}.tix{border-radius:16px}"), [])


if __name__ == "__main__":
    unittest.main()
