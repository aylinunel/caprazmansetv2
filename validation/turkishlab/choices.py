"""python -m validation.turkishlab.choices --data DIR [--backfill-ref origin/backfill-data] [--only 17_death_verb ...]

Seven word choices in Turkish headlines, compared between left- and right-placed outlets that carried the same story:
13 whose municipality is named, 15 bad and good economic news, 9 the excuse in a femicide headline, 11 the part women
play in a headline, 5 how a headline is edited after publication, 17 the verb for a death, 18 "kadın" before a job
(naming.py). Writes aggregates only to
validation/reference/headline-choices.json: no headline text and no person's name.
"""
import argparse
import csv
import json
import re
import sys
from collections import Counter
from pathlib import Path

from . import edits, naming
from .__main__ import REPO, measure, rates, tr_lower  # sets sys.path for biasguard and capraz_pipeline
from .corpus import articles, event_ids

OUT = REPO / "validation" / "reference" / "headline-choices.json"
DATA = Path(__file__).parent / "data"
VERSION = "1"

# 13. An investigation headline about a listed municipality. Who won it comes from data/municipalities.json and who
# governed it on the headline's day from data/municipality_changes.tsv.
_M = json.loads((DATA / "municipalities.json").read_text(encoding="utf-8"))
TOWNS = {name: won for won in ("opposition", "ak") for name in _M[won]}
SHARED = {name for names in _M["left_out"].values() for name in names}
with (DATA / "municipality_changes.tsv").open(encoding="utf-8", newline="") as _f:
    CHANGES = sorted(csv.DictReader(_f, delimiter="\t"), key=lambda r: r["date"])
# A belde (small town) is left out: its bare name often belongs to a better known district as well.
MOVES = {}
for _r in CHANGES:
    if _r["type"] != "belde" and _r["municipality"] not in SHARED:
        MOVES.setdefault(_r["municipality"], []).append((_r["date"], _r["side_after"]))
PROBE = re.compile(r"soruşturma|operasyon|gözaltı|tutukla|rüşvet|yolsuzluk|kayyum|görevden (?:al|uzak)|iddianame|zimmet|irtikap")
TOWN = re.compile(r"([a-zçğıöşüâîû]+)(?:'[a-zçğıöşü]+)? (?:(?:büyükşehir|ilçe|il) )?(?:eski )?beledi?ye")
CAPITALS = {"istanbul": re.compile(r"\bibb\b"), "ankara": re.compile(r"\babb\b")}
# Many mayors elected for CHP moved to Yeni Parti in 2026, so either name counts as naming the opposition party.
# The label must sit on the municipality or its mayor ("CHP'li Bolu Belediyesi"), not on someone who reacts.
PARTY = {k: re.compile(rf"\b(?:{p})'?li (?:(?!\S+'[dt][ae]n )\S+ ){{0,3}}?(?:beledi|başkan)|beledi\S* (?:{p})'?li")
         for k, p in (("opposition", "chp|yeni parti"), ("ak", "ak parti|akp"))}

# 15. Prices, without pay: "zam" is also the word for a wage rise. World markets, price-list service
# headlines and price cuts are left out.
GOODS = re.compile(r"akaryakıt|benzin|motorin|mazot|\blpg\b|elektri[kğ]|doğal ?gaz|otoyol|köprü geçiş|ekmek|ulaşım|\bsuya\b|sigara|alkol"
                   r"|toplu taşıma|metrobüs|taksi|\bkira|fiyat|tarife|\bharç|\bharc|\bmtv\b|\bvergi|muayene ücret|\bgıda")
