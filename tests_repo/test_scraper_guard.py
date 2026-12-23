"""The collector never uses Google News and always sends the project's own honest user agent."""
import re
import unittest
from pathlib import Path

SCRAPER = Path(__file__).resolve().parents[1] / "scraper"
PROJECT_AGENT = "TurkishNewsCollector/1.0 (public news research)"
SUFFIXES = {".py", ".json", ".md", ".txt", ".toml", ".cfg", ".yml", ".yaml", ".sh"}
GOOGLE_NEWS = re.compile(r"news\.google\.com", re.I)
# A user agent written as a value ("User-Agent": "...", USER_AGENT = "..."), or a browser's signature.
AGENT_VALUE = re.compile(r"""user[-_]agent["']?\s*[:=]\s*["']([^"']+)["']""", re.I)
BROWSER = re.compile(r"Mozilla/\d|AppleWebKit|Chrome/\d|Safari/\d|Gecko/\d")


def problems(text: str) -> list[str]:
    found = [m.group(0) for m in GOOGLE_NEWS.finditer(text)] + [m.group(0) for m in BROWSER.finditer(text)]
    return found + [m.group(1) for m in AGENT_VALUE.finditer(text) if m.group(1) != PROJECT_AGENT]


class ScraperGuardTest(unittest.TestCase):
    def test_guard_catches_what_it_forbids(self):
        self.assertTrue(problems('url = "https://news.google.com/rss"'))
        self.assertTrue(problems('headers={"User-Agent": "Mozilla/5.0 (X11)"}'))
        self.assertTrue(problems('USER_AGENT = "SomethingElse/2.0"'))
        self.assertFalse(problems(f'USER_AGENT = "{PROJECT_AGENT}"\nrobots = b"User-agent: *\\nDisallow: /"'))

    def test_no_google_news_or_foreign_user_agent_under_scraper(self):
        files = [p for p in SCRAPER.rglob("*") if p.suffix in SUFFIXES and p.is_file()]
        self.assertTrue(any(p.name == "news.py" for p in files))
        for path in files:
            with self.subTest(path=str(path.relative_to(SCRAPER))):
                self.assertEqual(problems(path.read_text(encoding="utf-8", errors="replace")), [])


if __name__ == "__main__":
    unittest.main()
