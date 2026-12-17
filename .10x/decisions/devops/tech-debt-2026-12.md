# DevOps — tech-debt-2026-12 (2026-12-17)
Verdict: approve with changes.
- Lint inside the existing `repo` / `site` jobs, not new jobs (billed minutes).
- `pipeline-state` stays an orphan force-push (≈7 MB/day would add ≈2.5 GB/year). Backup = `state` artifact, 14 days.
- `git push -qf` must stay after checks, smoke and uploads (guarded by tests_repo/test_ci.py).
- Pinning the scraper changes the pip cache key of two scheduled workflows: harmless.
- Not verifiable while Actions is blocked: artifact upload/retention, push/auth path, cache. Local: actionlint, tests_repo, scripts against a bare repo. Then one `workflow_dispatch` each.
