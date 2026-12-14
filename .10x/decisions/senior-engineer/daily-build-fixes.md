# Daily build fixes (PR #7) — merge decision, 2026-12-14

Decision: MERGE, once the local smoke render of the full daily build passes.

- Size: +4,509 lines, of which 4,482 are data (24 narrative entries, ~187 lines each at indent=1); code is 4 lines + 22 test lines.
- Data check: the 100 existing entries and NW are unchanged; 24 entries added verbatim from the 8.2 core; 0 checksum-valid national IDs.
- Code check: vendor/ copy is idempotent (dirs_exist_ok), skipped when building in place; test asserts every vendor script index.html loads is present.
- Rejected alternatives: inline vendor JS into index.html (bigger page, diverges from public/ layout); regenerate the 24 narratives (costs agent runs, loses the coded text the 8.2 site shipped); fold the 8.2 core in at build time (keeps a hidden dependency on a frozen file).
- Follow-up (not in this PR): 8 narratives whose events dissolved are gone; acceptable, their events no longer exist.
