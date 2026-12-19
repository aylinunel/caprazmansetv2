"""python -m validation.simbench --tupc-dir <folder with the three TuPC-2016 files from osf.io/wp83a>

Scores cluster.vectors() cosine on human-rated Turkish paraphrase pairs. Writes numbers only: the data has no
licence, so no sentence may be committed, logged or printed.
"""
import argparse
import csv
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

import numpy as np
from scipy.stats import spearmanr
from sklearn.metrics import roc_auc_score

REPO = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO / "pipeline"))
from capraz_pipeline.cluster import vectors  # noqa: E402
from capraz_pipeline.config import PARAMS  # noqa: E402

OUT = REPO / "validation" / "reference" / "simbench.json"
FILES = {
    "whole": ("TuPC_whole_dataset.txt", "6968329ed06c7225ce69d391bc799f4f6dbe92157780e61f9af2de19ad671582"),
    "train": ("TuPC_train_set.txt", "4067d92278411d81b348428db6d45b6d24b2d9a6ea7306c6bee9f4dc1303ffe1"),
    "test": ("TuPC_test_set.txt", "9cbcac1bd13e1c361225e1c8baed9b986663110bb706d9cfda670438be3995a6"),
}
GRID = np.round(np.arange(0.10, 0.805, 0.01), 2)
# Self-written pairs, not TuPC: their cosines are the fingerprint of vectors() that the staleness test checks.
FINGERPRINT = [
    ("İzmir'de 5,1 büyüklüğünde deprem", "İzmir'de korkutan deprem: büyüklüğü 5,1"),
    ("Merkez Bankası faizi sabit tuttu", "Merkez Bankası faiz kararını açıkladı"),
    ("Merkez Bankası faizi sabit tuttu", "İzmir'de 5,1 büyüklüğünde deprem"),
    ("Milli takım İtalya'yı 2-1 yendi", "Milli takım İtalya karşısında 2-1 kazandı"),
    ("Akaryakıta yeni zam geldi", "Benzine ve motorine zam geldi"),
    ("Akaryakıta yeni zam geldi", "Milli takım İtalya'yı 2-1 yendi"),
]
LIMITS = [
    "Pairs of sentences, not events: merge, the 48-hour window and the outlet floor are not tested.",
    "TuPC sentences are about twice as long as headlines (median 20 words).",
    "32 positive pairs are near copies; TuPC negatives are hard (topically close).",
    "IDF is fitted on TuPC sentences, not on a day of headlines.",
]


def read(path: Path) -> list[list[str]]:
    # QUOTE_NONE: TuPC sentences contain bare double quotes; the default reader merges rows across them.
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE))[1:]


def load(folder: Path) -> dict[str, list[list[str]]]:
    out = {}
    for split, (name, want) in FILES.items():
        got = hashlib.sha256((folder / name).read_bytes()).hexdigest()
        if got != want:
            raise SystemExit(f"{name}: sha256 {got}, expected {want}. Download TuPC-2016 again from osf.io/wp83a.")
        out[split] = read(folder / name)
    return out


def key(r: list[str]) -> tuple[str, str]:
    return r[0].strip(), r[1].strip()


def cosines(pairs: list[tuple[str, str]], vec=vectors) -> np.ndarray:
    sents = sorted({s for p in pairs for s in p})
    X, ix = vec(sents), {s: i for i, s in enumerate(sents)}
    return np.array([float(X[ix[a]].multiply(X[ix[b]]).sum()) for a, b in pairs])


def fingerprint() -> dict:
    return {"threshold": PARAMS.cluster_threshold, "cosines": [round(c, 4) for c in cosines(FINGERPRINT).tolist()]}


def prf(cos: np.ndarray, y: np.ndarray, thr: float) -> dict:
    pred = cos >= thr
    tp = int((pred & y).sum())
    p = tp / pred.sum() if pred.sum() else 0.0
    r = tp / y.sum() if y.sum() else 0.0
    return {"precision": round(p, 3), "recall": round(r, 3), "f1": round(2 * p * r / (p + r) if p + r else 0.0, 3)}


def evaluate(splits: dict[str, list[list[str]]], thr: float, vec=vectors, boot: int = 2000) -> dict:
    whole = splits["whole"]
    counts = Counter(map(key, whole))
    whole = [r for r in whole if counts[key(r)] == 1]  # TuPC's repeated pairs carry conflicting ratings: drop every copy
    train = [r for r in splits["train"] if r[2] in ("0", "1")]
    seen = {key(r) for r in train}
    test = [r for r in splits["test"] if r[2] in ("0", "1") and key(r) not in seen]

    cos = dict(zip(map(key, whole + train + test), cosines([key(r) for r in whole + train + test], vec)))
    c = lambda rs: np.array([cos[key(r)] for r in rs])  # noqa: E731
    lab = lambda rs, i: np.array([r[i] == "1" for r in rs])  # noqa: E731
    binary = [r for r in whole if r[4] in ("0", "1")]

    ctr, ytr, cte, yte = c(train), lab(train, 2), c(test), lab(test, 2)
    best = float(GRID[int(np.argmax([prf(ctr, ytr, t)["f1"] for t in GRID]))])
    f1 = lambda cs, ys, t: prf(cs, ys, t)["f1"]  # noqa: E731
    # shortcut: plain pair bootstrap (biaslab.paired_bootstrap needs Row families); fine while pairs are independent
    idx = np.random.default_rng(0).integers(0, len(test), (boot, len(test)))
    diffs = [f1(cte[i], yte[i], best) - f1(cte[i], yte[i], thr) for i in idx]
    return {
        "pairs": {"whole": len(whole), "whole_rated_0_or_1": len(binary), "dropped_repeats": len(splits["whole"]) - len(whole),
                  "train": len(train), "test": len(test), "test_also_in_train": sum(key(r) in seen for r in splits["test"])},
        "spearman_whole": round(float(spearmanr(c(whole), [float(r[3].replace(",", ".")) for r in whole]).statistic), 3),
        "auc_whole": round(float(roc_auc_score(lab(binary, 4), c(binary))), 3),
        "current_threshold": thr,
        "best_threshold_on_train": best,
        "train_at_best": prf(ctr, ytr, best),
        "test_at_current": prf(cte, yte, thr),
        "test_at_best": prf(cte, yte, best),
        "test_f1_best_minus_current_ci95": [round(float(np.percentile(diffs, q)), 3) for q in (2.5, 97.5)],
    }


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="validation.simbench")
    ap.add_argument("--tupc-dir", type=Path, required=True)
    a = ap.parse_args(argv)
    res = {"dataset": "TuPC-2016 (Eyecioglu & Keller 2016, CICLing), osf.io/wp83a; not redistributed",
           "files": {s: h for s, (_, h) in FILES.items()}, "fingerprint": fingerprint(),
           **evaluate(load(a.tupc_dir), PARAMS.cluster_threshold), "limits": LIMITS}
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: v for k, v in res.items() if k not in ("files", "limits")}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
