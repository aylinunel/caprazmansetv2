"""Shared loader for the lab modules that need every Turkish headline with its outlet, bloc and time, grouped by event."""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline"))
from capraz_pipeline.aix import _bloc  # noqa: E402
from capraz_pipeline.store import tr_lower  # noqa: E402

from . import lexicon as L  # noqa: E402

KURMANJI = re.compile(L.KURMANJI)


def articles(core: dict, packs: list[dict]) -> dict[str, dict]:
    """Turkish headlines by id: tr_lower text (’ -> '), outlet, bloc, time and category (or None). Kurmanji headlines are left out."""
    lean = {s["s"]: s.get("lean") for s in core["S"]}
    src = core["meta"]["packs"]["sources"]  # a pack's s indexes this list, not core["FD"]
    cats, out = core["meta"]["packs"].get("cats"), {}
    for p in packs:
        none = [None] * len(p["i"])
        for i, s, t, d, c in zip(p["i"], p["s"], p["t"], p.get("d") or none, p.get("c") or none):
            t = tr_lower(t).replace("’", "'")
            if not KURMANJI.match(t):
                out[i] = {"s": src[s], "bloc": _bloc(lean.get(src[s])) or "unplaced", "t": t, "d": d, "c": cats[c] if cats and c is not None else None}
    return out


def event_ids(core: dict, arts: dict[str, dict]) -> list[list[str]]:
    """Per event the Turkish article ids, an identical text (a wire copy) kept once."""
    events = []
    for e in core["E"]:
        seen, ids = set(), []
        for a in e["a"]:
            if a in arts and arts[a]["t"] not in seen:
                seen.add(arts[a]["t"])
                ids.append(a)
        events.append(ids)
    return events
