"""5. How a headline changes after it is first collected. The pipeline keeps one copy per story, so versions exist only in
the collected runs (the backfill-data branch). Reads them with git, in the order the runs were saved; titles stay in memory.

A story is one outlet's address. Pages that are rewritten in place (daily weather, match centres) reuse an address:
versions that differ only in the date, or share under a quarter of their words, are `reused` and not compared."""
import gzip
import html
import json
import re
import subprocess
from collections import Counter, defaultdict
from difflib import SequenceMatcher
from multiprocessing import Pool

from .__main__ import REPO, rates, tr_lower  # sets sys.path for capraz_pipeline
from capraz_pipeline.aix import boot_mean_ci  # noqa: E402
from capraz_pipeline.store import article_id  # noqa: E402

BRIDGE = REPO / "pipeline" / "capraz_pipeline" / "score_bridge.cjs"
WORD = re.compile(r"[a-zçğıöşüâîû0-9]+")
MIN_OUTLET = 30  # reworded headlines an outlet needs before its own direction is shown
KINDS = ("format", "typo", "reused", "update", "reworded")
PART = re.compile(r"\s+[-–|]+\s+")  # "headline - Site name", "Son dakika | headline"
DATE = re.compile(r"\d+|\b(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b")
NEWS = re.compile(r"\d|son durum|hayatını kaybett|yaşamını yitir|öldü|yükseldi|gözaltı|tutuklan|serbest|sona erdi|belli oldu|açıklandı|kazandı|\bözeti?\b")


def _git(*args: str) -> bytes:
    return subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, check=True).stdout


def _read(job: tuple[str, str]) -> list[tuple[str, str, str]]:
    ref, path = job
    rows = map(json.loads, gzip.decompress(_git("show", f"{ref}:{path}")).decode().splitlines())
    return [(a["source"], article_id(a["url"]), " ".join(html.unescape(a["title"]).split())) for a in rows]


def versions(ref: str) -> dict[tuple[str, str], list[str]]:
    """Every story's distinct titles, oldest run first; {(outlet, story id): [title, ...]}."""
    saved, when = {}, 0
    for line in _git("log", "--diff-filter=A", "--name-only", "--format=@%ct", ref, "--", "data/").decode().splitlines():
        if line.startswith("@"):
            when = int(line[1:])
        elif line.endswith("articles.jsonl.gz"):
            saved[line] = when
    live = set(_git("ls-tree", "-r", "--name-only", ref, "data/").decode().splitlines())
    paths = sorted(saved.keys() & live, key=lambda p: (saved[p], p))
    out = defaultdict(list)
    with Pool(4) as pool:
        for rows in pool.imap(_read, [(ref, p) for p in paths], chunksize=4):
            for outlet, story, title in rows:
                if not out[(outlet, story)] or out[(outlet, story)][-1] != title:
                    out[(outlet, story)].append(title)
    return dict(out)


def core(title: str) -> str:
    """The longest part of a title: without a site name after it or a "Son dakika |" before it."""
    return max(PART.split(title), key=len)


def words(title: str) -> list[str]:
    return WORD.findall(tr_lower(core(title)).replace("’", "'").replace("'", " "))


def kind(old: str, new: str) -> str:
    """One of KINDS, the first that fits: only layout changed, a letter or two, another story, new facts, other words."""
    a, b = words(old), words(new)
    if "".join(a) == "".join(b):
        return "format"
    undated = [DATE.sub("", " ".join(w)).split() for w in (a, b)]
    if undated[0] == undated[1] and DATE.search(re.sub(r"\d+", "", " ".join(b))):  # the same page for another day
        return "reused"
    if len(set(a) & set(b)) < min(len(set(a)), len(set(b))) / 4:
        return "reused"
    changed = set(a) ^ set(b)
    if len(a) == len(b) and all(x == y or SequenceMatcher(None, x, y).ratio() >= .75 for x, y in zip(a, b)) \
            and not any(w.isdigit() for w in changed):
        return "typo"
    fresh = " ".join(w for w in b if w not in a)
    return "update" if NEWS.search(fresh) else "reworded"


def loaded(titles: list[str]) -> list[float]:
    """The site's own headline score (shared/analysis/rules.cjs) for each title."""
    if not titles:
        return []
    feed = "".join(json.dumps({"id": i, "title": t}, ensure_ascii=False) + "\n" for i, t in enumerate(titles))
    done = subprocess.run(["node", str(BRIDGE)], input=feed, capture_output=True, text=True, check=True).stdout
    score = {r["id"]: r["h"]["v"] or 0 for r in map(json.loads, done.splitlines()) if "id" in r}
    return [score[i] for i in range(len(titles))]


def section(vers: dict[tuple[str, str], list[str]], bloc: dict[str, str]) -> dict:
    """First against last collected title: what kind of change, and whether reworded or updated headlines got harder."""
    pairs = [(o, t[0], t[-1]) for (o, _), t in vers.items() if t[0] != t[-1]]
    kinds = [kind(a, b) for _, a, b in pairs]
    by_outlet = defaultdict(Counter)
    for (o, _, _), k in zip(pairs, kinds):
        by_outlet[o][k] += 1
    real = [(o, a, b) for (o, a, b), k in zip(pairs, kinds) if k in ("update", "reworded")]
    old, new = loaded([core(a) for _, a, _ in real]), loaded([core(b) for _, _, b in real])
    rows = [(bloc.get(o, "unplaced"), o, {"harder"} if y > x else {"softer"} if y < x else set())
            for (o, _, _), x, y in zip(real, old, new)]
    diff = [y - x for x, y in zip(old, new)]
    return {"stories": len(vers), "changed": len(pairs), "kinds": {k: kinds.count(k) for k in KINDS},
            "outlets": {o: {k: c[k] for k in KINDS} for o, c in sorted(by_outlet.items(), key=lambda x: -x[1].total())},
            "compared": len(real), "mean_change": round(sum(diff) / len(diff), 4) if diff else None,
            "mean_change_ci95": [round(x, 4) for x in boot_mean_ci(diff)],
            **{d: {"blocs": rates(rows, d), "outlets": rates(rows, d, key=1, min_n=MIN_OUTLET)} for d in ("harder", "softer")}}
