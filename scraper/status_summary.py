"""Markdown table of the publishers a backfill run did not finish, for the Actions job summary.

python status_summary.py part/backfill_status.json >> "$GITHUB_STEP_SUMMARY"
"""
import json
import sys
from pathlib import Path

UNFINISHED = ("partial", "timeout", "error")  # the statuses that make backfill.py exit 3


def summary(status: dict) -> str:
    sources = status["sources"]
    bad = sorted((s for s in sources if s["status"] in UNFINISHED), key=lambda s: (UNFINISHED.index(s["status"]), s["name"]))
    refused = sorted(s["name"] for s in sources if s["status"] == "refused")  # blocks: a rerun cannot finish them
    note = f"\n{len(refused)} refused robots.txt (HTTP 403), so they were not collected: {', '.join(refused)}.\n" if refused else ""
    if not bad:
        return f"All {len(sources) - len(refused)} publishers finished.\n" + note
    rows = [f"| {s['name']} | {s['status']} | {s['found']} | {len(s.get('errors', []))} |" for s in bad]
    # Counts only: error texts hold URLs and exception messages, which stay in the status file.
    return "\n".join([f"**{len(bad)} of {len(sources)} publishers did not finish** (exit code 3).", "",
                      "| Publisher | Status | Stories found | Errors |", "|---|---|---:|---:|", *rows, ""]) + note


if __name__ == "__main__":
    sys.stdout.write(summary(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))))
