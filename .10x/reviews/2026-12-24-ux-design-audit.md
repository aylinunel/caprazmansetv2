# UI/UX design audit: Final CM, staged-loading version

**Date:** 2026-12-24 · **Audited:** current `main` (d76db3e) built with the 23 December data. It is not published yet.
**Verdict:** approve with changes. The main path works and staged loading is a clear gain. Four of the five "fix first" items are about
trust: the page shows something that is not quite true, or waits without saying so.

**Method.** 17 addresses (15 different pages; Olaylar was opened twice and one was "not found" by mistake) × phone (390 px) and desktop (1280 px) × light and dark, scanned with axe-core 4 (WCAG 2.2 AA) and measured for
length, text size and overflow; scripted keyboard, back, slow-connection, empty-search and feedback walkthroughs; counts from the data
files; causes read in the source. Lenses: front end (frontend engineering, design engineering), back end (error handling, performance
and scaling), plus the accessibility and UX methods. The React parts do not apply: the site is plain JavaScript.
**Not covered:** topic pages (`#/konu`: the address used was wrong and showed "bulunamadı"), the season and event maps under Anlatı,
real readers, a real phone, Safari, a screen reader. "Effect" describes a risk, not observed behaviour.
**Labels.** NEW: not in the earlier reviews. OPEN: already listed in `.10x/specs/2026-12-22-ux-remaining-fixes.md`.

## Fix first

| # | Finding | Evidence | Effect | Fix | Size |
|---|---|---|---|---|---|
| A1 NEW | **Different stories are shown as one event.** | `#/olay?e=s4374` (Bolu municipality operation, 4 detained) also holds four headlines about Bakırköy municipality (56 or 58 detained). `#/olay?e=s20616` ("gram altın") sets a gas-price headline against a stock-market one; 113 of its 120 headlines are Mynet's. | Breaks the promise "Aynı olay, farklı manşet": the difference shown is between two stories. | Remove outlet suffixes (" - Mynet Finans Haber": 3,421 headlines; " - Finans haberlerinin doğru adresi": 801) before clustering; review events where one outlet writes 60% or more of 15+ headlines (31 today). The Bolu/Bakırköy kind needs its own rule and a check with `simbench`. How many events are affected is not known. | M–L, pipeline |
| A2 NEW | **Charts paint outlets without a placement as "merkez".** | `lean(null)` returns the centre colour (`site/js/app.js:100`). On Kurumlar, Akşam, TGRT Haber, TELE1 and bianet have the grey dot the legend calls "merkez"; the picker above calls the first three "Yerleşimsiz". | A political label the data does not hold. Same family as old issue C2. | Return the unplaced colour from `lean()`, add "yerleşimsiz" to the legends, run `parity.cjs` and look at every chart that uses it. | S |
| A3 NEW | **"Hiçbir başlık kısaltılmaz", but headlines are shortened.** | Event titles on home cards are cut at 90 characters with "…" (`storyLabel(e, 90)`). On a phone the black "ORTAK OLAN" band is cut in 5 of 6 home cards. | The footer promise is visibly broken on the first page, and the band hides the words it exists to show. | Show titles in full; let the band wrap to two lines on phones. | S |
| A4 NEW | **A stalled connection waits forever.** | Index file held back: after 20 s the page still says "Veri yükleniyor… yaklaşık 3,5 MB". No timeout in `loader.js` or `stage.js`; the retry button appears only when a request fails. The first screen behaves the same. | On weak mobile data, no way forward but a manual refresh. | After about 10 s add "Bağlantı yavaş görünüyor" with "Yeniden dene", keeping the download running. | S |
| A5 NEW | **Opening a page loses the keyboard and screen-reader position.** | After Enter on an event card, focus is on `body`; the next Tab is "İçeriğe atla". No message says that the page changed. | Screen-reader users hear nothing; keyboard users restart at the top each time. | After an address change made by the reader, focus `#view` or its `h1` without scrolling. | S |

## Fix next

