"""Hand checks of the AI labels and the closed wording measures by two people who see no AI answer.

python -m validation.handpack build --out DIR     reviewer-A.xlsx, reviewer-B.xlsx and keep-private/key.json
python -m validation.handpack score --a A.xlsx --b B.xlsx --key key.json --out DIR

The files hold headline text (publisher copyright) and the key holds the AI's answers, so DIR must be outside the
repository. Give reviewers their workbook only. Instructions: INSTRUCTIONS.md; bars and method: AGREEMENT.md.
"""
import argparse
import collections
import csv
import json
import random
import re
import shutil
from pathlib import Path

from validation.turkishlab import handcheck as H  # first: it puts pipeline/ on sys.path
from biasguard.catalog import load_media_cards
from capraz_pipeline.aix import _load
from capraz_pipeline.privacy import mask_national_ids
from validation.answerkey.agreement import krippendorff_alpha, percent_agreement
from validation.answerkey.codebook import BLAME_LEVELS, OTHER, blame_level, load_codebook
from validation.answerkey.record import MIN_ALPHA, MIN_ITEMS, UNSURE
from validation.feedback.stats import wilson_lower

HERE = Path(__file__).parent
REPO = H.REPO
SEED = 20261231
CARDS = ("loaded-language", "word-choice", "emphasis-framing", "labeling")  # the four with enough published findings
FLAGGED, UNFLAGGED = 30, 15  # per card; the first two thirds of each are block 1
NARRATIVE = 100
MEASURES = ("2", "3", "5")  # the wording measures with a hand-check protocol (gate plan)
MEASURE_N = 200
P1, P2, P3 = "Part 1", "Part 2", "Part 3"
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")
_PHONE = re.compile(r"(?<!\d)(\+90[\s-]?|0[\s-]?)\(?[2-58]\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}(?!\d)")
_LINE = re.compile(r"\[(\S+) · ([^\]]+)\] (.*)")


def clean(text: str) -> str:
    """Mask national IDs, e-mail addresses, phone numbers and any other 11-digit run."""
    text = _PHONE.sub("[telefon]", _EMAIL.sub("[e-posta]", mask_national_ids(text)))
    return re.sub(r"(?<!\d)[1-9]\d{10}(?!\d)", "[numara]", text)


def _broken(text: str) -> bool:
    return "\ufffd" in text  # a headline damaged in collection cannot be judged


