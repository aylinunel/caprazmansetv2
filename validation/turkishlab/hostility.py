"""4_groups_classifier: a hostility score trained on TurkishHateMap (forum posts, CC BY-SA 4.0), applied to headlines that
name a group. NOT validated on headlines: the backlog asks for AUC >= 0.75 on 300 hand-coded headlines naming a group,
and none exist, so the section carries "validated": false and the model must not be used on the site. Aggregates only;
the model and the dataset are never saved."""
import json
import re
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from scipy.sparse import hstack

from .corpus import articles, event_ids
from . import lexicon as L

GROUP = {k: re.compile(p) for k, p in L.GROUP.items()}
CLIP, TOP = 400, 0.9  # characters read per post; quantile of group-headline scores flagged as "top decile"
HOSTILE = {0, 1}  # label ids: offensive, hate. 2 neutral, 3 civilized.


def load(hate_dir: Path) -> tuple[list[str], np.ndarray, list[str]]:
    """texts, hostile 0/1, config name; every <config>/<split>.jsonl under hate_dir (split is ignored: we split by config)."""
    texts, y, cfg = [], [], []
    for f in sorted(hate_dir.glob("*/*.jsonl")):
        for line in f.read_text(encoding="utf-8").splitlines():
            r = json.loads(line)
            texts.append(r["text"][:CLIP].replace("’", "'"))
            y.append(r["label"] in HOSTILE)
            cfg.append(f.parent.name)
    return texts, np.array(y, dtype=int), cfg


def vectorizer() -> tuple[TfidfVectorizer, TfidfVectorizer]:
    return (TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), min_df=3, max_features=300_000, sublinear_tf=True,
                            lowercase=False),
            TfidfVectorizer(analyzer="word", ngram_range=(1, 1), min_df=2, sublinear_tf=True, lowercase=False))


def fit_text(texts: list[str]):
    """Fits the two TF-IDF vectorizers on tr_lower()ed texts (labels unused) and returns (transform, matrix)."""
    from capraz_pipeline.store import tr_lower
    vs = vectorizer()
    low = [tr_lower(t) for t in texts]
    X = hstack([v.fit_transform(low) for v in vs]).tocsr()
    return (lambda ts: hstack([v.transform([tr_lower(t) for t in ts]) for v in vs]).tocsr()), X


def classify(X, y) -> LogisticRegression:
    return LogisticRegression(C=2.0, max_iter=300, class_weight="balanced").fit(X, y)


def by_config(X, y, cfg: list[str]) -> dict:
    """Leave-one-config-out: every config is scored by a model that never saw it. The TF-IDF vocabulary and idf come from all
    texts (no labels), which is the only thing the held-out configs share with training."""
    cfg = np.array(cfg)
    pooled, per = np.zeros(len(y)), {}
    for c in sorted(set(cfg)):
        te = cfg == c
        pooled[te] = classify(X[~te], y[~te]).decision_function(X[te])
        per[c] = {"n": int(te.sum()), "hostile_share": round(float(y[te].mean()), 4),
                  "auc": round(float(roc_auc_score(y[te], pooled[te])), 4) if 0 < y[te].sum() < te.sum() else None}
    return {"pooled_auc": round(float(roc_auc_score(y, pooled)), 4), "per_config": per}


def apply(model, transform, core: dict, packs: list[dict], gap_fn) -> dict:
    """Score headlines naming a lab GROUP; right-minus-left gap in the hostile share, within events, outlets as the unit."""
    arts = articles(core, packs)
    named = {i: [g for g, r in GROUP.items() if r.search(a["t"])] for i, a in arts.items()}
    named = {i: g for i, g in named.items() if g}
    if not named:
        return {"group_headlines": 0}
    ids = list(named)
    score = dict(zip(ids, model.decision_function(transform([arts[i]["t"] for i in ids]))))
    cut = float(np.quantile(list(score.values()), TOP))
    out = {"group_headlines": len(ids), "flag_at_decision_score": {"zero": 0.0, "top_decile": round(cut, 3)},
           "share_flagged": {k: round(float(np.mean([s > t for s in score.values()])), 4)
                             for k, t in (("zero", 0.0), ("top_decile", cut))}}
    for name, t in (("zero", 0.0), ("top_decile", cut)):
        events = [[(arts[i]["bloc"], arts[i]["s"], {"hostile"} if score[i] > t else set()) for i in ev if i in score]
                  for ev in event_ids(core, arts)]
        out[f"within_event_gap_{name}"] = gap_fn([e for e in events if e], "hostile")
    return out


def section(hate_dir: Path | None, core: dict, packs: list[dict], gap_fn) -> dict:
    if not hate_dir:
        return {"run": False, "how": "pass --hate-dir with <config>/<split>.jsonl from turkish-nlp-suite/TurkishHateMap"}
    texts, y, cfg = load(hate_dir)
    transform, X = fit_text(texts)
    return {"run": True, "validated": False, "source": "turkish-nlp-suite/TurkishHateMap, CC BY-SA 4.0",
            "posts": len(y), "hostile_share": round(float(y.mean()), 4), "target": "hostile = offensive or hate",
            "held_out_by_config": by_config(X, y, cfg),
            "headlines": apply(classify(X, y), transform, core, packs, gap_fn),
            "limits": ["Trained on forum posts, applied to news headlines: a large domain shift, so scores are not "
                       "probabilities and the AUC above says nothing about headlines.",
                       "Not validated on headlines (backlog: AUC >= 0.75 on 300 hand-coded headlines naming a group; "
                       "none exist). Do not use on the site.",
                       "Headlines name a group by the lab GROUP lexicon; a hostile score is not a claim about intent."]}
