# Remaining UI/UX fixes for Final CM

Written 2026-12-22, after PRs [#36](https://github.com/aylinunel/caprazmansetv2/pull/36) and
[#40](https://github.com/aylinunel/caprazmansetv2/pull/40) were merged and published.

Two reviews made 41 recommendations: 28 are done, 6 are partly done and 7 are not started. This file lists what is left.

- **Design critique** (Claude): items named Quick, Medium and Hard. It has no separate report file.
- **UX audit** (audit agent): items named C, R and N, in [the audit report](../reviews/2026-12-22-audit-as-ux-eng.md).
  Its line numbers are older than this file's.

Neither review was tested with real users.

## Suggested order

1. **Small fixes together:** R8, N5, N6, and the size labels from R9.
2. **Owner decisions:** the contact address (C4) and the Turkish concept names (Quick 7, N3) each unblock a small change.
3. **Staged loading (Hard 1), as its own project.** It helps readers most and carries the most risk. It also settles C5 and
   the rest of R9.
4. **Hard 2, 3 and 4** as separate projects, in any order.

## Decisions for the owner

| # | Question | What it unblocks | Things to know |
|---|---|---|---|
| D1 | What public contact address or form link should readers use? | C4 | It appears on a public page. |
| D2 | Should the 8 English AI concept names be translated? | Quick 7, N3 | Framing Effect, Leveling and Sharpening, Optimism Bias, Illusory Correlation, Fundamental Attribution Error, Automation Bias, Source Confusion, Nostalgia Effect. |
| D3 | Should "Medyanın oyunları" findings be hidden when one of the two AI reviews rejects them? | A stricter publication rule | Davranışsal yanlılık cards already work this way. In the local December data this would remove 11 of 19. The rule is `drop_rejected` in `biasguard/news.py`; the text in `site/js/v7/yontem.js` must change with it. |
| D4 | Should "Belediye" and "Belediyesi" count as the same word? | About 1% of highlighted words | It changes the published method, so results before and after would not be comparable. |

## Small fixes

### R8. "Not found" page (also Medium 6)
- **Problem:** an unknown address such as `#/yok` silently opens the home page, so a broken link looks as if it worked. A
  missing article (`#/git?a=yok`) blames loading and suggests a refresh that cannot help.
- **Fix:** show "Sayfa bulunamadı" with a search box and a link home. Give a missing article its own message.
- **Where:** `route()` and `secFor()` in `site/js/app.js`; the missing-article text is in the `/git` branch of `route()`.
- **Watch for:** old addresses that `redirectRoute()` still handles, and plain share names such as `#olay-s4374`.
- **Done when:** an unknown address and an unknown article each show the right message, and old and shared links still open.

### N5. Admin links in the public footer
- **Problem:** readers see "Yönetim →" and "Deneme görünümü", though the admin page says it is for editors.
- **Fix:** remove both from the footer. The owner can still open `#/yonetim` directly.
- **Where:** `footer2()` in `site/js/app.js`; `previewLink` and the "Deneme görünümü" text in `site/js/turkish-layer.js`.
- **Watch for:** this hides the links; it does not protect the page.

### N6. Mark links that leave the site
- **Problem:** on one page some headlines stay on the site and others open the news outlet, with no visible difference.
- **Fix:** add a small "↗" to outbound headlines, with text for screen readers.
- **Where:** links with `target="_blank"` in `site/js/app.js` and `site/js/v7/`. Prefer one CSS rule to editing every link.
- **Watch for:** a few `target="_blank"` links open pages on this site (`site/js/v7/desk.js`), and the headline comparison
  should not count "↗" as a word.

### R9. Show the download size
- **Problem:** readers on mobile data cannot see the cost. File sizes: about 48 MB before the first screen, 37 MB of links in
  the background, and 56 MB more after "Spotları göster".
- **Fix:** show the site name and size while loading, and put the size on the "Spotları göster" button.
- **Where:** `boot()` in `site/js/loader.js`; the `data-ledes5` button in `site/js/app.js`.
- **Watch for:** these are file sizes. Measure what the browser really transfers before printing a number.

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
- **Problem:** every month must load before anything appears, and one missing month blocks the whole site.
- **Fix:** open with a small file for the home page and recent events, then fetch each month when it is needed.
- **Where:** `boot()` in `site/js/loader.js`, and the pack builder in `pipeline/capraz_pipeline/`.
- **Watch for:** counts, search, outlet pages and findings read all the data at once. A partial count must never appear as a
  final number; that was critical issue C1. Missing article ids also break lookups, which is why C5 stopped at a retry button.
- **Done when:** the home page opens without the older months, a missing month leaves the rest usable and says so, and all
  counts match the current version.

### Hard 2. Comparison mode
- **Done already:** the chosen outlet pair is kept in the address and can be shared.
- **Left:** move between outlets on an event by swiping or with the arrow keys.
- **Where:** `v2cAfter()` in `site/js/app.js`, `site/js/v7/olay.js`.
- **Watch for:** arrow keys must not take over from the select boxes or page scrolling.

### Hard 3. Quick search (⌘K)
- **Fix:** one box for events, outlets and topics, with results while typing.
- **Where:** reuse the matching behind `pgSearch()` in `site/js/app.js`, which already ignores Turkish accents and word order,
  and the dialog behaviour in `wireDialog()`.

### Hard 4. One set of components
- **Problem:** older and newer pages style cards, chips and headings differently.
- **Fix:** list the variants, choose one of each, and move pages over one at a time.
- **Where:** `site/styles.css`. The shared text sizes (`--fs-*`) are already in place.

## Loose ends found while fixing

- **Chart text on phones:** charts that shrink to fit still draw text under 13px, some at 4–10px: the map, `#/oruntu`,
  `#/kurumlar` and `#/yontem?s=veri`. They need a phone layout or sideways scrolling.
- **Overlapping chart labels** remain in the outlet scatter, the map and the party table.
- **Yöntem on desktop** is the one page whose content does not line up with the logo (Quick 6).
- **Two similar-headline rules:** the new groups need the same words, but the "neredeyse aynısı" tag and "Benzer başlıklar"
  use a looser rule that can join "3 yaralı" with "4 yaralı".
- **Two event totals on Olaylar:** the introduction says 19.290 and the list 19.202, because the list leaves out official
  notices. Add a short explanation.
- **Outdated test:** the `#/anlati` check in `site/tests/smoke.cjs` expects a header without the AI coding note. It fails only
  when that route is run by name.

## To check on the live page

- [ ] A link from "Bağlantıyı kopyala" opens the right event on claude.ai. This was only simulated.
- [ ] Takvim and BirGün show the same, or nearly the same, "ortak olay" count in "Kısaca" and in the panel.
- [ ] A few November events look right. They were tested locally with placeholder headlines.
- [ ] The site works on a real phone and with a screen reader.

## Before publishing any of this

Follow the checks and the Final CM rules in `CLAUDE.md`. Publish only `index.html` unless the data was rebuilt on purpose.
