# Remaining UI/UX fixes for Final CM

Written 2026-12-22, after PRs [#36](https://github.com/aylinunel/caprazmansetv2/pull/36) and
[#40](https://github.com/aylinunel/caprazmansetv2/pull/40) were merged and published.

Two reviews made 41 recommendations. **Update 2026-12-23:** R8, N6, the size labels of R9, and Hard 2, 3 and 4 are built on
`claude/upbeat-fermat-nea4bw` (decisions: [ux-fixes-2](../decisions/senior-engineer/ux-fixes-2.md)). The owner keeps the admin links
in the footer (N5). Left: C4, C5 and Hard 1, N3 with Quick 7, and the loose ends below.

- **Design critique** (Claude): items named Quick, Medium and Hard. It has no separate report file.
- **UX audit** (audit agent): items named C, R and N, in [the audit report](../reviews/2026-12-22-audit-as-ux-eng.md).
  Its line numbers are older than this file's.

Neither review was tested with real users.

## Suggested order

1. **Owner decisions:** the contact address (C4) and the Turkish concept names (Quick 7, N3) each unblock a small change.
2. **Staged loading (Hard 1), as its own project.** It helps readers most and carries the most risk. It also settles C5 and
   the rest of R9.

## Decisions for the owner

| # | Question | What it unblocks | Things to know |
|---|---|---|---|
| D1 | What public contact address or form link should readers use? | C4 | It appears on a public page. |
| D2 | Should the 8 English AI concept names be translated? | Quick 7, N3 | Framing Effect, Leveling and Sharpening, Optimism Bias, Illusory Correlation, Fundamental Attribution Error, Automation Bias, Source Confusion, Nostalgia Effect. |
| D3 | Should "Medyanın oyunları" findings be hidden when one of the two AI reviews rejects them? | A stricter publication rule | Davranışsal yanlılık cards already work this way. In the local December data this would remove 11 of 19. The rule is `drop_rejected` in `biasguard/news.py`; the text in `site/js/v7/yontem.js` must change with it. |
| D4 | Should "Belediye" and "Belediyesi" count as the same word? | About 1% of highlighted words | It changes the published method, so results before and after would not be comparable. |

## Small fixes

### R8. "Not found" page (also Medium 6)
**Done 2026-12-23.** `missingSec()` in `site/js/app.js`; smoke opens about 30 valid, old and shared addresses.

### N5. Admin links in the public footer
**Not wanted for now** (owner, 2026-12-23): both links stay.

### N6. Mark links that leave the site
**Done 2026-12-23.** One CSS rule beside `.hlnk` in `site/styles.css`; smoke checks the mark on every route.

### R9. Show the download size
**Sizes done 2026-12-23:** `pack_sizes()` in `site.py` writes them at build time; the loading screen and "Spotları göster" show
them. They are file sizes (on Final CM a third larger, as base64). The rest is Hard 1.

### N3 and Quick 7. Consistent AI wording
- **Problem:** cards say "AI hipotezi" while filters and the Örüntüler page say "YZ". Eight concept names are in English.
- **Fix:** choose one term and use it everywhere, then add the Turkish names once D2 is answered.
- **Where:** the "YZ" text in `site/js/app.js`, `site/js/v7/oruntu.js`, `anlativ.js` and `yontem.js`; the names in
  `biasguard/data/cards.json`.

### C4. Working feedback forms
- **Done already:** the forms no longer claim that someone received the message, and "İşarete itiraz et" is hidden.
- **Left:** connect them to a real address or endpoint (D1). Set `correctionEndpoint` in `site/js/turkish-layer.js`; the
  objection button reappears when it is set. "Hata notu al" (`wireDialog()` and the code around it in `site/js/app.js`) needs
  its own change.
- **Watch for:** the objection form collects a name and an e-mail. Read `docs/architecture/SECURITY.md` first.

## Larger projects

### Hard 1. Load data in stages (also C5 and most of R9)
**Planned 2026-12-23:** [staged-loading plan](2026-12-23-staged-loading-plan.md), waiting for the owner.
- **Problem:** every month must load before anything appears, and one missing month blocks the whole site.
- **Fix:** open with a small file for the home page and recent events, then fetch each month when it is needed.
- **Where:** `boot()` in `site/js/loader.js`, and the pack builder in `pipeline/capraz_pipeline/`.
- **Watch for:** counts, search, outlet pages and findings read all the data at once. A partial count must never appear as a
  final number; that was critical issue C1. Missing article ids also break lookups, which is why C5 stopped at a retry button.
- **Done when:** the home page opens without the older months, a missing month leaves the rest usable and says so, and all
  counts match the current version.

### Hard 2. Comparison mode
**Done 2026-12-23:** buttons, arrow keys and swipe per side (`stepOutlet()`, `v2cAfter()`). Not tried on a real phone.

### Hard 3. Quick search (⌘K)
**Done 2026-12-23:** `openQuick()` and `searchHits()` in `site/js/app.js`. Headlines stay on `#/ara`, which now lists the best
and newest events first. Not tried inside the claude.ai frame or on a real phone.

### Hard 4. One set of components
**Done 2026-12-23:** shape tokens (`--r`, `--r-s`, `--pill`, `--card`, `--tag`, `--ctl`) and one shared rule per role;
`tests_repo/test_shapes.py` keeps new corner sizes out. Taste questions for the owner are in the decisions file.

## Loose ends found while fixing

- **Chart text on phones:** charts that shrink to fit still draw text under 13px, some at 4–10px: the map, `#/oruntu`,
  `#/kurumlar` and `#/yontem?s=veri`. They need a phone layout or sideways scrolling.
- **Overlapping chart labels** remain in the outlet scatter, the map and the party table.
- **Yöntem on desktop** is the one page whose content does not line up with the logo (Quick 6).
- **Two similar-headline rules:** the new groups need the same words, but the "neredeyse aynısı" tag and "Benzer başlıklar"
  use a looser rule that can join "3 yaralı" with "4 yaralı".
- **Two event totals on Olaylar:** the introduction says 19.290 and the list 19.202, because the list leaves out official
  notices. Add a short explanation.
- **Small links on phones:** the outlet links on `#/konu` are 22px tall at 390px.
- **Liste/Harita on Kurumlar** does not show which view is active.
- **Benim on phones:** the "nothing followed yet" note touches the first card, and "Sol %19" is cut in narrow bars.
- **Outdated test:** the `#/anlati` check in `site/tests/smoke.cjs` expects a header without the AI coding note. It fails only
  when that route is run by name.

## To check on the live page

- [ ] A link from "Bağlantıyı kopyala" opens the right event on claude.ai. This was only simulated.
- [ ] Takvim and BirGün show the same, or nearly the same, "ortak olay" count in "Kısaca" and in the panel.
- [ ] A few November events look right. They were tested locally with placeholder headlines.
- [ ] The site works on a real phone and with a screen reader.

## Before publishing any of this

Follow the checks and the Final CM rules in `CLAUDE.md`. Publish only `index.html` unless the data was rebuilt on purpose.