def card_items(results: dict, inputs: dict, rng: random.Random, cards: tuple = CARDS,
               flagged: int = FLAGGED, unflagged: int = UNFLAGGED) -> tuple[list, dict]:
    """(item, card id, headline lines) and the key. Unflagged events (no finding at all for that card) hide the flag."""
    events = [e for e in results["events"] if e["status"] == "review_complete" and not _broken(inputs[e["event"]]["text"])]
    picks = []
    for card in cards:
        yes = [e for e in events if any(f["id"] == card for f in e["supported"])]
        no = [e for e in events if not any(f["id"] == card for f in e["supported"] + e["uncertain"])]
        for pool, k, ai in ((yes, flagged, True), (no, unflagged, False)):
            for j, e in enumerate(rng.sample(sorted(pool, key=lambda e: e["event"]), k)):
                picks.append((card, e["event"], ai, 1 if j < k * 2 // 3 else 2))
    rng.shuffle(picks)
    picks.sort(key=lambda p: p[3])
    items, key = [], {}
    for n, (card, event, ai, block) in enumerate(picks, 1):
        item, names, lines = f"M{n:03d}", {}, []
        for line in inputs[event]["text"].split("\n"):
            m = _LINE.match(line)
            if not m:
                raise ValueError(f"{event}: not a '[outlet · time] headline' line")
            outlet, when, text = m.groups()
            names.setdefault(outlet, f"Outlet {len(names) + 1}")
            lines.append(f"{names[outlet]} · {when} · {clean(text)}")
        items.append((item, card, lines))
        key[item] = {"card": card, "event": event, "ai_flagged": ai, "block": block,
                     "outlets": {v: k for k, v in names.items()}}
    return items, key


def narrative_items(coded: dict, book: dict, rng: random.Random, n: int = NARRATIVE) -> tuple[list, dict]:
    """Headlines an AI coded, spread over the AI's blame levels; w is how many rows each one stands for."""
    strata = collections.defaultdict(list)
    for k, event in sorted(coded.items()):
        if event["status"] == "agent_coded":
            for r in event["rows"]:
                if r.get("hl") and not _broken(r["hl"]):
                    strata[blame_level(r.get("blame", ""))].append((k, r))
    third = n // 3
    quota = {level: min(len(v), third if level == "none" else third + 1) for level, v in strata.items()}
    quota["none"] = quota.get("none", 0) + n - sum(quota.values())
    picks = []
    for level in sorted(strata):
        picks += [(k, r, level, len(strata[level]) / quota[level]) for k, r in rng.sample(strata[level], quota[level])]
    rng.shuffle(picks)
    items, key = [], {}
    for i, (k, r, level, w) in enumerate(picks, 1):
        item, frame = f"N{i:03d}", (r.get("frame") or "").strip()
        items.append((item, clean(r["hl"])))
        mapped = frame if frame in book["categories"] else book["frames"].get(frame, OTHER) if frame else ""
        key[item] = {"event": k, "outlet": r["s"], "ai_blame": level, "ai_frame": mapped, "ai_frame_raw": frame,
                     "w": round(w, 3)}
    return items, key


def wording_items(rows: list[dict], n: int = MEASURE_N, measures: tuple = MEASURES) -> tuple[dict, dict]:
    rows = [r for r in rows if not _broken(r["text"])]
    items, key = {}, {}
    for m in measures:
        items[m] = []
        for i, r in enumerate(H.sample(rows, m, n, seed=7), 1):
            item = f"W{m}-{i:03d}"
            items[m].append((item, clean(r["text"])))
            key[item] = {"measure": m, "id": r["id"], "outlet": r["outlet"], "lab_tag": r["lab_tag"], "w": r["w"],
                         "headline": clean(r["text"])}
    return items, key


def write_workbook(path: Path, who: str, cards: list[dict], p1: list, p2: list, p3: dict, key: dict,
                   categories: list[str]) -> None:
    """One reviewer's file: instructions, card rules and blank answer cells. Each reviewer gets their own order."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.worksheet.datavalidation import DataValidation

    order = random.Random(f"order-{who}")
    bold, yellow, head = Font(bold=True), PatternFill("solid", fgColor="FFF2A8"), PatternFill("solid", fgColor="D9E1F2")
    wrap = Alignment(wrap_text=True, vertical="top")

    def put(ws, r, c, v):
        cell = ws.cell(r, c, v)
        if isinstance(v, str):
            cell.data_type = "s"  # a headline that starts with "=" is text, not a formula
        cell.alignment = wrap
        return cell

    def sheet(title, header, widths):
        ws = wb.create_sheet(title)
        for i, (text, width) in enumerate(zip(header, widths), 1):
            put(ws, 1, i, text).font = bold
            ws.column_dimensions["ABCDE"[i - 1]].width = width
        ws.freeze_panes = "A2"
        return ws

    def choice(ws, formula, title):
        dv = DataValidation(type="list", formula1=formula, allow_blank=True, showErrorMessage=True,
                            errorTitle=title, error="Pick from the list.")
        ws.add_data_validation(dv)
        return dv

    wb = Workbook()
    ws = wb.active
    ws.title = "Start here"
    ws.column_dimensions["A"].width = 110
    for i, line in enumerate((HERE / "INSTRUCTIONS.md").read_text(encoding="utf-8").split("\n"), 1):
        put(ws, i, 1, line)

    by_id = {c["id"]: c for c in cards}
    ws = sheet("Cards", ["Card", "Definition", "ALL of these must be true for 'yes'", "Answer 'no' for these"],
               [30, 40, 90, 60])
    for i, card in enumerate(dict.fromkeys(c for _, c, _ in sorted(p1, key=lambda x: CARDS.index(x[1]))), 2):
        d = by_id[card]
        rules = "\n\n".join(f"{n}. {x.replace(' State each compared headline' + chr(39) + 's main verb in mechanism.', '')}"
                            for n, x in enumerate(d["necessary_conditions"], 1))
        for j, v in enumerate((d["name"], d["definition"], rules, "\n\n".join("- " + x for x in d["non_examples"])), 1):
            put(ws, i, j, v)

    ws = sheet(f"{P1} Cards", ["Item", "YOUR ANSWER", "Note", "Card / headlines"], [9, 16, 24, 130])
    dv = choice(ws, '"yes,no,unsure"', P1)
    r = 2
    for block in (1, 2):
        chunk = [x for x in p1 if key[x[0]]["block"] == block]
        for item, card, lines in order.sample(chunk, len(chunk)):
            for j, v in enumerate((item, "", "", f"Block {block}. Is this card present?  {by_id[card]['name']}"), 1):
                cell = put(ws, r, j, v)
                cell.font, cell.fill = bold, head
            ws.cell(r, 2).fill = yellow
            dv.add(ws.cell(r, 2))
            for line in lines:
                r += 1
                put(ws, r, 4, line)
            r += 2

    ws = sheet(f"{P2} Blame and frame", ["Item", "Headline", "BLAME", "FRAME", "Note"], [9, 100, 14, 34, 24])
    lists = sheet("Lists", ["Frame categories"], [40])
    frames = categories + [UNSURE]
    for i, c in enumerate(frames, 2):
        put(lists, i, 1, c)
    blame = choice(ws, f'"{",".join(BLAME_LEVELS + (UNSURE,))}"', "Blame")
    frame = choice(ws, f"=Lists!$A$2:$A${len(frames) + 1}", "Frame")
    for r, (item, headline) in enumerate(order.sample(p2, len(p2)), 2):
        put(ws, r, 1, item)
        put(ws, r, 2, headline)
        for c, dv in ((3, blame), (4, frame)):
            ws.cell(r, c).fill = yellow
            dv.add(ws.cell(r, c))

    titles = {"2": f"{P3}A Death or claim", "3": f"{P3}B Quoted words", "5": f"{P3}C Who died, how"}
    for m, chunk in p3.items():
        ws = sheet(titles[m], ["Item", "Headline", "ANSWER (1 / 0)", "Note"], [10, 110, 18, 30])
        dv = choice(ws, '"1,0,unsure"', titles[m])
        for r, (item, headline) in enumerate(order.sample(chunk, len(chunk)), 2):
            put(ws, r, 1, item)
            put(ws, r, 2, headline)
            ws.cell(r, 3).fill = yellow
            dv.add(ws.cell(r, 3))
    wb.move_sheet("Lists", len(wb.sheetnames))
    wb.save(path)


def build(out: Path) -> dict:
    out = H._outside_repo(out)
    book = load_codebook()
    results = json.loads((REPO / "data" / "reference" / "biasguard-media.json").read_text(encoding="utf-8"))
    with open(REPO / "runs" / "bgm82" / "inputs.jsonl", encoding="utf-8") as f:
        inputs = {x["event"]: x for x in map(json.loads, f)}
    coded = json.loads((REPO / "data" / "reference" / "narratives-7.json").read_text(encoding="utf-8"))["N"]
    data = REPO / "public" / "data"
    rows = H.load(_load(data / "core.bin"), [_load(p) for p in sorted(data.glob("a-*.bin"))])

    rng = random.Random(SEED)  # parts 1 and 2 share it, in this order
    p1, k1 = card_items(results, inputs, rng)
    p2, k2 = narrative_items(coded, book, rng)
    p3, k3 = wording_items(rows)
    key = {"p1": k1, "p2": k2, "p3": k3}
    (out / "keep-private").mkdir(exist_ok=True)
    (out / "keep-private" / "key.json").write_text(json.dumps(key, ensure_ascii=False, indent=1), encoding="utf-8")
    cards = load_media_cards()
    for who in "AB":
        write_workbook(out / f"reviewer-{who}.xlsx", who, cards, p1, p2, p3, k1, book["categories"])
    for name in ("INSTRUCTIONS.md", "AGREEMENT.md"):
        shutil.copy(HERE / name, out / name)
    return {P1: len(p1), P2: len(p2), P3: sum(map(len, p3.values()))}


def _cell(v) -> str:
    text = "" if v is None else str(v).strip()
    return text[:-2] if text.endswith(".0") else text


def read_answers(path: Path, key: dict, categories: list[str]) -> dict[str, str]:
    """{item or item|field: answer}. Raises on a missing or repeated item and on a value the lists do not allow."""
    from openpyxl import load_workbook

    frames = {c.casefold(): c for c in categories + [UNSURE]}
    yesno, blame, bit = {"yes", "no", UNSURE}, set(BLAME_LEVELS) | {UNSURE}, {"0", "1", UNSURE}
    out, seen, bad = {}, collections.Counter(), []

    def take(name, raw, allowed, item):
        v = raw.casefold()
        if isinstance(allowed, dict):
            v = allowed.get(v, v)
            ok = v in allowed.values()
        else:
            ok = v in allowed
        if v and not ok:
            bad.append(f"{item}: {raw!r}")
        out[name] = v

    wb = load_workbook(path, read_only=True, data_only=True)
    try:
        for ws in wb.worksheets:
            for row in ws.iter_rows(min_row=2, values_only=True):
                row = [_cell(v) for v in row] + [""] * 4
                item = row[0]
                if ws.title.startswith(P1) and item:
                    take(item, row[1], yesno, item)
                elif ws.title.startswith(P2) and item:
                    take(f"{item}|blame", row[2], blame, item)
                    take(f"{item}|frame", row[3], frames, item)
                elif ws.title.startswith(P3) and item:
                    take(item, row[2], bit, item)
                else:
                    continue
                seen[item] += 1
    finally:
        wb.close()
    want = set(key["p1"]) | set(key["p2"]) | set(key["p3"])
    missing, extra = sorted(want - set(seen)), sorted(set(seen) - want)
    repeated = sorted(i for i, n in seen.items() if n > 1)
    if bad or missing or extra or repeated:
        raise ValueError(f"{Path(path).name}: not allowed {bad[:10]}; missing {missing[:10]}; "
                         f"not in this key {extra[:10]}; repeated {repeated[:10]}")
    return out


def _both(a: dict, b: dict, ids: list[str]) -> dict[str, tuple[str, str]]:
    """Items both reviewers answered; blank and unsure are left out."""
    pairs = {i: (a[i], b[i]) for i in ids}
    return {i: p for i, p in pairs.items() if not {"", UNSURE} & set(p)}


def _between(a: dict, b: dict, ids: list[str]) -> tuple[dict, dict]:
    ok = _both(a, b, ids)
    pairs = list(ok.values())
    return ok, {"items": len(ids), "both": len(ok), "agreement": percent_agreement(pairs),
                "alpha": krippendorff_alpha(pairs)}


def score(a: dict, b: dict, key: dict) -> tuple[dict, list, dict]:
    """(report, disagreements, {measure: (A rows, B rows, key rows)} in the columns handcheck.agree reads)."""
    report, disagreements, sheets = {}, [], {}

    def note(ok):
        disagreements.extend([i, x, y] for i, (x, y) in ok.items() if x != y)

    ok, report["cards"] = _between(a, b, list(key["p1"]))
    note(ok)
    for card in sorted({v["card"] for v in key["p1"].values()}):
        ok, res = _between(a, b, [i for i, v in key["p1"].items() if v["card"] == card])
        same = {i: x for i, (x, y) in ok.items() if x == y}
        ai = [x for i, x in same.items() if key["p1"][i]["ai_flagged"]]
        res |= {"ai_flagged_agreed": len(ai), "ai_precision": ai.count("yes") / len(ai) if ai else None,
                "ai_precision_lower": wilson_lower(ai.count("yes"), len(ai)),
                "unflagged_yes": sum(x == "yes" for i, x in same.items() if not key["p1"][i]["ai_flagged"])}
        report[card] = res
    for field in ("blame", "frame"):
        ok, res = _between(a, b, [f"{i}|{field}" for i in key["p2"]])
        note(ok)
        same = [(key["p2"][i.split("|")[0]], x) for i, (x, y) in ok.items() if x == y]
        pairs = [(k[f"ai_{field}"] or OTHER, x.capitalize() if field == "frame" else x) for k, x in same]
        total = sum(k["w"] for k, _ in same)
        hits = sum(k["w"] for (k, _), (ai, x) in zip(same, pairs) if ai.casefold() == x.casefold())
        res |= {"ai_compared": len(pairs), "ai_agreement_weighted": hits / total if total else None,
                "ai_alpha": krippendorff_alpha([(p.casefold(), q.casefold()) for p, q in pairs])}
        report[field] = res
    for m in sorted({v["measure"] for v in key["p3"].values()}):
        ids = [i for i, v in key["p3"].items() if v["measure"] == m]
        note(_both(a, b, ids))

        def rows(answers, ids=ids, m=m):
            return [{"measure": m, "id": v["id"], "outlet": v["outlet"], "headline": v["headline"],
                     "lab_tag": v["lab_tag"], "w": v["w"], "coder": answers.get(i, "")}
                    for i, v in ((i, key["p3"][i]) for i in ids)]

        sheets[m] = (rows(a), rows(b), rows({}))
        report[f"measure {m}"] = H.agree(*sheets[m]) | {"items": len(ids)}
    return report, disagreements, sheets


def _write_csv(path: Path, header: list[str], rows: list) -> None:
    with open(path, "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def main(argv=None) -> None:
    ap = argparse.ArgumentParser(prog="validation.handpack")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("build").add_argument("--out", type=Path, required=True)
    p = sub.add_parser("score")
    for name in ("a", "b", "key", "out"):
        p.add_argument(f"--{name}", type=Path, required=True)
    args = ap.parse_args(argv)
    if args.cmd == "build":
        print(build(args.out))
        return
    key = json.loads(args.key.read_text(encoding="utf-8"))
    categories = load_codebook()["categories"]
    a, b = (read_answers(path, key, categories) for path in (args.a, args.b))
    report, disagreements, sheets = score(a, b, key)
    out = H._outside_repo(args.out)
    for m, three in sheets.items():
        for name, rows in zip(("A", "B", "key"), three):
            _write_csv(out / f"m{m}-{name}.csv", list(rows[0]), [list(r.values()) for r in rows])
    _write_csv(out / "disagreements.csv", ["item", "reviewer_A", "reviewer_B"], disagreements)
    print(f"bars: alpha >= {MIN_ALPHA} on >= {MIN_ITEMS} items; kappa >= {H.KAPPA_MIN} on >= {H.MIN_CODED}")
    for name, res in report.items():
        print(name, json.dumps({k: round(v, 3) if isinstance(v, float) else v for k, v in res.items()}))
    print(f"{len(disagreements)} disagreements -> {out / 'disagreements.csv'}")


if __name__ == "__main__":
    main()
