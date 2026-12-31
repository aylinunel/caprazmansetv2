"""Two more word choices for choices.py: the verb a death headline uses, and the word "kadın" (woman) before a job.

17 compares each outlet only with the others in the same events, so the mix of stories explains little of a gap.
18 groups headlines into stories, because one report repeated by thirty sites would otherwise fill the count.
Aggregates only: no headline text leaves this module.
"""
import csv
import re
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path

import numpy as np

# One verb per headline; a headline with two of them ("öldürülen X'in annesi hayatını kaybetti") is left out.
DEATH = {k: re.compile(p) for k, p in {
    "died": r"\böldü(?!r)\w*|\bölen\w*|\bölü\b(?! bulun)",
    "killed": r"\böldürül\w*",
    "lost": r"\bhayat(?:ını|larını) kaybe\w*",
    "life": r"\byaşam(?:ını|larını) yitir\w*",
    "passed": r"\bvefat\w*",
    "gave": r"\bcan ver\w*",
    "martyr": r"\bşehit (?:ol|düş|edil)\w*"}.items()}
MIN_EVENTS = 60  # events an outlet needs before its row is reported

JOBS = """girişimci çiftçi sürücü şoför vali polis öğretmen gazeteci asker hakim savcı başbakan cumhurbaşkanı bakan milletvekili vekil
pilot büyükelçi muhabir hakem avukat öğrenci kaymakam sporcu doktor hemşire futbolcu voleybolcu basketbolcu boksör judocu başkan aday
müdür memur işçi akademisyen subay ressam yönetmen antrenör lider esnaf çoban kaptan muhtar rektör mühendis güreşçi astronot yazar
sanatçı sunucu itfaiyeci zabıta hekim şef usta terzi balıkçı""".split()
SUFFIX = r"(?:l[ae]r)?(?:[ıiuüyn]|n[ıiuü]n|[yn]?[ıiuüae]|[dt][ae]n?|s[ıiuü]|l[ae]r[ıi]n?|y?l[ae]|n?[ae]|ım|ın|un|ün)*"
JOB = {j: re.compile(rf"\b{j}{SUFFIX}\b") for j in JOBS}
GENDERED = {j: re.compile(rf"\b(kadın|erkek) {j}{SUFFIX}\b") for j in JOBS}
# "gözaltına alınan kadın polise …": the woman and the police officer are two people.
TWO_PEOPLE = re.compile(r"(?:bir|yaşındaki|\w+[ae]n) kadın (?:polis|asker|doktor|savcı|hakim|zabıta)")
TOPICS = ("first", "crime", "support", "other")
TOPIC_FILE = Path(__file__).parent / "data" / "woman_job_topics.tsv"


def fold(t: str) -> str:
    return t.replace("â", "a").replace("î", "i").replace("û", "u")


def death_verb(t: str) -> str | None:
    """The one death verb of a tr_lower()ed headline, or None when it has none or several."""
    found = [k for k, r in DEATH.items() if r.search(t)]
    return found[0] if len(found) == 1 else None


def jobs(t: str) -> list[tuple[str, str | None]]:
    """(job, "kadın" | "erkek" | None) for every listed job this headline names."""
    t, out = fold(t), []
    for j in JOBS:
        if j in t and JOB[j].search(t):
            m = GENDERED[j].search(t)
            out.append((j, m[1] if m and not (m[1] == "kadın" and TWO_PEOPLE.search(t)) else None))
    return out


def deaths(core: dict, arts: dict[str, dict], reps: int = 2000) -> dict:
    """17. Per outlet the share of each verb, against the other outlets' share in the same events (events weigh the same)."""
    events = []
    for e in core["E"]:
        first = {}  # an outlet's first headline with one verb
        for a in sorted((a for a in e["a"] if a in arts), key=lambda a: arts[a]["d"] or "9"):
            if arts[a]["s"] not in first and (v := death_verb(fold(arts[a]["t"]))):
                first[arts[a]["s"]] = v
        if len(first) >= 3:
            events.append(first)
    split = [e for e in events if len(set(e.values())) > 1]
    keys, bloc = list(DEATH), {a["s"]: a["bloc"] for a in arts.values()}
    count, total = Counter(o for e in split for o in e), Counter(v for e in split for v in e.values())
    rnd, outlets = np.random.default_rng(7), {}
    for o in sorted(o for o, n in count.items() if n >= MIN_EVENTS):
        own, rest = [], []
        for e in split:
            if o in e:
                others = [v for p, v in e.items() if p != o]
                own.append([e[o] == k for k in keys])
                rest.append([others.count(k) / len(others) for k in keys])
        own, rest = np.array(own, float), np.array(rest)
        gaps = own - rest
        boot = np.array([gaps[rnd.integers(0, len(gaps), len(gaps))].mean(0) for _ in range(reps)])
        lo, hi = np.percentile(boot, [2.5, 97.5], axis=0)
        outlets[o] = {"n": count[o], "bloc": bloc[o], "verbs": {k: {
            "own": round(float(own[:, i].mean()), 4), "others": round(float(rest[:, i].mean()), 4),
            "gap_ci95": [round(float(lo[i]), 4), round(float(hi[i]), 4)]} for i, k in enumerate(keys)}}
    return {"events": len(events), "split_events": len(split), "headlines": sum(total.values()),
            "verbs": {k: total[k] for k in keys}, "outlets": outlets}


