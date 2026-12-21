"""python -m validation.axislab [--boun-dir DIR] [--boot N]

A government–opposition score for every outlet, learned from its own word choice inside events (plan:
.10x/specs/2026-12-21-axislab-plan.md). Each outlet's words in an event are compared with the event mean, so the
story mix cancels out (an event fixed effect). A ridge regression learns the hand lean (0–100) from those centred word
profiles. The gate is the out-of-sample Spearman on placed outlets, each held out in turn; placements for unplaced
outlets are written only when it passes. Writes aggregates and single words only: no headline text.
"""
import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from scipy.stats import spearmanr
from sklearn.linear_model import RidgeCV

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "pipeline"))
from capraz_pipeline.aix import _bloc  # noqa: E402
from capraz_pipeline.lens import is_notice_article  # noqa: E402
from capraz_pipeline.store import tr_lower  # noqa: E402

from validation.turkishlab.__main__ import WORD, is_kurmanji, lemma_map  # noqa: E402

OUT = REPO / "validation" / "reference" / "axislab.json"
SEO = re.compile(r"son dakika|canlı izle|canlı yayın|izle|kimdir|nedir|ne zaman|nerede|hangi kanalda|şifresiz")
GATE = 0.8          # out-of-sample Spearman a run must reach before unplaced outlets get a placement
MIN_EVENTS = 30     # events an outlet must share with both blocs before it gets a score
MIN_OUTLETS = 5     # a word must be used by this many outlets, so no outlet is identified by its own name
ALPHAS = np.logspace(-6, 4, 21)


def words(t: str, lemmas: dict) -> set[str]:
    return {lemmas.get(w, w) for w in WORD.findall(SEO.sub(" ", t))}


def events(core: dict, packs: list[dict], lemmas: dict) -> tuple[list[dict], dict]:
    """Per event with both blocs: outlet -> list of word sets, one per distinct Turkish non-notice headline."""
    lean = {s["s"]: s.get("lean") for s in core["S"]}
    src = core["meta"]["packs"]["sources"]  # a pack's s indexes this list, not core["FD"]
    art = {}
    for p in packs:
        for i, s, t, nu in zip(p["i"], p["s"], p["t"], p["nu"]):
            low = tr_lower(t).replace("’", "'")
            if not is_kurmanji(low) and not is_notice_article({"t": t, "nu": nu}):
                art[i] = (src[s], low)
    out = []
    for e in core["E"]:
        per, seen = defaultdict(list), set()
        for a in e["a"]:
            if a in art and art[a][1] not in seen:  # an identical headline in the event is a wire copy: once
                seen.add(art[a][1])
                per[art[a][0]].append(words(art[a][1], lemmas))
        if {"left", "right"} <= {_bloc(lean.get(o)) for o in per}:
            out.append(per)
    return out, lean


def centred(evs: list[dict]) -> tuple[csr_matrix, np.ndarray, np.ndarray, list[str], list[str]]:
    """One row per (event, outlet): the share of the outlet's headlines using each word, minus the event's mean over
    its outlets. Returns the rows, each row's event and outlet index, the outlets and the vocabulary."""
    used = defaultdict(set)
    for per in evs:
        for o, hs in per.items():
            for w in set().union(*hs):
                used[w].add(o)
    vocab = sorted(w for w, os in used.items() if len(os) >= MIN_OUTLETS)
    col = {w: j for j, w in enumerate(vocab)}
    outlets = sorted({o for per in evs for o in per})
    oix = {o: k for k, o in enumerate(outlets)}
    data, ri, ci, ev, out = [], [], [], [], []
    for e, per in enumerate(evs):
        share = {}
        for o, hs in per.items():
            c = defaultdict(float)
            for h in hs:
                for w in h:
                    if w in col:
                        c[col[w]] += 1 / len(hs)
            share[o] = c
        mean = defaultdict(float)
        for c in share.values():
            for j, v in c.items():
                mean[j] += v / len(share)
        for o, c in share.items():
            r = len(ev)
            for j, m in mean.items():
                data.append(c.get(j, 0.0) - m)
                ri.append(r)
                ci.append(j)
            ev.append(e)
            out.append(oix[o])
    Z = csr_matrix((data, (ri, ci)), shape=(len(ev), len(vocab)))
    return Z, np.array(ev), np.array(out), outlets, vocab


