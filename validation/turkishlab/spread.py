"""16_spread: who introduces a phrase that other outlets then use. Per event, word bigrams (content words) that are absent
from the event's AA first headline and appear in the headlines of 3+ outlets; the outlets are ordered by the earliest
publication time of a headline using the phrase, batch-stamped headlines skipped (analyze.batch_minutes). The outlet
with the strictly earliest time introduces; the rest are later users. Outlets are the unit. Counts only: no phrase text.
Caveat: the time is the crawl or publication stamp on the headline, and the two differ."""
import re
from collections import Counter, defaultdict

from capraz_pipeline.aix import _bloc, boot_mean_ci
from capraz_pipeline.analyze import batch_minutes

from .corpus import articles, event_ids

WORD = re.compile(r"(?<![a-zçğıöşüâîû'])[a-zçğıöşüâîû]{3,}")
STOP = set("için ile gibi daha olarak sonra kadar ama çok bir bu şu veya ancak ise göre var yok oldu olan etti ediyor "
           "nedeniyle ardından ilk son her tüm birlikte karşı üzerine hakkında".split())
MIN_USERS, MIN_PHRASES = 3, 20  # outlets that must use a phrase; phrases an outlet must take part in to be ranked


def bigrams(t: str) -> set[str]:
    w = [x for x in WORD.findall(t) if x not in STOP]
    return {f"{a} {b}" for a, b in zip(w, w[1:])}


def run(core: dict, packs: list[dict], lean: dict[str, int | None], top: int = 10, min_phrases: int = MIN_PHRASES) -> dict:
    arts = articles(core, packs)
    if not any(a["d"] for a in arts.values()):
        return {"run": False, "how": "packs carry no publication time"}
    batch = batch_minutes({"s": a["s"], "d": a["d"]} for a in arts.values() if a["d"])
    intro, later, phrases, ties, no_aa = Counter(), Counter(), 0, 0, 0
    for ids in event_ids(core, arts):
        aa = sorted((arts[i] for i in ids if arts[i]["s"] == "aa" and arts[i]["d"]), key=lambda a: a["d"])
        if not aa:
            no_aa += 1
            continue
        seen = bigrams(aa[0]["t"])
        first = defaultdict(dict)  # phrase -> outlet -> earliest real time
        users = defaultdict(set)
        for i in ids:
            a = arts[i]
            for p in bigrams(a["t"]) - seen:
                users[p].add(a["s"])
                if a["d"] and (a["s"], a["d"][11:16]) not in batch and (a["s"] not in first[p] or a["d"] < first[p][a["s"]]):
                    first[p][a["s"]] = a["d"]
        for p, o in users.items():
            if len(o) < MIN_USERS or len(first[p]) < 2:
                continue
            order = sorted(first[p].items(), key=lambda x: x[1])
            if order[0][1] == order[1][1]:
                ties += 1
                continue
            phrases += 1
            intro[order[0][0]] += 1
            later.update(s for s, _ in order[1:])
    outlets = {s: {"lean": lean.get(s), "introduced": intro[s], "later": later[s],
                   "intro_share": round(intro[s] / (intro[s] + later[s]), 4)}
               for s in set(intro) | set(later) if intro[s] + later[s] >= min_phrases and s != "aa"}
    ranked = sorted(outlets, key=lambda s: (-outlets[s]["intro_share"], s))
    bloc = {}
    for b in ("left", "right"):
        v = [outlets[s]["intro_share"] for s in outlets if _bloc(outlets[s]["lean"]) == b]
        lo, hi = boot_mean_ci(v) if v else (None, None)
        bloc[b] = {"outlets": len(v), "mean_intro_share": round(sum(v) / len(v), 4) if v else None,
                   "ci95": [round(lo, 4), round(hi, 4)] if v else None}
    return {"run": True, "phrases_with_a_clear_first_user": phrases, "phrases_tied_for_first": ties,
            "events_without_aa_headline": no_aa, "min_outlets_per_phrase": MIN_USERS, "min_phrases_to_rank": min_phrases,
            "top_introducers": [{"outlet": s, **outlets[s]} for s in ranked[:top]],
            "top_introducers_by_bloc": dict(Counter(_bloc(outlets[s]["lean"]) or "unplaced" for s in ranked[:top])),
            "by_bloc": bloc,
            "limits": ["The time on a headline is when it was crawled or stamped, not always when it went live; both differ.",
                       "Outlets that publish in batch slots are mostly skipped, so who they introduce is undercounted.",
                       "An introducer is the first outlet with a real time to use a phrase, not the author of it; the "
                       "phrase may come from a source outside the corpus."]}

