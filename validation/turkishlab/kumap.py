"""Measure 6, matched: pair AA's Kurmanji headlines with AA's Turkish ones and see which wording tags survive.

The Kurmanji->Turkish word map is learned from Bianet's aligned sentences (CC BY-SA 4.0, see data/README.md): Dice
over sentence co-occurrence, Turkish words cut to 5 letters so suffixes do not split a word. Headlines are matched by
Jaccard overlap of the mapped words, never by tag words, so a tag cannot make its own match.
"""
import json
import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from . import lexicon as L

MAP = Path(__file__).parent / "data" / "ku_tr_map.json"
WORD = re.compile(r"[a-zçğıöşüêîûâ]{3,}")
FOLD = str.maketrans("êîûâ", "eiua")  # unmapped names: Îran -> iran lines up with Turkish İran -> iran
KU_DEATH = {k: re.compile(p) for k, p in L.KU_DEATH.items()}
KU_EVID, KU_TAGWORD, TR_TAGWORD = (re.compile(p) for p in (L.KU_EVIDENTIAL, L.KU_TAGWORD, L.TR_TAGWORD))
TURKISH = re.compile(r"^(?!.*[êîû])(?=.*(?:[ğıöü]|\b(?:için|ile|bir|olarak|sonra|ilişkin|oldu|etti)\b))")
FEATS = ["death", "death:agentless", "death:agent_named", "death:sacred", "evidential"]


def words(t: str) -> list[str]:
    return WORD.findall(re.sub(r"['’]\w*", "", t))


def build_map(ku_lines, tr_lines, min_count: int = 5, min_dice: float = 0.3) -> dict[str, str]:
    """Top Turkish stem per Kurmanji word seen at least min_count times. Words in over 5% of pairs are function words."""
    fk, ft, co, n = Counter(), Counter(), Counter(), 0
    for a, b in zip(ku_lines, tr_lines):
        a, b = set(words(a.lower())), {w[:5] for w in words(b)}
        n += 1
        if a and b and len(a) <= 60:
            fk.update(a), ft.update(b)
            co.update((x, y) for x in a for y in b)
    best: dict[str, tuple[float, str]] = {}
    for (x, y), c in co.items():
        if fk[x] >= min_count and c >= 3 and fk[x] <= 0.05 * n and ft[y] <= 0.05 * n:
            s = 2 * c / (fk[x] + ft[y])
            if s >= min_dice and s > best.get(x, (0, ""))[0]:
                best[x] = (s, y)
    return {x: y for x, (s, y) in sorted(best.items())}


def ku_set(t: str, kmap: dict[str, str]) -> set[str]:
    return {kmap.get(w, w.translate(FOLD)[:5]) for w in words(t.lower()) if not KU_TAGWORD.search(w)}


def tr_set(t: str) -> set[str]:
    return {w[:5] for w in words(t) if not TR_TAGWORD.search(w)}


def ku_tags(t: str) -> set[str]:
    out = {f"death:{k}" for k, r in KU_DEATH.items() if r.search(t)}
    return out | ({"death"} if out else set()) | ({"evidential"} if KU_EVID.search(t) else set())


def tr_feats(tags: set[str]) -> set[str]:
    return {f for f in tags if f in FEATS} | ({"death"} if any(f.startswith("death:") for f in tags) else set())


def match(ku, tr, kmap: dict[str, str], hours: int = 48, min_jaccard: float = 0.3, min_shared: int = 2):
    """ku: [(iso time, text)]; tr: [(iso time, text, tags)]. Best Turkish headline within `hours` for each Kurmanji one,
    at Jaccard >= min_jaccard with at least min_shared shared words. Returns [(kurmanji text, turkish tags, turkish text)]."""
    when = lambda s: datetime.fromisoformat(s).timestamp() / 3600  # noqa: E731
    # Compare only in the shared vocabulary: a Kurmanji word with no Turkish counterpart and a Turkish word no Kurmanji
    # word reaches would only widen the union, whatever the pair.
    kus = [ku_set(t, kmap) for _, t in ku]
    sets = [tr_set(t) for _, t, _ in tr]
    reach = set().union(*kus) if kus else set()
    exist = set().union(*sets) if sets else set()
    kus = [k & exist for k in kus]
    sets = [s & reach for s in sets]
    index: dict[str, list[int]] = {}
    for i, s in enumerate(sets):
        for w in s:
            index.setdefault(w, []).append(i)
    pairs = []
    for (d, t), k in zip(ku, kus):
        h = when(d)
        cand = Counter(i for w in k for i in index.get(w, ()) if abs(when(tr[i][0]) - h) <= hours)
        best = max(((c / len(k | sets[i]), i) for i, c in cand.items() if c >= min_shared), default=(0, None))
        if best[0] >= min_jaccard:
            pairs.append((t, tr[best[1]][2], tr[best[1]][1]))
    return pairs


def compare(pairs) -> dict:
    """Of matched pairs whose Turkish headline carries a tag, how many Kurmanji versions keep it, and how many carry
    it where the Turkish one does not."""
    from capraz_pipeline.aix import wilson
    out = {}
    for f in FEATS:
        tr_has = [f in tr_feats(tg) and f in ku_tags(t) for t, tg, _ in pairs if f in tr_feats(tg)]
        ku_only = sum(f in ku_tags(t) and f not in tr_feats(tg) for t, tg, _ in pairs)
        n, k = len(tr_has), sum(tr_has)
        out[f] = {"turkish_n": n, "kept": k, "kept_share": round(k / n, 4) if n else None,
                  "ci95": [round(x, 4) for x in wilson(k, n)] if n else None, "kurmanji_only": ku_only}
    return out


def matched(ku, tr, kmap: dict[str, str] | None = None) -> dict:
    kmap = json.loads(MAP.read_text(encoding="utf-8")) if kmap is None and MAP.exists() else kmap
    if not kmap:
        return {"run": False, "how": "needs validation/turkishlab/data/ku_tr_map.json (see data/README.md)"}
    tr = [x for x in tr if TURKISH.match(x[1])]  # AA's Bosnian and other-language headlines share the Turkish feed
    pairs = match(ku, tr, kmap)
    return {"run": True, "map_pairs": len(kmap), "kurmanji_headlines": len(ku), "turkish_headlines": len(tr),
            "matched_pairs": len(pairs), "tags": compare(pairs),
            "how": "AA Kurmanji to AA Turkish within 48 h, Jaccard >= 0.3 on mapped words, >= 2 shared; Turkish tags from "
                   "the lab lexicon, Kurmanji tags from a small v1 list; kept = the Kurmanji headline carries the same tag"}