def profiles(Z, ev, out, n_out: int, w: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Each outlet's mean centred row over its events, with event weights w (bootstrap counts); and its event count."""
    rw = w[ev].astype(float)
    A = csr_matrix((rw, (out, np.arange(len(ev)))), shape=(n_out, len(ev)))
    n = np.asarray(A.sum(axis=1)).ravel()
    return np.asarray((A @ Z).todense()) / np.maximum(n, 1)[:, None], n


def held_out(X: np.ndarray, y: np.ndarray) -> np.ndarray:
    """Predict each placed outlet from a ridge fitted on the others (the penalty chosen inside the fold)."""
    return np.array([RidgeCV(alphas=ALPHAS).fit(np.delete(X, k, 0), np.delete(y, k)).predict(X[k:k + 1])[0]
                     for k in range(len(y))])


def pct(a, axis=0):
    return np.percentile(a, [2.5, 97.5], axis=axis)


def run(core: dict, packs: list[dict], lemmas: dict | None = None, boot: int = 200, seed: int = 11) -> dict:
    evs, lean = events(core, packs, lemmas or {})
    Z, ev, out, outlets, vocab = centred(evs)
    X, n_ev = profiles(Z, ev, out, len(outlets), np.ones(len(evs)))
    keep = n_ev >= MIN_EVENTS
    placed = np.array([keep[k] and lean.get(o) is not None for k, o in enumerate(outlets)])
    unplaced = keep & ~placed
    y = np.array([lean[o] for k, o in enumerate(outlets) if placed[k]], float)
    pred = held_out(X[placed], y)
    rho = float(spearmanr(pred, y).statistic)
    full = RidgeCV(alphas=ALPHAS).fit(X[placed], y)
    rng = np.random.default_rng(seed)
    rhos, preds, places = [], [], []
    for _ in range(boot):  # resample events with replacement, rebuild every profile, redo the whole held-out run
        Xb, _ = profiles(Z, ev, out, len(outlets), np.bincount(rng.integers(0, len(evs), len(evs)), minlength=len(evs)))
        pb = held_out(Xb[placed], y)
        rhos.append(spearmanr(pb, y).statistic)
        preds.append(pb)
        places.append(RidgeCV(alphas=ALPHAS).fit(Xb[placed], y).predict(Xb[unplaced]) if unplaced.any() else [])
    lo, hi = pct(rhos)
    gate = "pass" if rho >= GATE else "fail"
    plo, phi = pct(np.array(preds))
    order = np.argsort(full.coef_)
    res = {
        "method": "ridge on event-centred word shares; leave-one-outlet-out; bootstrap over events",
        "gate_rule": f"held-out Spearman >= {GATE}",
        "gate": gate,
        "spearman_held_out": round(rho, 3), "spearman_ci95": [round(lo, 3), round(hi, 3)],
        "bootstrap": boot, "events": len(evs), "unplaced_outlets_scored": int(unplaced.sum()), "words": len(vocab), "alpha": float(full.alpha_),
        "placed": {o: {"lean": lean[o], "score": round(float(p), 1), "ci95": [round(float(a), 1), round(float(b), 1)],
                       "n_events": int(n_ev[k])}
                   for (k, o), p, a, b in zip([(k, o) for k, o in enumerate(outlets) if placed[k]], pred, plo, phi)},
        "words_toward_high_lean": [vocab[j] for j in order[::-1][:15]],
        "words_toward_low_lean": [vocab[j] for j in order[:15]],
        "limits": ["The score is on the hand-lean scale (0-100) and is learned from it: it can only repeat the hand "
                   "placements' view, not test it.",
                   f"Only outlets with {MIN_EVENTS}+ events shared with both blocs get a score.",
                   "Word choice also follows house style (wire use, SEO formats, length); event centring removes the "
                   "story mix, not style."],
    }
    if gate == "pass":
        ulo, uhi = pct(np.array(places))
        res["placements"] = {o: {"score": round(float(p), 1), "ci95": [round(float(a), 1), round(float(b), 1)],
                                 "n_events": int(n_ev[k])}
                             for (k, o), p, a, b in zip([(k, o) for k, o in enumerate(outlets) if unplaced[k]],
                                                        full.predict(X[unplaced]), ulo, uhi)}
    return res


def main(argv=None) -> None:
    from biasguard.news import _load
    ap = argparse.ArgumentParser(prog="validation.axislab")
    ap.add_argument("--data", type=Path, default=REPO / "public" / "data")
    ap.add_argument("--boun-dir", type=Path, help="UD_Turkish-BOUN checkout (CC BY-SA 4.0) for lemmas")
    ap.add_argument("--boot", type=int, default=200)
    a = ap.parse_args(argv)
    res = run(_load(a.data / "core.bin"), [_load(p) for p in sorted(a.data.glob("a-*.bin"))],
              lemma_map(a.boun_dir) if a.boun_dir else None, a.boot)
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps({k: res[k] for k in ("gate", "spearman_held_out", "spearman_ci95", "events", "words")}))


if __name__ == "__main__":
    main()
