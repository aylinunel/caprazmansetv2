# DevOps — simbench (2026-12-19)
Decision: no new workflow. Offline tests run in the existing `checks.yml` `lab` job. The JSON is committed after a
manual run, and a staleness guard (cosines of six fixture pairs through `cluster.vectors()`, plus the threshold; see plan §4 G4) fails `lab` when the JSON is out
of date. Details: `.10x/specs/2026-12-19-simbench-plan.md` §3. Rollback: delete the three simbench files.
