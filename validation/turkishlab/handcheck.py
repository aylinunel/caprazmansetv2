"""Hand checks, paired labelling and the publication gate for the lab (plan: .10x/specs/2026-12-21-gate-plan.md).

python -m validation.turkishlab.handcheck sample --measure 2|3|5|9|11|13|15|17|18 --n 200 --out DIR   sheet for two coders
python -m validation.turkishlab.handcheck agree --a A.csv --b B.csv [--key K.csv] [--record]
python -m validation.turkishlab.handcheck pairs --n 300 --out DIR                    headline pairs for "which is more loaded?"
python -m validation.turkishlab.handcheck bt --in judged.csv                         Bradley-Terry score per outlet
python -m validation.turkishlab.handcheck gate                                       writes reference/turkishlab-gates.json

Sheets hold headline text (publisher copyright), so `sample` and `pairs` refuse to write inside the repository.
"""
import argparse
import csv
import json
import random
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

from .__main__ import REPO, _bloc, is_kurmanji, tags, tr_lower  # noqa: I001
from . import choices  # noqa: E402
from capraz_pipeline.aix import _load  # noqa: E402 (sys.path is set by .__main__)

REF = REPO / "validation" / "reference"
LAB, CHECKS, GATES = REF / "turkishlab.json", REF / "turkishlab-handchecks.json", REF / "turkishlab-gates.json"
MEASURES = {"2": ("2_agency", ("death:", "evidential")), "3": ("3_quotes", ("quote:",)), "5": ("5_grief", ("grief:",)),
            "9": ("9_excuse", ("excuse",)), "11": ("11_women", ("women:",)), "13": ("13_party", ("party:named",)), "15": ("15_economy", ("price:",)),
            "17": ("17_death_verb", ("verb:",)), "18": ("18_titles", ("title:",))}
KAPPA_MIN, PRECISION_MIN, MIN_CODED = 0.6, 0.8, 150  # why these numbers: the gate plan


def _outside_repo(out: Path) -> Path:
    out = Path(out).resolve()
    if out == REPO or REPO in out.parents:
        sys.exit(f"refusing to write headline text inside the repository: {out}")
    out.mkdir(parents=True, exist_ok=True)
    return out


def _write(path: Path, header: list[str], rows: list[list]) -> None:
    with open(path, "w", newline="", encoding="utf-8-sig") as f:  # BOM so Excel reads the Turkish letters
        csv.writer(f).writerows([header] + rows)


