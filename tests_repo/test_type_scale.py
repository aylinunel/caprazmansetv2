"""Font sizes stay on the type scale in site/styles.css (:root --fs-*), 13px floor. Display type is the only exception."""
import re
import unittest
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
STEPS = {13, 14, 16, 18, 20}
# deliberate display type: hero split card (fog.js), split-card headline and band, panel word, ticket number, drop cap
DISPLAY = re.compile(r"\.(fh-h|fh-bw|fh-long|xsp-h|xsp-bw|p-giant|tix-n|p-cap)\b|\.fh h1")
# text that collides or runs off at 13px: outlet names in the "Kim önce veriyor" scatter, the significance line of the AI scatter
CROWDED = {".or-dot span", ".ai-ps"}
# SVG labels in user units that collide at 13; wide charts are enlarged on desktop, so all but the diagram titles show at 13px or more:
# party/outlet atlas, six-axis lines, coding-scheme group titles (10.5), outlet map (11)
SVG_SMALL = {"10.5": 9, "11": 3}


def css_offenders(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    bad = []
    for sel, body in re.findall(r"([^{}]*)\{([^{}]*)\}", css):
        if DISPLAY.search(sel) or sel.strip() in CROWDED:
            continue
        for prop, value in re.findall(r"(?<![\w-])(font-size|font)\s*:\s*([^;]+)", body):
            size = re.sub(r"var\(--fs-\w+\)", "", value)
            size = re.sub(r"max\(,\s*calc\([\d.]+\*var\(--u\)\)\)", "", size)  # hero text: grows with the hero, never under a step
            for n, unit in re.findall(r"(\d*\.?\d+)(rem|em|px|pt|vw|vh|%)", size):
                if unit not in ("rem", "px") or "(" in size.split("var(")[0] or float(n) * (16 if unit == "rem" else 1) not in STEPS:
                    bad.append(f"{sel.strip()} {{{prop}:{value}}}")
                    break
            else:
                if re.search(r"\b(xx-small|x-small|small|smaller|medium|large|larger|x-large|xx-large)\b", size):
                    bad.append(f"{sel.strip()} {{{prop}:{value}}}")
    return bad


def js_sizes(js):
    """Literal sizes in inline styles, SVG attributes, the tx() helper and graph labels."""
    found = re.findall(r"""font-size\\?["']?\s*[:=]\s*\\?["']?(\d*\.?\d+)""", js)
    found += re.findall(r"\btx\([^\n]*\bsize: (\d*\.?\d+)", js)
    return found + re.findall(r"labelFontSize: o\.fs \|\| (\d*\.?\d+)|\bfs: (\d*\.?\d+)", js)


class TypeScale(unittest.TestCase):
    def test_floor(self):
        steps = re.findall(r"--fs-\w+:(?:clamp\()?([\d.]+)rem", (SITE / "styles.css").read_text())
        self.assertEqual(len(steps), 8)
        self.assertGreaterEqual(min(map(float, steps)) * 16, 13)

    def test_css(self):
        self.assertEqual(css_offenders((SITE / "styles.css").read_text()), [])

    def test_js(self):
        small = {}
        for path in sorted((SITE / "js").rglob("*.js")):
            for hit in js_sizes(path.read_text()):
                n = "".join(hit)
                if float(n) not in STEPS:
                    small[n] = small.get(n, 0) + 1
        self.assertEqual(small, SVG_SMALL)

    def test_check_catches_offenders(self):
        css = ".a{font-size:0.75rem}.b{font:500 15px/1.2 var(--ff-m)}.c{font-size:clamp(1rem,2vw,2rem)}.d{font-size:.8em}.e{font-size:small}"
        self.assertEqual(len(css_offenders(css)), 5)
        self.assertEqual(css_offenders(".a{font:500 var(--fs-s)/1.2 var(--ff-m)}.b{font-size:1rem}.c{font:inherit}"), [])
        self.assertEqual(js_sizes("""'font-size:12px' "font-size": 10, font-size="11" """), ["12", "10", "11"])


if __name__ == "__main__":
    unittest.main()
