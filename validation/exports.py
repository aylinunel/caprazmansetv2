"""Public exports: the event benchmark (idea 18) and the outlet feed (idea 19).

    python -m validation.exports --out <dir> [--allow-repo]

Writes <dir>/benchmark/{events.jsonl,README.md} and <dir>/feed/outlets.json. Headline text is never written.
The default --out must sit outside the repository; --allow-repo lifts that guard. Nothing here uses TBMM data.
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / "pipeline"))
from capraz_pipeline.aix import _bloc, _load, load_articles  # noqa: E402
from capraz_pipeline.lens import notice_events  # noqa: E402
from capraz_pipeline.store import tr_lower  # noqa: E402

from validation.turkishlab.__main__ import is_kurmanji  # noqa: E402

LAB = REPO / "validation" / "reference" / "turkishlab.json"
CAVEATS = [
    "Figures come from a hand-written word list (lexicon v1): each list is a hypothesis, not a finding.",
    "Read every rate with its n and 95% interval; outlets with few headlines have wide intervals.",
    "Rates are per outlet within the lab's own rules (Kurmanji headlines excluded, batch timestamps not used).",
    "Court notices are not removed from the outlet headline counts.",
]


def check_out(out: Path, allow_repo: bool = False) -> Path:
    out = out.resolve()
    if (out == REPO or REPO in out.parents) and not allow_repo:
        raise ValueError(f"{out} is inside the repository; choose a folder outside it or pass --allow-repo")
    return out


def urls_by_id(data: Path, months: list[str]) -> dict[str, str]:
    out = {}
    for m in months:
        p = _load(data / f"u-{m}.bin")
        for i, h, u in zip(p["i"], p["h"], p["u"]):
            out[i] = "https://" + p["hosts"][h] + "/" + u
    return out


def _key(title: str) -> str:
    return tr_lower(title).replace("’", "'")


def benchmark_events(core: dict, arts: dict, urls: dict) -> tuple[list[dict], Counter]:
    """Events without court notices, Kurmanji headlines dropped, wire copies flagged (first copy 0, later copies 1)."""
    lean = {s["s"]: s.get("lean") for s in core["S"]}
    notices = notice_events(core, arts)
    stats = Counter()
    out = []
    for e in core["E"]:
        if e["i"] in notices:
            stats["notice_events"] += 1
            continue
        seen, members = set(), []
        for aid in e["a"]:
            a = arts.get(aid)
            if a is None:
                stats["missing_article"] += 1
                continue
            k = _key(a["t"])
            if is_kurmanji(k):
                stats["kurmanji_dropped"] += 1
                continue
            bloc = _bloc(lean.get(a["s"])) or "unplaced"
            members.append([aid, a["s"], bloc, a["d"], urls.get(aid), int(k in seen)])
            seen.add(k)
        if len(members) < 2:
            stats["events_under_2_members"] += 1
            continue
        out.append({"id": e["i"], "topics": e.get("tp", []), "members": members})
    stats["events"] = len(out)
    return out, stats


def outlet_feed(core: dict, arts: dict, lab: dict) -> dict:
    names = {s["s"]: {"name": s.get("n"), "bloc": _bloc(s.get("lean")) or "unplaced"} for s in core["S"]}
    headlines = Counter(a["s"] for a in arts.values() if not is_kurmanji(_key(a["t"])))
    blocks = {f"agency:{k}": v for k, v in lab["2_agency"].items()}
    blocks |= {f"quotes:{k}": v for k, v in lab["3_quotes"].items()}
    blocks |= {f"titled_share:{a}": v["titled_share"] for a, v in lab["8_deference"].items()}
    figs: dict[str, dict] = defaultdict(dict)
    for feat, block in blocks.items():
        for slug, st in block.get("outlets", {}).items():
            figs[slug][feat] = {"n": st["n"], "k": st["k"], "rate": st["rate"], "ci95": st["ci95"]}
    slugs = sorted(set(names) | set(headlines) | set(figs))
    outlets = {s: {**names.get(s, {"name": None, "bloc": "unplaced"}), "headlines": headlines.get(s, 0),
                   "figures": figs.get(s, {})} for s in slugs}
    return {"source": f"validation/reference/turkishlab.json lexicon_version {lab['lexicon_version']}",
            "caveats": CAVEATS + lab["limits"], "outlets": outlets}


def datasheet(stats: Counter, events: list[dict], outlets: set[str]) -> str:
    members = [m for e in events for m in e["members"]]
    blocs = Counter(m[2] for m in members)
    wire = sum(m[5] for m in members)
    with_url = sum(1 for m in members if m[4])
    return f"""# Çapraz Manşet event benchmark (wording)