| # | Finding | Evidence | Fix | Size |
|---|---|---|---|---|
| B1 NEW | **"Bu hafta en farklı anlatılan olaylar" includes service pages.** | The fifth home card is "SAĞLIK BAKANLIĞI İŞÇİ ALIMI BAŞVURU SAYFASI 2026"; a word test finds 3 such titles among the first 24 and about 1,100 of 20,903 overall. | Leave how-to, price, exam and match-time titles out of the home list only; keep them in Olaylar. | S–M |
| B2 NEW | **Olaylar opens on old news.** | The default order is "En çok kurumun verdiği" over four months: the first cards are from 27 November, 7 November and 15 December. | Open on "Son 7 gün" with the same order, one tap to "Bütün dönem". | S |
| B3 NEW | **Long phone pages without a way to jump.** | A normal event (28 headlines) is 12,239 px, about 14 screens; "Kelime seçimi" and "Kim önce verdi" start after 9 and 10. The longest checked is 29,131 px. Kurumlar is 15,387 px. | A small sticky section row (the same tab style as the menu); one row per outlet with "+3 başlık daha"; first 10 rows of the long charts, then "Tümünü göster". | M |
| B4 NEW | **The Kurumlar picker lists 35 outlets; the site covers 56.** | bianet, Evrensel, soL Haber and others are in the chart but not in "Bir kurum seç". | List all, or say why some are missing. | S |
| B5 NEW | **The coverage bar hides how many outlets it leaves out.** | s4374: "23 kurum verdi", but %29 / %21 / %50 are shares of the 14 placed ones. | Add "yerleşimi bilinen 14 kurum içinde" under the bar, or a hatched part for the other 9. | S |
| B6 NEW | **Marked words often say nothing.** | Olaylar cards mark "Başkanı", "Genel", "alındı", "hakkında" as the difference. | Prefer rarer words, leave titles and helper verbs out; show none rather than a weak one. It changes the published method, so note it there. | M |
| B7 NEW | **Örüntüler matrix is cut on phones with no cue.** | Only 3 of 7 columns are visible; the box scrolls, but nothing shows it. axe: the scrolling areas on 4 pages cannot be reached by keyboard. | Fade at the cut edge, `tabindex="0"` and a name on the box. | S |
| B8 OPEN | **Chart text down to 5.9 px on phones.** | Kurumlar 6.4 px (328 labels), Partiler 8.6, Yöntem › Veri 5.9, Örüntüler 8.9–10.6. | Phone layouts, or sideways scrolling as in B7. | M |
| B9 NEW | **Coloured squares cover the summary text on phones.** | "Ne oldu" on s4374: squares sit on "Belediyesi'ne yönelik". | Hide them under 640 px or keep them beside the heading. | S |
| B10 NEW | **Old release notes on the home page.** | "8.1’de yeni: 388.760 başlık, 51 kurum, 13 Kasım’a kadar" stands below "820.411 başlık, 56 kurum"; the footer says 7.0. | Move both notes to Yöntem; show one version number. | S |
| B11 NEW | **An empty search offers only large downloads.** | "Eşleşen olay yok." then buttons of 62 MB and 48 MB. | First suggest shorter words, topics and outlets; warn before 48 MB when data saver is on. | S |
| B12 NEW | **A light strip runs down both sides of the page.** | `body` keeps the browser's 8 px margin, so the header, hero and dark footer stop short of the edge. Seen in the local build; **check the live page first**, claude.ai may remove it. | `body{margin:0}` | S |

## Polish

- Footer on phones: "Yönetim →" and "Deneme görünümü" touch and read as one word. Give them a gap (both links stay, as the owner decided).
- Tab counts are glued to their labels: "Hepsi28", "Sol6". Add a space; screen readers read them as one word.
- Number style varies: "31366 haber" and "31.366", "7.5 · 9.5" and "7,5".
- "Liste / Harita" on Kurumlar does not show which is active (OPEN).
- "Benim": the notice touches the first card, and "Sol %19" is cut (both OPEN).
- The "Ctrl K" hint has contrast 3.36:1 in light mode; 4.5:1 is needed. Every desktop page.
- The Anlatı reading panel starts 16 px from the edge on phones; everything else starts at 24 px.
- Code-level accessibility: heading levels skip on 14 of 17 addresses (mostly the footer `h4`); chart rows' spoken names do not match their text (Kurumlar 53, Partiler 81);
  2 charts on Kurumlar have no name; the Örüntüler matrix is marked as an image but holds buttons.
- For the first seconds after opening, Tab still lands on the network charts before the skip link; `graph.js:62` corrects it only after
  the chart is drawn.

## What works well

- No sideways page scrolling at 390 px or 1280 px on any address, nor at 320 px on the eight tried.
- Dark mode: no contrast failures found by the scan.
- Back returns to the same place in the list (5,000 px → 5,000 px).
- The "Hata notu al" form now says plainly that the note is not sent to anyone.
- The side-by-side panel on event pages is the clearest expression of the idea. Staged loading: home 1.0 MB instead of 52.5.

## Suggested order

1. **One small round, no redesign:** A2, A3, A4, A5, B5, B7, B9, B12 and the polish list.
2. **Freshness and focus:** B1, B2, B10, B11, B4.
3. **Own projects:** A1 (clustering), B3 with B8 (phone layout), B6 (word choice, a method change).

Still waiting for the owner from earlier: D1 contact address, D2 Turkish concept names, D3, D4.
