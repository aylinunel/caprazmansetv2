# UX Audit: Final CM (Çapraz Manşet), live product

**Perspective**: UX Engineer
**Date**: 2026-12-22
**Plan**: none; the "plan" audited is the live product, version 1797875701-22c4 (local copy of the published `index.html`)

**Method.** Scripted walkthroughs in Chromium at 1280×800 and 390×844 (touch), real wheel scrolling, plus source reading to find causes. No user testing took place: "Impact" describes what the interface does and the risk that follows, not observed reader behaviour.
**Evidence labels.** `[B]` reproduced in the browser. `[C]` confirmed in code. `[U]` not verified.
**Source paths** are relative to `site/`. November placeholders and the missing non-December links and ledes in the local copy were ignored.

## Product Summary

Çapraz Manşet lets a reader see how Turkish outlets headline the same event, side by side, then move out to outlet profiles, recurring patterns ("Örüntüler") and the method. Everything personal (follows, reading history) stays in the browser, with no account.

## User Journey Map

OK = clear, WARN = ambiguous, FAIL = missing or wrong.

**1. First-time reader: home → event → compare → original article**

| Step | Feedback | Status |
|---|---|---|
| Opens the site | "Başlıklar yükleniyor: 2 / 4 ay" (headlines loading, months). About 47.6 MB of data files load before the first screen, with no size or site explanation shown | WARN |
| Reads the promise | "Aynı olay, farklı manşet." with a real pair of headlines | OK |
| Tries to open that hero pair | It looks like the event cards below but is not a link | WARN |
| Opens an event card | Whole card is clickable; the event page opens with a summary | OK |
| Compares two outlets | Two selects redraw the card at once; choosing the same outlet twice gives a clear message | OK |
| Reads outlet labels | "Yerleşimsiz · null"; the same outlets counted as unplaced and labelled "Merkez" | FAIL (C2) |
| Opens the original | Headline opens the outlet's page in a new tab; nothing marks it as external | OK |

**2. Returning reader: find an event → open → back → share or reload**

| Step | Feedback | Status |
|---|---|---|
| Searches "erdogan" or "karatepe suikast" | "Eşleşen olay yok." although matching events exist | FAIL (C3) |
| Filters Olaylar | Count updates at once; "Temizle" (clear) resets every filter | OK |
| Opens a result, presses Back | Filters and scroll position both restored (y 1866 → 1866) | OK |
| Reloads the filtered list | All filters lost | WARN (R1) |
| Reloads the event | Same event returns | OK |
| Shares the event | No share or copy-link control anywhere | FAIL (R1) |

**3. Journalist: own outlet → profile → compare**

| Step | Feedback | Status |
|---|---|---|
| Finds the outlet | "Bir kurum seç" picker near the top; its search accepts unaccented text | OK |
| Reads the profile | Plain-language sentences; every measure has "Nasıl ölçtük?" | OK |
| Finds "Başka bir kurumla karşılaştır →" | Only at the bottom: y = 10,696 px on a phone | WARN (R4) |
| Picks outlet B | Outlet A is prefilled and the pair is stored in the URL | OK |
| Sees the result | Result box starts at y = 810 on an 800 px screen, with no cue that it changed | WARN (R4) |
| Disputes a marking | Long form, then "Bu önizlemede gönderim kapalı." | FAIL (C4) |

**4. Researcher: finding → measurement → "AI hipotezi"**

| Step | Feedback | Status |
|---|---|---|
| Reads a finding's headline number | The number changes with scroll and is wrong at rest | FAIL (C1) |
| Opens "Nasıl ölçtük?" | Unit, test and correction stated in place | OK |
| Follows "Yöntem bölümünün tamamı →" | Lands on the right chapter; Back restores position | OK |
| Asks what "AI hipotezi" means | Hover tooltip only; tapping does nothing; not in the glossary | WARN (R2) |

**5. Reader follows, reviews, unfollows, clears**

| Step | Feedback | Status |
|---|---|---|
| Opens Benim with nothing saved | Explains the feature, privacy and offers topics to follow | OK |
| Presses "+ Takip et" | Button changes to "Takip ediliyor", but the page still says "Henüz bir şey takip etmiyorsunuz" | WARN (R3) |
| Returns to Benim | Every matching event is rendered at once: 11,076 cards | FAIL (C6) |
| Unfollows | Immediate, and can be undone in place | OK |
| Clears reading history | "Okuma geçmişini sil" works at once | OK |

## Verdict: APPROVE WITH CHANGES