# The three verbs that say only "died", as finite past forms: "ölü bulundu", "vefat", "can verdi" and "şehit" are left out.
PLAIN = {k: re.compile(p) for k, p in {
    "died": r"\böldü(?:ler)?\b", "lost": r"\bhayat(?:ını|larını) kaybetti(?:ler)?\b",
    "life": r"\byaşam(?:ını|larını) yitirdi(?:ler)?\b"}.items()}
PASSED = {"died": PLAIN["died"], "passed": re.compile(r"\bvefat etti(?:ler)?\b")}
# "… neden öldü?" asks about a death instead of reporting it
ASKS = re.compile(r"\b(?:neden|nasıl|niye|niçin|kim|ne zaman|kaç kişi|kaç yaşında|nerede)\s+(?:\S+\s+){0,2}?(?:öldü|hayatını|yaşamını)"
                  r"|(?:öldü|kaybetti|yitirdi) m[iıuü]\b|(?:öldü|kaybetti|yitirdi)\?"
                  r"|\b(?:neden|nasıl|niye|kim|ne zaman|kaç yaşında|nerede)\b[^,.!|]{0,30}vefat|vefat etti (?:m[iıuü]\b|mi\b)|vefat etti\?")
OWN_EVENTS = 30  # split events an outlet needs for a row in death_page


def _firsts(core: dict, arts: dict[str, dict], verbs: dict) -> list[dict[str, str]]:
    """Per event {outlet: verb} from each outlet's first headline that reports a death with exactly one of these verbs."""
    events = []
    for e in core["E"]:
        first = {}
        for a in sorted((a for a in e["a"] if a in arts), key=lambda a: (arts[a]["d"] or "", a)):
            t = fold(arts[a]["t"])
            found = [k for k, r in verbs.items() if r.search(t)]
            if arts[a]["s"] not in first and len(found) == 1 and not ASKS.search(t):
                first[arts[a]["s"]] = found[0]
        if len(first) >= 2:
            events.append(first)
    return events


def _ci(values: list[float], reps: int) -> list[float]:
    """95 % bootstrap interval of the mean, events as the unit."""
    v, rnd = np.array(values), np.random.default_rng(7)
    boot = [v[rnd.integers(0, len(v), len(v))].mean() for _ in range(reps)]
    return [round(float(x), 4) for x in np.percentile(boot, [2.5, 97.5])]