MARKET = re.compile(r"petrol|brent|varil|bitcoin|kripto|\baltın|gümüş|\bbıst|borsa|hisse|enflasyon|gümrük|\babd\b|\bçin\b|trump|avrupa|\bab\b|rusya")
PAY = re.compile(r"maaş|memur|emekli|asgari|işçi|\bücretli|\bzam oranı|toplu sözleşme|promosyon")
SERVICE = re.compile(r"indirim|ucuz|müjde|destek|desteğ|muafiyet|en düşük|düştü|gerile|haksız|var mı|ne kadar|kaç (?:tl|lira|para)|güncel \S* ?(?:\S+ )?fiyat|fiyat listesi|\bliste|ne zaman|\?")
ZAM = re.compile(r"\bzam(?:lar|m|lı|landı|\b)|\bzamlan")
RISE = re.compile(r"\b(?:arttı|artış|artırıl|yükseldi|yükseliş|pahalan)")
SOFT = re.compile(r"(?:fiyat|tarife|ücret|harç|harc|vergi|kira)\S* (?:\S+ )?(?:güncelle|düzenleme|ayarlama)|yeni (?:tarife|fiyat)")
OPENING = re.compile(r"toplu açılış|hizmete (?:açıl|gir|alın|sunul)|temel(?:i|leri) at(?:ıl|tı)|temel atma"
                     r"|(?:köprü|tünel|hastane|otoyol|metro|havaliman|baraj)\S* aç[ıt]l")

# 9. A woman killed by a man she knew. "eşini öldüren kadın" is the other way round.
KILL = re.compile(r"öldür|katlet|katled|cinayet|bıçakladı|boğdu|kurşun")
WOMAN = re.compile(r"\bkadın cinayeti\b|\bkadını\b|\beşini\b|\bkarısını\b|\bnişanlısını\b|\bsevgilisini\b|kız arkadaşını"
                   r"|\b(?:eşi|kocası|sevgilisi|nişanlısı|erkek arkadaşı|eski eşi|eski sevgilisi) tarafından")
NOT_HER = re.compile(r"\bkocasını|erkek arkadaşını|(?:eşini|sevgilisini|nişanlısını|kocasını) \S*\s?(?:öldüren|katleden|bıçaklayan) (?:\S+ )?kadın"
                     r"|kadın sevgilisini|israil|gazze|hamas|dizi|film|bölüm|\d+ kadın")
EXCUSE = re.compile(r"cinnet|kıskan|aile faciası|tartış|namus|tahrik|sinir krizi|aldat|\bborç|psikoloj|alkol")
LEAVING = re.compile(r"boşan|\bayrıl(?!ı[kğ])|barışma|reddet")  # her decision to leave, named as the background
SAID = re.compile(r"savunma|ifade|iddia|itiraf|\bdedi\b|diyerek|bahane|\bsözde\b")
HURT = re.compile(r"hayatını kaybett|yaşamını yitir|\böldü\b|ölü bulun|cesedi|cansız beden|yaralan|darp|tecavüz|taciz|şiddet|istismar")
A_WOMAN = re.compile(r"\b(?:genç |yaşlı |hamile )?kadın(?:ın|ı|a)?\b")

# 11. The part a woman plays. Office holders come from a public list (Wikidata), never from guessing by first name.
RELATION = re.compile(r"\b(?:annesi|karısı|kız kardeşi|ablası|gelini|kızı|kız arkadaşı|anneannesi|babaannesi|kaynanası|kayınvalidesi)\b")
GIRL = re.compile(r"\b(?:genç|küçük|bir|\d+ yaşındaki|liseli) kızı\b")
OFFICE = json.loads((DATA / "office_holders.json").read_text(encoding="utf-8"))["rows"]
WOMEN, MEN = ({tr_lower(r["name"]) for r in OFFICE if r["sex"] == s} for s in ("f", "m"))
LETTERS = re.compile(r"[a-zçğıöşüâîû]+")
# "X: …", "X'ten tepki", "X açıkladı". Not "X açıklaması" or "X iddiası! Y'den yanıt", where others speak about X.
SPOKE = re.compile(r"(?:'[dt][ae]n)?\s?:|'[dt][ae]n (?:\S+ ){0,6}?(?:açıklama|tepki|yanıt|cevap|çağrı|uyarı|mesaj|eleştiri|değerlendirme|sert|vurgu|iddia)"
                   r"| (?:\S+ ){0,5}?(?:açıkladı|dedi\b|konuştu|uyardı|eleştirdi|anlattı|duyurdu|yanıtladı|tepki gösterdi|çağrı yaptı|seslendi)")