The main path (home, event, comparison, original article) works, and state handling on Back is good. Seven issues need fixing first. Three make a measurement product state something untrue about its own data or its own forms (C1, C2, C4). All seven have contained causes; none needs a redesign.

## Critical Issues (Must Fix)

| # | Issue | Step in Journey | Impact on User | Fix |
|---|---|---|---|---|
| C1 | **Findings show wrong numbers while the page is still.** `[B]` `#/olaylar?t=kor`: without scrolling, the claim reads "**51** olay… 36'ini sol, 16'ünü sağ" at 1280 px and "**16** olay… 11'ini, 5'ünü" at 390 px. The correct values are 145, 101 and 44, and the paragraph above says 145. Waiting does not correct it; scrolling back up returns to the wrong value. The first claim on `#/oruntu?q=secim` also rests on a partial count. Reduced motion shows the right values. Cause `[C]`: the count is tied to scroll progress, `js/v7/motion.js:185-218`. | 4, and Kör noktalar | The page contradicts itself, and a reader can quote or screenshot a false statistic. On this site the numbers are the product. | Never put partial values in claim text. Render the final number and animate only the marks, as `data-nocount` already does. Apply the same rule to the home tickets (`motion.js:111`), which read 0 / 0 / 0 when their pinned scroll starts. |
| C2 | **Outlets with no placement are drawn as far left.** `[B]` All 60 of 60 cards checked on `#/olaylar` place unplaced outlets at the "Sol" end of the strip, because the style is `left:null%`. Examples: TGRT Haber, Yeni Asya. The event page prints "TGRT Haber **Yerleşimsiz · null**". On `#/olay?e=s19578` the header counts 4 merkez and 4 yerleşimsiz, while the list labels ANKA, Memurlar.net and Posta "Merkez" and the filter says "Merkez 8". Cause `[C]`: `js/app.js:3718-3722` (strip), `:2858` (label), `:601` (missing placement falls back to `mid`). | 1, 2 | Political placement is the site's most sensitive claim. The strip shows a position the data does not hold, and the same outlet has two statuses on one page. | Leave outlets without a placement off the axis, or list them as "+3 yerleşimsiz". Print "Yerleşimsiz" with no number. Use one rule for "unplaced" in the header, list and filter. |
| C3 | **Search misses events that exist.** `[B]` `#/ara`: "erdogan" finds 0 events, "Erdoğan" 463. "sozcu" finds nothing at all. "karatepe suikast" finds 0 events and 0 headlines, though one title contains both words. "ISTANBUL" finds 0 events, "istanbul" 719. The Olaylar box behaves the same way ("erdogan" 0, "zanlısı TikTok" 0). The headline list stops at the 40 oldest matches ("enflasyon": all from 1 September onward), with no way to see more. Cause `[C]`: whole-phrase matching without accent folding, `js/app.js:2961-2972` and `:2618-2640`. The outlet picker already folds accents (`trFold`, `:3918`). | 2 | A person typing without Turkish letters, or typing two words, is told the event does not exist. Recent headlines cannot be reached for common words. | Use `trFold` on both sides, match every word in any order, sort headlines newest first and add "daha fazla göster". For no results, suggest removing a word or searching the spots. |
| C4 | **Both feedback forms are dead ends.** (a) `[B]` "İşareti itiraz et" (object to the marking) asks for name, e-mail, at least 24 characters and consent. Only after a complete, valid submission does it say "Bu önizlemede gönderim kapalı." (sending is off in this preview). Cause `[C]`: `correctionEndpoint: null`, `js/turkish-layer.js:62`. (b) `[B]` "Düzeltme iste" (request a correction) answers "**Talebiniz alındı. Durum: alındı.**" (received), but the request is only written to this browser. The form says so in small print; the confirmation does not. `js/app.js:3939-3973`. | 3 | An outlet that disputes a label spends effort and personal data for nothing, or leaves believing an editor has the request. | Until an endpoint exists, remove both forms and show a real contact route. If (b) stays, change the button to "Bu tarayıcıya kaydet" and the confirmation to say that nobody received it. |
| C5 | **Load failures give broken advice.** (a) `[B]` If one month file fails while others are still loading, the screen reads "Veri yüklenemedi" (could not load) above "Başlıklar yükleniyor: 3 / 4 ay" (still loading), permanently. The instruction to refresh is overwritten by later progress updates, and there is no button. One failed month blocks the whole site. `js/loader.js:16, 97-98, 110-113`. (b) `[B]` After a failed spot load the button says "Spotlar yüklenemedi, yeniden deneyin" (try again). With the network restored, trying again still fails, because the failed request is kept: `js/loader.js:79-88`. The link loader resets correctly at `:70`. | All | The reader cannot tell whether to wait or act, and a retry that cannot succeed looks like a permanent fault. | Stop progress updates after a failure and add a "Yeniden dene" button. Open the site with the months that did load, and say which is missing. Reset `ledes` on failure as `urls` already does. |
| C6 | **Following a topic builds an unusable page.** `[B]` Following "Toplum" makes `#/benim` render 11,076 cards: 819,853 px tall at 1280 and 2,588,233 px at 390. Following Sözcü renders 5,803 cards. "Toplum" is the first topic offered. Cause `[C]`: no limit in `js/app.js:2891-2903`. The same happens in search ("istanbul": 719 cards) and in Olaylar › Tablo (19,202 rows, 902,412 px). | 5 | The personal page has no usable end, the footer cannot be reached, and nothing says what is new. Phone performance was not measured. | Reuse the 60-item "daha göster" paging from Olaylar (`:2656`) in all three places. Group Benim by day, newest first. |
| C7 | **Keyboard users start at the bottom of the page.** `[B]` On `#/olay?e=s19578` the first four Tab presses land on chart canvases with no visible focus, and the first one scrolls the page to y = 5,600. "İçeriğe atla" (skip to content) comes fifth. The home page also has four such canvases. Cause: the G6 library gives each canvas `tabindex="1"`; `js/v7/graph.js:107` wraps them. | All, keyboard only | Focus disappears and the page jumps before the reader has done anything. The skip link is defeated. | After each graph renders, set its canvases to `tabindex="-1"`. The wrapper already carries a text label. |

