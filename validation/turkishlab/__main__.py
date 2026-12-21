"""python -m validation.turkishlab [--boun-dir DIR] [--parl-dir DIR]

Eight measures of how Turkish newsrooms word the same story (plan: .10x/specs/2026-12-20-turkishlab-plan.md). Every
measure is compared inside events, between left- and right-placed outlets that carried the same story, so topic mix
cancels out. Writes aggregates and single words only to validation/reference/turkishlab.json: no headline text.
"""
import argparse
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "pipeline"))
from capraz_pipeline.aix import _bloc, boot_mean_ci, wilson  # noqa: E402
from capraz_pipeline.store import tr_lower  # noqa: E402

from . import hostility, spread  # noqa: E402
from . import lexicon as L  # noqa: E402
from .kumap import matched  # noqa: E402

OUT = REPO / "validation" / "reference" / "turkishlab.json"
WORD = re.compile(r"(?<![a-zçğıöşüâîû'])[a-zçğıöşüâîû]{3,}")  # 3+ letters; the suffix after an apostrophe is not a word
MIN_OUTLET = 300  # headlines an outlet needs before its own rate is reported
C = lambda p: re.compile(p)  # noqa: E731
DEATH = {k: C(p) for k, p in L.DEATH.items()}
VICTIM, FRAME, GROUP = ({k: C(p) for k, p in d.items()} for d in (L.VICTIM, L.FRAME, L.GROUP))
ACTORS = {k: (C(r"\b" + m), C(L.TITLE + m)) for k, m in L.ACTORS.items()}
EVIDENTIAL, THREAT, KURMANJI, QUOTED, SPEECH = map(C, (L.EVIDENTIAL, L.THREAT, L.KURMANJI, L.QUOTED, L.SPEECH))


def is_kurmanji(t: str) -> bool:
    return bool(KURMANJI.match(t))


def quote_kinds(t: str) -> list[str]:
    """'reported' when a speaker colon comes before the span or a speech word right after it; else the outlet's own voice."""
    return ["reported" if ":" in t[:m.start() + 1] or SPEECH.match(t[m.end():].lstrip(" '’\"”")) else "own"
            for m in QUOTED.finditer(t)]


def tags(t: str) -> set[str]:
    """Features of one tr_lower()ed Turkish headline."""
    out = {f"death:{k}" for k, r in DEATH.items() if r.search(t)}
    out |= {"evidential"} if EVIDENTIAL.search(t) else set()
    out |= {f"quote:{k}" for k in quote_kinds(t)}
    if any(o.startswith("death:") for o in out):
        registers = [k for k, r in FRAME.items() if r.search(t)] + [o[6:] for o in out if o.startswith("death:")]
        out |= {f"grief:{v}:{g}" for v, r in VICTIM.items() if r.search(t) for g in registers}
    for g, r in GROUP.items():
        if r.search(t):
            out |= {f"group:{g}"} | ({f"group_threat:{g}"} if THREAT.search(t) else set())
    for a, (mention, titled) in ACTORS.items():
        if mention.search(t):
            out |= {f"actor:{a}"} | ({f"actor_titled:{a}"} if titled.search(t) else set())
    return out


def logodds(a: Counter, b: Counter, prior: Counter, a0: float = 1000.0) -> dict[str, float]:
    """z-scores of a over b with an informative Dirichlet prior (Monroe, Colaresi & Quinn 2008, eq. 22)."""
    na, nb, n0 = sum(a.values()), sum(b.values()), sum(prior.values())
    z = {}
    for w in set(a) | set(b):
        p = a0 * prior[w] / n0
        d = math.log((a[w] + p) / (na + a0 - a[w] - p)) - math.log((b[w] + p) / (nb + a0 - b[w] - p))
        z[w] = d / math.sqrt(1 / (a[w] + p) + 1 / (b[w] + p))
    return z


def lemma_map(boun_dir: Path) -> dict[str, str]:
    """Most frequent UD Turkish-BOUN lemma for each word form, so şehidimiz, şehitler and şehit count as one word."""
    seen: dict[str, Counter] = defaultdict(Counter)
    for f in sorted(boun_dir.glob("*.conllu")):
        for line in f.read_text(encoding="utf-8").splitlines():
            c = line.split("\t")
            if len(c) > 2 and c[0].isdigit():
                seen[tr_lower(c[1])][tr_lower(c[2])] += 1
    return {form: lem.most_common(1)[0][0] for form, lem in seen.items()}


