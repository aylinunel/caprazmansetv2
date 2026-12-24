"""Check one reviewer batch's output files: python3 runs/bgm82e/check_review.py <batch.json>
Prints one line per problem and a final count; exit 0 when every event's file is valid."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from biasguard.schemas import validate_reviewer_structure  # noqa: E402

batch = Path(sys.argv[1])
b = json.loads(batch.read_text(encoding="utf-8"))
role = b["role"]
out = batch.parents[3] / "reviews" / role
bad = 0
for e in b["events"]:
    p = out / f"{e['event']}.json"
    try:
        data = json.loads(p.read_text(encoding="utf-8"))
        validate_reviewer_structure(data, e["card_ids"], role)
        for a in data["assessments"]:
            for ev in a["evidence"]:
                src = e[ev["source"]]
                if ev["quote"] not in src:
                    raise ValueError(f"{a['card_id']}: quote not found verbatim in {ev['source']}: {ev['quote'][:60]!r}")
                if len(re.sub(r"\s", "", ev["quote"])) < 8:
                    raise ValueError(f"{a['card_id']}: quote shorter than 8 non-whitespace characters")
            for c in a["necessary_conditions"]:
                if any(i >= len(a["evidence"]) for i in c["evidence_indices"]):
                    raise ValueError(f"{a['card_id']}: evidence index out of range")
    except FileNotFoundError:
        bad += 1; print(f"{e['event']}: missing")
    except Exception as exc:  # report every problem, keep checking
        bad += 1; print(f"{e['event']}: {exc}")
print(f"{len(b['events']) - bad} of {len(b['events'])} valid")
sys.exit(1 if bad else 0)
