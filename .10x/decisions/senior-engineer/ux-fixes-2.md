# UX fixes, second round (2026-12-23)

Six items from `.10x/specs/2026-12-22-ux-remaining-fixes.md`, each built in its own worktree and reviewed before merging.

| Item | Approach | Why not the alternative |
|---|---|---|
| R8 not found | `secFor()` returns null; `route()` shows `missingSec()` in the normal shell | A hash without a slash still opens home: it cannot be told from an in-page anchor |
| N6 outbound mark | One CSS `::after` rule on `http` and `#/git?a=` links, with spoken alternative text | Markup per link would enter `textContent`, which the headline comparison reads |
| R9 sizes | Measured at build time (`window.CM_SIZES`), "yaklaşık N MB" | A typed number would go stale as the data grows |
| Hard 2 stepping | Buttons per side; keys and swipe are extras. Each step sets the select and uses its draw path | Keys on the whole page would take over scrolling |
| Hard 3 search | One dialog opened by the existing controls and ⌘K / Ctrl+K; `#/ara` and the dialog share `searchHits()` | Searching 800,000 headlines per key is too slow; they stay on `#/ara` |
| Hard 4 components | Shared rules and shape tokens; dead rules deleted; no class renamed | A new component layer would add code, not remove it |

## To know when changing this
- A new corner size must use a token, or `tests_repo/test_shapes.py` fails. Showpieces are listed there.
- `html.menu-lock` hides overflow on `html` only: on `body` too, the sticky header jumped out of view.
- `vsBlock()` draws step buttons only when its fourth argument is set; the Anlatı page has none.

## Taste questions for the owner (nothing changed)
1. Home tiles keep serif titles while other cards are sans.
2. Should event card titles be serif?
3. Yöntem's `.tier-b` labels are square, and "codable" uses the same blue as the political right.
4. Should ticket and AI-badge shapes join the shared label shape?
5. Large callouts, dialogs, the compare summary and figures keep their own padding.
6. The feed's split card has a 14px corner inside a 14px card.
7. "Benim" (36px) and the header icons (34px) are smaller than other buttons on desktop.