def office_holders(t: str) -> list[tuple[str, bool]]:
    """(name, speaks) of every listed office holder whose full name is in this headline."""
    spans, out = [m.span() for m in LETTERS.finditer(t)], []
    for i, (start, _) in enumerate(spans):
        for _, end in spans[i + 1:i + 4]:
            if (name := t[start:end]) in WOMEN or name in MEN:
                out.append((name, bool(SPOKE.match(t, end))))
    return out


def town(t: str) -> str | None:
    """The one listed municipality this headline names, or None when it names none or several."""
    found = {re.sub(r"'.*", "", m.group(1)) for m in TOWN.finditer(t)} & (TOWNS.keys() | MOVES.keys()) | {k for k, r in CAPITALS.items() if r.search(t)}
    return found.pop() if len(found) == 1 else None


def side(name: str, day: str | None) -> str | None:
    """Who governed this municipality on that day (ISO date or time), or None when neither side did or it is not known.

    None on the day of a change itself, and for an undated headline about a municipality that changed side."""
    now, moves = TOWNS.get(name), MOVES.get(name, ())
    if not day:
        return now if all(after == now for _, after in moves) else None
    for date, after in moves:
        if day[:len(date)] < date:
            break
        after = None if after == "none" else after
        now = after if day[:len(date)] > date or after == now else None
    return now


def tags(t: str, day: str | None = None) -> set[str]:
    """Features of one tr_lower()ed Turkish headline (’ already ') published on that day."""
    out = set()
    if PROBE.search(t) and (name := town(t)) and (gov := side(name, day)):
        out.add(f"party:{gov}")
        if PARTY[gov].search(t):
            out.add("party:named")
    if PROBE.search(t):  # with or without a town's name: "CHP'li belediyeye operasyon"
        out |= {f"label:{k}" for k, r in PARTY.items() if r.search(t)}
    if GOODS.search(t) and not PAY.search(t) and not MARKET.search(t) and not SERVICE.search(t):
        word = next((k for k, r in (("zam", ZAM), ("rise", RISE), ("soft", SOFT)) if r.search(t)), None)
        out |= {"price", f"price:{word}"} if word else set()  # "soft" only when neither harder word is there
    if OPENING.search(t):
        out.add("opening")
    if KILL.search(t) and WOMAN.search(t) and not NOT_HER.search(t):
        out |= {"women:victim", "femicide"} | ({"leaving"} if LEAVING.search(t) else set())
        if m := EXCUSE.search(t):
            quoted = any(q.start() < m.start() < q.end() for q in re.finditer(r"[\"“'‘]([^\"”'’]+)[\"”'’]", t))
            out |= {"excuse", "excuse:said" if quoted or SAID.search(t) else "excuse:stated"}
    elif A_WOMAN.search(t) and HURT.search(t):
        out.add("women:victim")
    if RELATION.search(t) and not GIRL.search(t):
        out.add("women:relation")
    for name, speaks in office_holders(t):
        sex = "women" if name in WOMEN else "men"
        out |= {f"{sex}:office"} | ({f"{sex}:speaks"} if speaks else set())
    if out & {"women:victim", "women:relation", "women:office"}:
        out.add("women")
    if verb := naming.death_verb(naming.fold(t)):
        out |= {"verb", f"verb:{verb}"}
    if any(w == "kadın" for _, w in naming.jobs(t)):
        out.add("title:woman")
    return out


