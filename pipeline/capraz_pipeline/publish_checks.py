"""Publish checks for the daily build: python -m capraz_pipeline.publish_checks OUT [PREV_OUT].

OUT is the new build's data bundle, PREV_OUT the last published one (absent on the first run).
Prints one line per failed check and exits 1 if any failed. The smoke render runs separately
(site/tests/smoke.cjs); everything else that gates a publish is here.
"""
from __future__ import annotations

import json
import statistics
import sys
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

from .aix import _load
from .privacy import _ELEVEN, is_national_id

VOLUME_BAND = 0.40          # newest complete day at most 40 % below the lower, or above the higher, of the medians below
VOLUME_DAYS = (14, 28)      # days before it; two windows, so a half-collected week (15-21 Dec 2026) does not fail the normal days after it
ID_CHURN_MAX = 0.02         # share of the last build's event ids that may disappear
# First run only, against the frozen 8.2 seed: the corpus grew from 8.2's to the full backfill,
# so word rarity shifts and borderline 5-outlet events dissolve. Measured 2026-12-14: 555 of
# 9,230 (6.0 %), none with a BiasGuard review. Daily runs keep the 2 % limit.
ID_CHURN_MAX_SEED = 0.10
STALE_DAYS = 1              # newest collected day may be at most yesterday
PACK_MAX = 24 * 2**20       # Claude artifacts take 32 MiB a file; packs grow by 4/3 as base64
TOTAL_MAX = 250 * 2**20
STAGE_MAX = {"start.bin": 1_500_000, "w-*.bin": 2_000_000}  # what a reader waits for: the first screen, an event page (ADR 0005)


def volume(per_day: dict[str, int]) -> list[str]:
    days = sorted(per_day)[:-1]            # the last day is still being collected
    if len(days) < 8:
        return []
    last, before = days[-1], [per_day[d] for d in days[:-1]]
    meds = [statistics.median(before[-n:]) for n in VOLUME_DAYS]
    if not (1 - VOLUME_BAND) * min(meds) <= per_day[last] <= (1 + VOLUME_BAND) * max(meds):
        return [f"volume: {last} has {per_day[last]} headlines, " + ", ".join(f"{n}-day median {m:g}" for n, m in zip(VOLUME_DAYS, meds, strict=True))]
    return []


def freshness(per_day: dict[str, int], today: date) -> list[str]:
    newest = max(per_day) if per_day else "none"
    if newest < (today - timedelta(days=STALE_DAYS)).isoformat():
        return [f"freshness: newest collected day is {newest}, today is {today}"]
    return []


def outlets(core: dict) -> list[str]:
    newest = max(core["meta"]["perDay"])
    cutoff = (date.fromisoformat(newest) - timedelta(days=1)).isoformat()
    last = {f["s"]: f["l"] for f in core["FD"]}
    gone = [s for s in core["meta"]["v2"]["activeSet"] if (last.get(s) or "") < cutoff]
    return [f"outlets: no stories since {cutoff} from {', '.join(sorted(gone))}"] if gone else []


def id_churn(prev_members: dict, new_members: dict, limit: float = ID_CHURN_MAX) -> list[str]:
    if not prev_members:
        return []
    lost = set(prev_members) - set(new_members)
    if len(lost) > limit * len(prev_members):
        return [f"event ids: {len(lost)} of {len(prev_members)} previous ids disappeared"]
    return []


def validation(core: dict) -> list[str]:
    """Yöntem prints these figures; without them it shows dashes."""
    v = core["meta"].get("validation") or {}
    c = v.get("classify") or {}
    need = {"section accuracy": (c.get("section") or {}).get("accuracy"), "political accuracy": (c.get("political") or {}).get("accuracy"),
            "event pair F1": (v.get("cluster") or {}).get("pair_f1"), "event topic F1": (v.get("eventTopics") or {}).get("microF1")}
    missing = [k for k, x in need.items() if x is None]
    return [f"validation: no figure for {', '.join(missing)} (built with --no-validate?)"] if missing else []


def sizes(site: Path) -> list[str]:
    files = [p for p in site.rglob("*") if p.is_file()]
    out = [f"size: {p.relative_to(site)} is {p.stat().st_size} bytes" for p in files if p.stat().st_size > PACK_MAX]
    out += [f"size: {p.name} is {p.stat().st_size} bytes, at most {n} (ADR 0005)" for pat, n in STAGE_MAX.items()
            for p in sorted((site / "data").glob(pat)) if p.stat().st_size > n]
    total = sum(p.stat().st_size for p in files)
    return out + ([f"size: site is {total} bytes"] if total > TOTAL_MAX else [])


def _texts(folder: Path):
    """Headlines, spots and event texts: a build's month packs (a-, l-) or the site's files (stage.cjs).
    URLs are left out: their long numbers pass the checksum by chance."""
    for p in sorted(folder.glob("*.bin")):
        kind = p.stem.split("-")[0]
        if kind in ("a", "l", "wl", "rl"):
            yield from _load(p)["t" if kind == "a" else "l"]
        elif kind in ("start", "index", "w", "r"):
            o = _load(p)
            o = o.get("ST", o)
            yield from o["P"]["t"]
            if "R" in o:
                for k, column in zip(o["R"]["k"], o["R"]["c"], strict=True):
                    if k in ("t", "sum"):
                        yield from column


def privacy(out: Path, site: Path) -> list[str]:
    """In the build's packs and again in every file the reader's browser gets."""
    found = {where: sum(is_national_id(m) for text in _texts(folder) for m in _ELEVEN.findall(text or ""))
             for where, folder in (("titles or ledes", out), ("the site's files", site / "data"))}
    return [f"privacy: {n} national ID numbers in {where}" for where, n in found.items() if n]


def run(out: Path, prev: Path | None, site: Path, today: date, skip_volume: bool = False) -> list[str]:
    core = _load(out / "core.bin")
    per_day = core["meta"]["perDay"]
    prev_members, limit = {}, ID_CHURN_MAX
    if prev and (prev / "events-members.json").exists():
        prev_members = json.loads((prev / "events-members.json").read_text())
    elif prev and (prev / "core.bin").exists():   # seeded from the frozen site: ids are in core.bin
        prev_members, limit = {e["i"]: e["a"] for e in _load(prev / "core.bin")["E"]}, ID_CHURN_MAX_SEED
    new_members = json.loads((out / "events-members.json").read_text())
    return (freshness(per_day, today) + ([] if skip_volume else volume(per_day)) + outlets(core) + validation(core)
            + id_churn(prev_members, new_members, limit) + sizes(site) + privacy(out, site))


def main(argv=None) -> int:
    import argparse
    p = argparse.ArgumentParser(prog="capraz_pipeline.publish_checks")
    p.add_argument("out", type=Path)
    p.add_argument("--prev", type=Path)
    p.add_argument("--site", type=Path, required=True)
    p.add_argument("--today", type=date.fromisoformat, default=datetime.now(UTC).date())
    p.add_argument("--skip-volume", action="store_true", help="one manual run only: after a partial backfill skews the median")
    a = p.parse_args(argv)
    if a.skip_volume:
        print("volume check skipped for this run (--skip-volume)")
    failed = run(a.out, a.prev, a.site, a.today, a.skip_volume)
    print("\n".join(failed) or "publish checks: all passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