def gap(events: list[list[tuple[str, str, set]]], feat: str, cond: str | None = None) -> dict:
    """Mean over events of right minus left, where each bloc's value is the mean over its outlets of the share of that
    outlet's headlines with feat (among those carrying cond, when given). Outlets, not headlines, are the unit, so a
    prolific outlet's house style counts once per event. Only events where both blocs qualify and feat occurs."""
    diffs = []
    for ev in events:
        per = defaultdict(list)
        for b, o, f in ev:
            if b in ("left", "right") and (cond is None or cond in f):
                per[(b, o)].append(feat in f)
        side = {b: [sum(v) / len(v) for (bb, _), v in per.items() if bb == b] for b in ("left", "right")}
        if side["left"] and side["right"] and any(any(v) for v in per.values()):
            diffs.append(sum(side["right"]) / len(side["right"]) - sum(side["left"]) / len(side["left"]))
    lo, hi = boot_mean_ci(diffs)
    return {"events": len(diffs), "right_minus_left": round(sum(diffs) / len(diffs), 4) if diffs else None,
            "ci95": [round(lo, 4), round(hi, 4)]}


def rates(rows: list[tuple[str, str, set]], feat: str, key: int = 0, min_n: int = 0, cond: str | None = None) -> dict:
    """k, n, rate and Wilson interval of feat per bloc (key 0) or per outlet (key 1)."""
    k, n = Counter(), Counter()
    for r in rows:
        if cond is None or cond in r[2]:
            n[r[key]] += 1
            k[r[key]] += feat in r[2]
    return {g: {"k": k[g], "n": n[g], "rate": round(k[g] / n[g], 5), "ci95": [round(x, 5) for x in wilson(k[g], n[g])]}
            for g in sorted(n) if n[g] >= min_n}


def measure(rows, events, feat, cond=None, outlets=False) -> dict:
    out = {"blocs": rates(rows, feat, cond=cond), "within_event": gap(events, feat, cond)}
    if outlets:
        out["outlets"] = rates(rows, feat, key=1, min_n=MIN_OUTLET if cond is None else 30, cond=cond)
    return out


def wording(rows, events_idx, texts, lemmas: dict[str, str]) -> dict:
    """1. Words right-placed outlets prefer over left-placed ones, counted only inside events both blocs covered."""
    count = {"left": Counter(), "right": Counter()}
    for idx in events_idx:
        if {"left", "right"} <= {rows[i][0] for i in idx}:
            words = defaultdict(set)  # once per outlet per event: one site's repeated formula counts once
            for i in idx:
                if rows[i][0] in count:
                    words[(rows[i][0], rows[i][1])] |= {lemmas.get(w, w) for w in WORD.findall(texts[i])}
            for (b, _), ws in words.items():
                count[b].update(ws)
    prior = count["left"] + count["right"]
    z = logodds(count["right"], count["left"], prior)
    keep = sorted((w for w in z if prior[w] >= 20), key=z.get)
    top = lambda ws: [[w, round(z[w], 2), count["right"][w], count["left"][w]] for w in ws]  # noqa: E731
    return {"lemmatised": bool(lemmas), "word_tokens": {b: sum(c.values()) for b, c in count.items()},
            "right_over_left": top(keep[::-1][:40]),
            "left_over_right": top(keep[:40]), "columns": ["word", "z", "right_count", "left_count"]}


def parliament(parl_dir: Path | None, rows, texts) -> dict:
    """7. Party-distinctive phrases from <party>.txt transcript files, and how often each outlet's headlines use them."""
    if not parl_dir:
        return {"run": False, "how": "pass --parl-dir with one UTF-8 <party>.txt of speeches per party (ParlaMint-TR or TBMM)"}
    big = lambda t: Counter(" ".join(p) for p in zip(*(t.split()[i:] for i in range(2))))  # noqa: E731
    docs = {f.stem: big(" ".join(WORD.findall(tr_lower(f.read_text(encoding="utf-8"))))) for f in sorted(parl_dir.glob("*.txt"))}
    total = sum(docs.values(), Counter())
    phrases = {p: [w for w, s in sorted(logodds(c, total - c, total).items(), key=lambda x: -x[1])[:200] if c[w] >= 5]
               for p, c in docs.items()}
    use = defaultdict(Counter)
    n = Counter(r[1] for r in rows)
    for r, t in zip(rows, texts):
        hb = set(big(" ".join(WORD.findall(t))))
        for p, ws in phrases.items():
            use[r[1]][p] += bool(hb.intersection(ws))
    return {"run": True, "parties": sorted(phrases), "phrases": {p: ws[:30] for p, ws in phrases.items()},
            "outlet_rate": {o: {p: round(use[o][p] / n[o], 5) for p in phrases} for o in sorted(n) if n[o] >= MIN_OUTLET}}


