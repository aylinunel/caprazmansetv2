# Staff Engineer — tech-debt-2026-12 (2026-12-17)
Verdict: approve with changes. See `.10x/specs/2026-12-17-tech-debt-plan.md`, ADR 0004.
- Ruff with explicit `select = ["F", "E9"]` (defaults: 136 mostly-noise hits; B023 hits are false positives). Exclude `validation/mesa_bias_expanded` (11 F hits in lab code).
- Cross-file call guard = ESLint `no-undef` on the built page; allowed globals: CM3, d3, gsap, ScrollTrigger, Lenis, G6, NodeFilter, module. Does not catch `window[x]` / string calls.
- Keep `mesa_bias_expanded/requirements.txt`; `validation/requirements.txt` includes it with `-r`.