## Recommendations

| # | Issue | Impact | Fix |
|---|---|---|---|
| R1 | **Views cannot be shared, and filters do not survive a reload.** `[B]` No share or copy-link control exists. Filters never reach the URL: 835 filtered events became 19,202 after reload. The outlet pair chosen on an event resets too. Every page is titled "Final CM". `[U]` Whether the claude.ai frame exposes the event address to the reader could not be tested; if it does not, reload and sharing fail for events as well. | A finding cannot be handed to a colleague; tabs and history entries look identical. | Store filters and pair in the URL as Karşılaştır already does (`app.js:3931`). Add "Bağlantıyı kopyala" to events and comparisons. Set `document.title` per page. Check the result inside the live frame. |
| R2 | **"AI hipotezi" is hard to look up.** `[B]` The meaning is only in a hover `title` (`js/v7/core.js:43`); a tap at 390 px does nothing, and the glossary has no entry. `[B]` The method chapter gives two publication rules: "en az biri koşulları metinde görüyorsa… işaretlenir" (one reviewer is enough) and "iki AI incelemesinden biri 'desteklenmiyor' dediyse hipotez yayımlanmaz" (one objection blocks it) (`js/v7/yontem.js:174, 198`). They may describe different versions; the page does not say. | The site's main caution is unavailable on touch, and a researcher cannot state the rule. | Make the badge a button that opens the existing glossary popup, with a link to the exact paragraph. Add a glossary entry. State one current rule and mark the other as historical. |
| R3 | **Benim gives stale or overconfident feedback.** `[B]` After "+ Takip et" the page still says "0 konu… Henüz bir şey takip etmiyorsunuz", with no route to the new list. `[B]` After one clicked headline, Haber dengem concludes "Okumanız sola ağırlıklı" (your reading leans left). `js/app.js:3030, 2924`. | The first follow looks as if it failed; one click is judged as a political leaning. | Update the text and offer "Olayları göster". Withhold the judgement below a minimum, such as 10 headlines, and say how many remain. |
| R4 | **Outlet comparison is hard to reach and to notice.** `[B]` The link sits at y = 10,696 px on the phone profile (`app.js:3801`). On the compare page the result starts at 810 px (desktop) or 1,139 px (phone), below two inner-scrolling pickers. | The journalist's main task is the last thing on a long page, and picking an outlet appears to do nothing. | Put "Karşılaştır" beside "Takip et" in the profile header. Collapse each picker after a choice, or announce the new result and link to it. |
| R5 | **Olaylar puts eleven controls before the first result.** `[B]` The first card starts at y ≈ 900 at both widths. Three topic controls overlap: chips, a select and text search. The active-filter chips omit the topic and cannot be removed singly (`app.js:2725`). | High decision load before any content; an active topic is easy to miss. | Show search, topic and date. Move the rest behind "Süzgeçler" on desktop too. Include the topic in the chips and make each one removable. |
| R6 | **"En farklı iki başlık" (the two most different headlines) is not what is shown.** `[B][C]` The default pair is the furthest-left and furthest-right outlet (`app.js:3673`), as the small print admits. The heading stays after the reader picks another pair. | Suggests a measured maximum, and teaches that political distance equals wording difference. | Title it "Yelpazenin iki ucu", and "Seçtiğiniz iki başlık" after a change. |
| R7 | **Dialogs do not handle leaving.** `[B]` Browser Back changes the page but leaves the objection dialog open over it. Clicking outside or pressing Escape discards typed text with no warning. In "Düzeltme iste", focus leaves the dialog after five Tabs, and Escape then no longer closes it. Focus is not returned on close. `app.js:3955, 4455`. | Lost text and a dialog about the wrong page. | Close dialogs on route change, keep a draft per event, and share the objection dialog's focus handling with the correction dialog. |
| R8 | **Unknown addresses show the home page silently.** `[B]` `#/yok` renders home with no message. Bad event, outlet and topic ids are handled well ("Olay bulunamadı", with a way back). `#/git?a=yok` blames loading and advises a refresh that cannot help. | A mistyped or outdated link looks as if it worked. | Show "Sayfa bulunamadı" with search. Give a missing article its own message. |
| R9 | **Loading gives no sense of size.** Files before the first screen total about 47.6 MB; links add about 36.8 MB in the background; "Spotları göster" (show summaries) requests about 56.3 MB without saying so. Figures are file sizes, not measured transfer or time. | On mobile data the cost is hidden, and one button more than doubles it. | Show size and site name while loading; put the size on the spots button. Loading only the current month first would help most. |