def voices(arts: dict[str, dict]) -> dict:
    """Of the headlines naming a listed office holder, the share in which that person speaks, per sex and bloc; and again
    without the most named person of each sex, because one scandal can fill a whole column."""
    seen = {"women": [], "men": []}
    for a in arts.values():
        for name, speaks in office_holders(a["t"]):
            seen["women" if name in WOMEN else "men"].append((a["bloc"], name, {"speaks"} if speaks else set()))
    out = {}
    for sex, rows in seen.items():
        top, n = Counter(r[1] for r in rows).most_common(1)[0] if rows else (None, 0)
        rest = [r for r in rows if r[1] != top]
        out[sex] = {"named": len(rows), "people": len({r[1] for r in rows}), "top_person_share": round(n / len(rows), 3) if rows else None,
                    "all": rates(rows, "speaks"), "without_top_person": rates(rest, "speaks")}
    return out


def run(core: dict, packs: list[dict], versions: dict | None = None) -> dict:
    arts = articles(core, packs)
    row = {i: (a["bloc"], a["s"], tags(a["t"], a["d"])) for i, a in arts.items()}
    events = [[row[i] for i in ids] for ids in event_ids(core, arts)]
    rows = list(row.values())
    days = sorted(a["d"][:10] for a in arts.values() if a["d"])
    m = lambda f, cond=None: measure(rows, events, f, cond, outlets=True)  # noqa: E731
    probes = Counter(k for ev in events for k in PARTY if any(f"party:{k}" in r[2] for r in ev))
    unknown = sum(bool(PROBE.search(a["t"]) and "beledi" in a["t"] and not ((n := town(a["t"])) and side(n, a["d"]))) for a in arts.values())
    lean = {o: b for b, o, _ in rows}
    out = {
        "version": VERSION,
        "corpus": {"turkish_headlines": len(rows), "events": len(events), "from": days[0] if days else None,
                   "to": days[-1] if days else None, "outlets_by_bloc": dict(Counter(lean.values()))},
        "13_party": {"events": dict(probes), "headlines_without_a_known_side": unknown,
                     **{k: m("party:named", f"party:{k}") for k in PARTY}, **{f"label_{k}": m(f"label:{k}") for k in PARTY}},
        "15_economy": {"price": m("price"), "opening": m("opening"), **{k: m(f"price:{k}", "price") for k in ("zam", "rise", "soft")}},
        "9_excuse": {"excuse": m("excuse", "femicide"), "stated": m("excuse:stated", "femicide"),
                     "said": m("excuse:said", "femicide"), "leaving": m("leaving", "femicide")},
        "11_women": {**{k: m(f"women:{k}", "women") for k in ("victim", "relation", "office", "speaks")},
                     "speaks_when_named": voices(arts),
                     "office_list": {"women": len(WOMEN), "men": len(MEN)}},
    }
    # these two carry their own dates, because --only can refresh them alone
    span = {k: out["corpus"][k] for k in ("turkish_headlines", "from", "to")}
    out["17_death_verb"] = {"corpus": span, **naming.deaths(core, arts), "sides": {k: measure(rows, events, f"verb:{k}", "verb") for k in naming.DEATH}, "page": naming.death_page(core, arts)}
    out["18_titles"] = {"corpus": span, **naming.titles(core, arts)}
    if versions is not None:
        out["5_edits"] = edits.section(versions, lean)
    return out


def main(argv=None) -> None:
    from biasguard.news import _load
    ap = argparse.ArgumentParser(prog="validation.turkishlab.choices")
    ap.add_argument("--data", type=Path, required=True, help="folder with core.bin and a-*.bin")
    ap.add_argument("--backfill-ref", help="git ref holding the collected runs; without it measure 5 is left out")
    ap.add_argument("--only", nargs="+", metavar="KEY", help="replace only these sections of the committed file, e.g. 17_death_verb 18_titles")
    a = ap.parse_args(argv)
    packs = sorted(a.data.glob("a-*.bin"))
    if not packs:
        sys.exit(f"no a-*.bin in {a.data}")
    res = run(_load(a.data / "core.bin"), [_load(p) for p in packs], edits.versions(a.backfill_ref) if a.backfill_ref else None)
    if a.only:
        res = {**json.loads(OUT.read_text(encoding="utf-8")), **{k: res[k] for k in a.only}}
    OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(json.dumps(res["corpus"], ensure_ascii=False))


if __name__ == "__main__":
    main()