## What it is
{len(events)} news events, each a set of Turkish headlines from one story, grouped by the Çapraz Manşet pipeline.
One line per event in `events.jsonl`: `{{"id", "topics", "members"}}`. Each member is
`[article id, outlet slug, outlet bloc, publication time, URL or null, wire copy 0/1]`.

## Counts
- Events: {len(events)} (after removing {stats['notice_events']} court-notice events and events left with fewer than 2 headlines)
- Member headlines: {len(members)} across {len(outlets)} outlets
- Members by bloc: left {blocs['left']}, mid {blocs['mid']}, right {blocs['right']}, unplaced {blocs['unplaced']}
- Wire copies (same normalised headline as an earlier member of the same event): {wire}
- Members with a URL: {with_url}
- Kurmanji headlines dropped: {stats['kurmanji_dropped']}

## How events were formed
Events come from the pipeline clustering of headlines (`cluster.py`) over the Sept-Nov 2026 window.
Court-notice events (at least half of their headlines are notices, `lens.notice_events`) are left out.
Bloc follows the site's cut-offs on the outlet's lean score: left below 45, right above 55, mid otherwise.

## Known problems
- Publication times are often batch slots (an outlet's fixed publishing minutes), not the time it wrote the story.
  Do not use member order or times to say who published first.
- Wire copies are flagged, not removed. Count them out for a benchmark of independent wording.
- Outlets without a lean score are `unplaced`; they are not in any bloc comparison.
- Groupings are automatic and can merge distinct stories or split one. Check an event before citing it.

## Licence
The event grouping (ids, topics, member ids, outlet slugs, blocs, times, flags) is CC BY 4.0.
Headline text is not included and belongs to its publishers; URLs point to them.

## How to cite
Çapraz Manşet, event benchmark (wording), {date.today().year} export. Licence CC BY 4.0.
"""


def write(out: Path, data: Path, lab_path: Path) -> dict:
    core = _load(data / "core.bin")
    arts = load_articles(data, core)
    urls = urls_by_id(data, core["meta"]["packs"]["months"])
    events, stats = benchmark_events(core, arts, urls)
    lab = json.loads(lab_path.read_text(encoding="utf-8"))
    feed = outlet_feed(core, arts, lab)
    (out / "benchmark").mkdir(parents=True, exist_ok=True)
    (out / "feed").mkdir(parents=True, exist_ok=True)
    with (out / "benchmark" / "events.jsonl").open("w", encoding="utf-8") as f:
        for e in events:
            f.write(json.dumps(e, ensure_ascii=False, separators=(",", ":")) + "\n")
    outlets = {m[1] for e in events for m in e["members"]}
    (out / "benchmark" / "README.md").write_text(datasheet(stats, events, outlets), encoding="utf-8")
    (out / "feed" / "outlets.json").write_text(json.dumps(feed, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return {"events": len(events), "members": sum(len(e["members"]) for e in events), **stats}


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="python -m validation.exports")
    ap.add_argument("--out", type=Path, required=True, help="folder for benchmark/ and feed/ (outside the repo)")
    ap.add_argument("--allow-repo", action="store_true", help="permit an --out inside the repository")
    ap.add_argument("--data", type=Path, default=REPO / "public" / "data")
    ap.add_argument("--lab", type=Path, default=LAB)
    a = ap.parse_args(argv)
    try:
        out = check_out(a.out, a.allow_repo)
    except ValueError as err:
        ap.error(str(err))
    print(json.dumps(write(out, a.data, a.lab), ensure_ascii=False))


if __name__ == "__main__":
    main()