## Nice-to-Haves

| # | Suggestion | Rationale |
|---|---|---|
| N1 | Make the home hero pair a link to its event. | It is the first comparison a reader sees and invites a click `[B]`. |
| N2 | Explain the score in event tags such as "Ajans aktarımı · 9" and "spot · 43". | No scale is shown beside the numbers `[B]`; only the spot tag has a tooltip. |
| N3 | Use one term for AI ("AI" or "YZ") and Turkish concept names first. | Cards say "AI hipotezi", filters say "YZ: Leveling and Sharpening" `[B]`. |
| N4 | Correct the button label "İşareti itiraz et" to "İşarete itiraz et". | The verb takes the dative; the current label is ungrammatical. |
| N5 | Move "Yönetim →" and "Deneme görünümü" out of the public footer. | The admin page itself says "editör içindir, okur için değil" `[B]`. |
| N6 | Mark outbound headlines with a small "↗". | On the same page some headlines stay on the site and others leave it. |

## Interaction Consistency Check

**Patterns that hold.** Cards open events everywhere. Every finding has the same "Neden önemli?", "Nasıl ölçtük?" and "Tabloyu göster" row. Follow buttons look and behave alike. Bad ids share one message format.

**Where the product departs from its own patterns:**

| Pattern | Done well in | Missing in |
|---|---|---|
| Accent-free search | Outlet picker | Global search, Olaylar search |
| Selection kept in the URL | Karşılaştır, search | Olaylar filters, event outlet pair |
| Paging | Olaylar cards | Benim, search, table view |
| Retry after failure | Article links | Spots, first load |
| Focus kept inside a dialog | Objection form | Correction form |
| Exact numbers at rest | Reduced motion, `data-nocount` blocks | Other findings |

**What works and should be kept.** Back restores filters and scroll. Reversed date ranges are corrected automatically. A zero-result filter offers a reset in place. A failed article link closes the empty tab and explains itself. Empty Benim pages teach the feature. Privacy is stated where it matters. Reduced motion is respected. Page navigation and event controls show visible keyboard focus.

## Verdict Details

- Discoverability: CONCERNS (search misses; compare link at the bottom of profiles; AI definition hidden on touch)
- Flow Completeness: CONCERNS (both feedback forms end nowhere; no sharing)
- Error Recovery: CONCERNS (overwritten load error; spot retry cannot succeed; link failures and bad ids are handled well)
- Feedback & Status: CONCERNS (wrong numbers at rest; stale follow message; false "alındı")
- Consistency: CONCERNS (placement labels; search, paging and URL patterns applied unevenly)

## Not Tested

- The live claude.ai frame: address bar, Back, reload, sharing, pop-ups and storage there.
- Real network speed, real phones, Safari and Firefox, screen readers.
- Submitting to a correction service: none is configured, and nothing was sent.
- November content, and links or spots outside December (placeholders locally).
- The admin area beyond opening it, and the Partiler, Resmî ilanlar and Sezon haritası pages.
- Whether real readers meet these problems as described.