def _read(path: Path) -> list[dict]:
    with open(path, newline="", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def load(core: dict, packs: list[dict]) -> list[dict]:
    """One row per Turkish headline: id, outlet, bloc, original text, lab tags, event index (or None)."""
    lean = {s["s"]: s.get("lean") for s in core["S"]}
    src = core["meta"]["packs"]["sources"]  # a pack's s indexes this list, not core["FD"]
    event = {a: k for k, e in enumerate(core["E"]) for a in e["a"]}
    rows = []
    for p in packs:
        for i, s, t, d in zip(p["i"], p["s"], p["t"], p.get("d") or [None] * len(p["i"])):
            low = tr_lower(t).replace("’", "'")
            if not is_kurmanji(low):
                rows.append({"id": i, "outlet": src[s], "bloc": _bloc(lean.get(src[s])) or "unplaced", "text": t,
                             "key": low, "tags": tags(low) | choices.tags(low, d), "event": event.get(i)})
    return rows


def dedupe(rows: list[dict]) -> list[dict]:
    """Wire copies (the same text inside one event) are coded once."""
    seen, out = set(), []
    for r in rows:
        if (r["event"], r["key"]) not in seen:
            seen.add((r["event"], r["key"]))
            out.append(r)
    return out


def sample(rows: list[dict], measure: str, n: int, seed: int = 7) -> list[dict]:
    """Half tagged, half untagged headlines, the untagged from events that have a tagged one. Each row carries w, the
    number of headlines it stands for, so recall can be corrected for the over-sampling of tagged ones."""
    prefixes = MEASURES[measure][1]
    lab = lambda r: sorted(t for t in r["tags"] if t.startswith(prefixes))  # noqa: E731
    rows = [r for r in dedupe(rows) if r["event"] is not None]
    tagged = [r for r in rows if lab(r)]
    events = {r["event"] for r in tagged}
    untagged = [r for r in rows if not lab(r) and r["event"] in events]
    rnd = random.Random(seed)
    out = []
    for pool, k in ((tagged, n // 2), (untagged, n - n // 2)):
        pick = rnd.sample(pool, min(k, len(pool)))
        out += [{**r, "lab_tag": ";".join(lab(r)), "w": round(len(pool) / len(pick), 3)} for r in pick]
    rnd.shuffle(out)
    return out


def kappa(a: list[int], b: list[int]) -> float | None:
    n = len(a)
    po = sum(x == y for x, y in zip(a, b)) / n if n else 0
    pe = sum((a.count(v) / n) * (b.count(v) / n) for v in (0, 1)) if n else 1
    return None if pe == 1 else round((po - pe) / (1 - pe), 3)


def agree(a_rows: list[dict], b_rows: list[dict], key_rows: list[dict] | None = None) -> dict:
    """Cohen's kappa between the coders, and precision and recall of the lab tag against rows both coders agree on."""
    cell = lambda r: {"1": 1, "0": 0}.get((r.get("coder") or "").strip())  # noqa: E731
    lab = {r["id"]: r for r in (key_rows or a_rows)}
    b = {r["id"]: cell(r) for r in b_rows}
    both = [(r["id"], cell(r), b.get(r["id"])) for r in a_rows if cell(r) is not None and b.get(r["id"]) is not None]
    out = {"measure": a_rows[0]["measure"] if a_rows else None, "coded_by_both": len(both),
           "kappa": kappa([x[1] for x in both], [x[2] for x in both])}
    cons = [(i, x) for i, x, y in both if x == y]
    tagged = [(i, x) for i, x in cons if lab[i]["lab_tag"]]
    pos = [(i, float(lab[i]["w"])) for i, x in cons if x == 1]
    out |= {"consensus": len(cons), "tagged_in_consensus": len(tagged),
            "precision": round(sum(x for _, x in tagged) / len(tagged), 3) if tagged else None,
            "recall": round(sum(w for i, w in pos if lab[i]["lab_tag"]) / sum(w for _, w in pos), 3) if pos else None}
    return out


def pairs(rows: list[dict], n: int, seed: int = 7) -> list[dict]:
    """One pair per event: a left-placed and a right-placed outlet's headline, different texts, sides shuffled."""
    by = defaultdict(lambda: defaultdict(list))
    for r in dedupe(rows):
        if r["event"] is not None and r["bloc"] in ("left", "right"):
            by[r["event"]][r["bloc"]].append(r)
    rnd = random.Random(seed)
    events = sorted(e for e, v in by.items() if v["left"] and v["right"])
    out = []
    for e in rnd.sample(events, min(n, len(events))):
        pair = [rnd.choice(by[e]["left"]), rnd.choice(by[e]["right"])]
        rnd.shuffle(pair)
        out.append({"pair": len(out) + 1, "event": e, "a": pair[0], "b": pair[1]})
    return out


def bt_fit(a: np.ndarray, b: np.ndarray, score: np.ndarray, k: int, iters: int = 500) -> np.ndarray:
    """Bradley-Terry log-strengths by the MM algorithm. score is 1 if a won, 0 if b won, .5 for a tie. Every outlet
    also plays one drawn game against a phantom of strength 1, so unbeaten outlets stay finite; 0 is the phantom."""
    wins = np.full(k, 0.5) + np.bincount(a, score, k) + np.bincount(b, 1 - score, k)
    games = np.zeros((k, k))
    np.add.at(games, (a, b), 1)
    games = games + games.T
    p = np.ones(k)
    for _ in range(iters):
        new = wins / ((games / (p[:, None] + p[None, :])).sum(1) + 1 / (p + 1))
        done = np.abs(np.log(new / p)).max() < 1e-9
        p = new
        if done:
            break
    return np.log(p)


def bt(judged: list[dict], reps: int = 300, seed: int = 7) -> dict:
    """Per-outlet score (higher = its headlines are judged more loaded) with a bootstrap 95% interval over pairs."""
    val = {"A": 1.0, "B": 0.0, "=": 0.5}
    used = [r for r in judged if (r.get("more_loaded") or "").strip().upper() in val]
    names = sorted({r[s] for r in used for s in ("a_outlet", "b_outlet")})
    ix = {o: i for i, o in enumerate(names)}
    a = np.array([ix[r["a_outlet"]] for r in used])
    b = np.array([ix[r["b_outlet"]] for r in used])
    y = np.array([val[r["more_loaded"].strip().upper()] for r in used])
    point = bt_fit(a, b, y, len(names))
    rnd = np.random.default_rng(seed)
    boots = np.array([bt_fit(a[s], b[s], y[s], len(names)) for s in (rnd.integers(0, len(used), len(used)) for _ in range(reps))])
    lo, hi = np.percentile(boots, [2.5, 97.5], axis=0) if len(used) else (point, point)
    games = np.bincount(a, minlength=len(names)) + np.bincount(b, minlength=len(names))
    return {"judged_pairs": len(used), "outlets": sorted(
        ({"outlet": o, "score": round(float(point[i]), 3), "ci95": [round(float(lo[i]), 3), round(float(hi[i]), 3)], "games": int(games[i])}
         for o, i in ix.items()), key=lambda x: -x["score"])}


def ci_features(section: dict) -> dict[str, bool]:
    """Every feature of a lab section that has a within-event gap, and whether its 95% interval excludes 0."""
    out = {}
    for name, v in section.items():
        if isinstance(v, dict) and "within_event" in v:
            lo, hi = v["within_event"]["ci95"]
            out[name] = v["within_event"]["right_minus_left"] is not None and (lo > 0 or hi < 0)
        elif isinstance(v, dict):
            out |= {f"{name}/{k}": ok for k, ok in ci_features(v).items()}
    return out


def gate(lab: dict, checks: dict) -> dict:
    """public is true only if some feature's within-event interval excludes 0 AND a hand check passes the thresholds."""
    res = {}
    for m, section in lab.items():
        if not m[:1].isdigit():
            continue
        feats = ci_features(section)
        hc = checks.get(m)
        why = [] if any(feats.values()) else ["ci_includes_zero" if feats else "no_within_event_ci"]
        if not hc:
            why.append("no_handcheck")
        else:
            why += (["too_few_coded"] if hc["coded_by_both"] < MIN_CODED else []) \
                + (["kappa_low"] if (hc["kappa"] or 0) < KAPPA_MIN else []) \
                + (["precision_low"] if (hc["precision"] or 0) < PRECISION_MIN else [])
        res[m] = {"public": not why, "reasons": why, "handcheck": hc,
                  "public_features": sorted(f for f, ok in feats.items() if ok) if not why else []}
    return {"thresholds": {"kappa_min": KAPPA_MIN, "precision_min": PRECISION_MIN, "min_coded": MIN_CODED}, "measures": res}


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="validation.turkishlab.handcheck")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("sample", "pairs"):
        p = sub.add_parser(name)
        p.add_argument("--n", type=int, default=200 if name == "sample" else 300)
        p.add_argument("--out", type=Path, required=True)
        p.add_argument("--data", type=Path, default=REPO / "public" / "data")
        p.add_argument("--seed", type=int, default=7)
        if name == "sample":
            p.add_argument("--measure", choices=sorted(MEASURES), required=True)
    p = sub.add_parser("agree")
    p.add_argument("--a", type=Path, required=True)
    p.add_argument("--b", type=Path, required=True)
    p.add_argument("--key", type=Path, help="the uncoded sheet with lab_tag and w, when coders' copies had them removed")
    p.add_argument("--record", action="store_true", help="store the result for the gate")
    sub.add_parser("bt").add_argument("--in", dest="inp", type=Path, required=True)
    sub.add_parser("gate")
    a = ap.parse_args(argv)
    if a.cmd in ("sample", "pairs"):
        out = _outside_repo(a.out)
        rows = load(_load(a.data / "core.bin"), [_load(p) for p in sorted(a.data.glob("a-*.bin"))])
        if a.cmd == "sample":
            s = sample(rows, a.measure, a.n, a.seed)
            _write(out / f"handcheck-m{a.measure}.csv", ["measure", "id", "outlet", "headline", "lab_tag", "w", "coder"],
                   [[a.measure, r["id"], r["outlet"], r["text"], r["lab_tag"], r["w"], ""] for r in s])
        else:
            s = pairs(rows, a.n, a.seed)
            _write(out / "pairs.csv", ["pair", "event", "headline_a", "headline_b", "more_loaded", "a_outlet", "b_outlet"],
                   [[r["pair"], r["event"], r["a"]["text"], r["b"]["text"], "", r["a"]["outlet"], r["b"]["outlet"]] for r in s])
        print(f"{len(s)} rows written to {out}")
    elif a.cmd == "agree":
        res = agree(_read(a.a), _read(a.b), _read(a.key) if a.key else None)
        print(json.dumps(res, ensure_ascii=False))
        if a.record:
            done = json.loads(CHECKS.read_text()) if CHECKS.exists() else {}
            done[MEASURES[res["measure"]][0]] = res
            CHECKS.write_text(json.dumps(done, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    elif a.cmd == "bt":
        res = bt(_read(a.inp))
        print(f"{res['judged_pairs']} judged pairs; score = log strength, 0 = an average outlet; interval = bootstrap over pairs")
        for r in res["outlets"]:
            print(f"{r['outlet']:<24}{r['score']:>7.2f}  [{r['ci95'][0]:.2f}, {r['ci95'][1]:.2f}]  n={r['games']}")
    else:
        lab = {**json.loads(LAB.read_text(encoding="utf-8")), **json.loads(choices.OUT.read_text(encoding="utf-8"))}
        res = gate(lab, json.loads(CHECKS.read_text()) if CHECKS.exists() else {})
        GATES.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        print({m: v["public"] for m, v in res["measures"].items()})


if __name__ == "__main__":
    main()