def run(core: dict, packs: list[dict], lemmas: dict | None = None, parl_dir: Path | None = None,
        hate_dir: Path | None = None) -> dict:
    lean = {s["s"]: s.get("lean") for s in core["S"]}
    src = core["meta"]["packs"]["sources"]  # a pack's s indexes this list (build.py), not core["FD"]
    rows, texts, where, kurdish, aa_ku, aa_tr = [], [], {}, Counter(), [], []
    for p in packs:
        for i, s, t, d in zip(p["i"], p["s"], p["t"], p.get("d") or [None] * len(p["i"])):
            t, o = tr_lower(t).replace("’", "'"), src[s]
            if is_kurmanji(t):
                kurdish[o] += 1
                where[i] = ("ku", o)
                if o == "aa" and d:
                    aa_ku.append((d, t))
                continue
            where[i] = len(rows)
            rows.append((_bloc(lean.get(o)) or "unplaced", o, tags(t)))
            texts.append(t)
            if o == "aa" and d:
                aa_tr.append((d, t, rows[-1][2]))
    events_idx, ku_in_events, two_lang, wire = [], 0, 0, 0
    for e in core["E"]:
        idx, seen = [], set()
        for a in e["a"]:
            i = where.get(a)
            if isinstance(i, int):
                wire += texts[i] in seen  # the same headline already in this event: a wire copy, counted once
                if texts[i] not in seen:
                    idx.append(i)
                    seen.add(texts[i])
        ku = [where[a][1] for a in e["a"] if isinstance(where.get(a), tuple)]
        ku_in_events += len(ku)
        two_lang += bool(set(ku) & {rows[i][1] for i in idx})
        events_idx.append(idx)
    events = [[rows[i] for i in idx] for idx in events_idx]
    feats = sorted({f for r in rows for f in r[2]})
    pick = lambda pre: [f for f in feats if f.startswith(pre)]  # noqa: E731
    return {
        "lexicon_version": L.LEXICON_VERSION,
        "corpus": {"turkish_headlines": len(rows), "kurmanji_headlines": sum(kurdish.values()), "events": len(events),
                   "events_left_and_right": sum({"left", "right"} <= {r[0] for r in ev} for ev in events),
                   "wire_copies_dropped_in_events": wire,
                   "headlines_by_bloc": dict(Counter(r[0] for r in rows))},
        "1_wording": wording(rows, events_idx, texts, lemmas or {}),
        "2_agency": {f: measure(rows, events, f, outlets=True) for f in pick("death:") + ["evidential"]},
        "3_quotes": {f: measure(rows, events, f, outlets=True) for f in pick("quote:")},
        "4_groups": {f: measure(rows, events, f) for f in pick("group:") + pick("group_threat:")},
        "4_groups_classifier": hostility.section(hate_dir, core, packs, gap),
        "5_grief": {f: measure(rows, events, f) for f in pick("grief:") if sum(f in r[2] for r in rows) >= 30},
        "6_languages": {"kurmanji_by_outlet": dict(kurdish.most_common()), "kurmanji_in_events": ku_in_events,
                        "events_with_same_outlet_in_both_languages": two_lang},
        "6_languages_matched": matched(aa_ku, aa_tr),
        "7_parliament": parliament(parl_dir, rows, texts),
        "16_spread": spread.run(core, packs, lean),
        "8_deference": {a: {"mentions": rates(rows, f"actor:{a}"),
                            "titled_share": measure(rows, events, f"actor_titled:{a}", cond=f"actor:{a}", outlets=True)}
                        for a in L.ACTORS},
        "limits": ["Lexicon v1 is hand-written: each list is a hypothesis to review, not a finding.",
                   "Left-placed outlets carry few headlines; unplaced sources are left out of every bloc comparison.",
                   "Headline length is not controlled in 8; titles are also cut for space, and some outlets' style books "
                   "always or never use them: read 8 with its per-outlet rates.",
                   "Timestamps are often batch slots, so no measure here uses publication order.",
                   "Kurmanji headlines are counted in 6 (and matched to Turkish ones in 6_languages_matched) and left out of every Turkish measure."],
    }


def main(argv=None) -> None:
    from biasguard.news import _load
    ap = argparse.ArgumentParser(prog="validation.turkishlab")
    ap.add_argument("--data", type=Path, default=REPO / "public" / "data")
    ap.add_argument("--boun-dir", type=Path, help="UD_Turkish-BOUN checkout (CC BY-SA 4.0) for lemmas in measure 1")
    ap.add_argument("--hate-dir", type=Path, help="TurkishHateMap checkout (<config>/<split>.jsonl) for measure 4's classifier")
    ap.add_argument("--parl-dir", type=Path, help="folder of <party>.txt speech files for measure 7")
    a = ap.parse_args(argv)
    res = run(_load(a.data / "core.bin"), [_load(p) for p in sorted(a.data.glob("a-*.bin"))],
              lemma_map(a.boun_dir) if a.boun_dir else None, a.parl_dir, a.hate_dir)
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(res["corpus"], ensure_ascii=False))


if __name__ == "__main__":
    main()