def death_page(core: dict, arts: dict[str, dict], reps: int = 2000) -> dict:
    """What the page on death verbs shows: per outlet how much more often it writes "öldü" than the other outlets in the
    same events, the same between left and right, and who writes "vefat etti" where others write "öldü"."""
    bloc = {a["s"]: a["bloc"] for a in arts.values()}
    events = _firsts(core, arts, PLAIN)
    split = [e for e in events if len(set(e.values())) > 1]
    own = defaultdict(list)  # outlet -> (writes öldü, the others' öldü share) per split event
    for e in split:
        died = sum(v == "died" for v in e.values())
        for o, v in e.items():
            own[o].append((v == "died", (died - (v == "died")) / (len(e) - 1)))
    outlets = {}
    for o, rows in sorted(own.items()):
        if len(rows) >= OWN_EVENTS:
            gaps = [a - b for a, b in rows]
            outlets[o] = {"n": len(rows), "bloc": bloc[o], "own": round(sum(a for a, _ in rows) / len(rows), 4),
                          "others": round(sum(b for _, b in rows) / len(rows), 4),
                          "gap": round(sum(gaps) / len(gaps), 4), "ci95": _ci(gaps, reps)}
    share = lambda e, side, verb: [e[o] == verb for o in e if bloc[o] == side]  # noqa: E731
    diff = [sum(r) / len(r) - sum(q) / len(q) for e in events
            if (q := share(e, "left", "died")) and (r := share(e, "right", "died"))]
    total = Counter(v for e in events for v in e.values())
    mixed = [e for e in _firsts(core, arts, PASSED) if len(set(e.values())) == 2]
    sides = {s: {"k": sum(v == "passed" for e in mixed for o, v in e.items() if bloc[o] == s),
                 "n": sum(bloc[o] == s for e in mixed for o in e)} for s in ("left", "mid", "right", "unplaced")}
    return {"events": len(events), "split_events": len(split), "headlines": sum(total.values()),
            "verbs": {k: total[k] for k in PLAIN}, "outlets": outlets,
            "blocs": {s: {"k": sum(e[o] == "died" for e in events for o in e if bloc[o] == s),
                          "n": sum(bloc[o] == s for e in events for o in e)} for s in ("left", "mid", "right")},
            "left_right": {"events": len(diff), "right_minus_left": round(sum(diff) / len(diff), 4) if diff else None,
                           "ci95": _ci(diff, reps) if diff else None},
            "passed": {"events": len(mixed), "sides": sides}}


def stories(rows: list[dict]) -> list[list[dict]]:
    """Headlines about one report: same event, or at least three shared word stems covering 55 % of the shorter one, within
    six days of the story's last headline."""
    stems = lambda t: {w[:5] for w in re.findall("[a-zçğıöşü]{3,}", fold(t))}  # noqa: E731
    groups = []
    for r in sorted(rows, key=lambda r: (r["day"], r["id"])):
        k, d = stems(r["t"]), date.fromisoformat(r["day"])
        for g in reversed(groups):
            if (d - g["day"]).days <= 6 and ((r["event"] and r["event"] in g["events"]) or any(
                    len(k & q) >= 3 and len(k & q) / min(len(k), len(q)) >= .55 for q in g["stems"])):
                g["rows"].append(r), g["stems"].append(k), g["events"].add(r["event"])
                g["day"] = d
                break
        else:
            groups.append({"rows": [r], "stems": [k], "day": d, "events": {r["event"]}})
    return [g["rows"] for g in groups]


def job_rows(core: dict, arts: dict[str, dict]) -> list[dict]:
    """One row per job a dated headline outside sport names; sport has women's and men's teams as fixed names."""
    event = {a: e["i"] for e in core["E"] for a in e["a"]}
    return [{"id": i, "t": a["t"], "day": a["d"][:10], "event": event.get(i), "job": j, "word": w}
            for i, a in arts.items() if a["d"] and a.get("c") != "spor" for j, w in jobs(a["t"])]


def topics() -> dict[str, str]:
    """Headline id -> what its story is about, read one by one by an AI (data/README.md); "none" marks a false match."""
    with TOPIC_FILE.open(encoding="utf-8", newline="") as f:
        return {r["id"]: r["topic"] for r in csv.DictReader(f, delimiter="\t")}


def titles(core: dict, arts: dict[str, dict], read: dict[str, str] | None = None) -> dict:
    """18. Stories that write "kadın" or "erkek" before a job, per job, and what the "kadın" stories are about."""
    read, rows = topics() if read is None else read, job_rows(core, arts)
    by = defaultdict(lambda: defaultdict(list))
    for r in rows:
        if r["word"] and read.get(r["id"]) != "none":
            by[r["job"]][r["word"]].append(r)
    named, out = Counter(r["job"] for r in rows), {}
    for j, words in by.items():
        women = stories(words["kadın"])
        about = Counter()
        for g in women:
            seen = Counter(read[r["id"]] for r in g if r["id"] in read)
            about[seen.most_common(1)[0][0] if seen else "unread"] += 1
        out[j] = {"named": named[j], "woman": len(words["kadın"]), "man": len(words["erkek"]), "woman_stories": len(women),
                  "man_stories": len(stories(words["erkek"])), "topics": {k: about[k] for k in (*TOPICS, "unread")}}
    return {"named": len(rows), "jobs_listed": len(JOBS),
            **{k: sum(v[k] for v in out.values()) for k in ("woman", "man", "woman_stories", "man_stories")},
            "topics": {k: sum(v["topics"][k] for v in out.values()) for k in (*TOPICS, "unread")},
            "jobs": dict(sorted(out.items(), key=lambda x: (-x[1]["woman_stories"], x[0])))}
