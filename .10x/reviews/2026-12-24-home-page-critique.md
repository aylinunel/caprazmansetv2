# Home page critique: Final CM

**Date:** 2026-12-24 · **Looked at:** current `main` built with the 23 December data, 1440×900 and 390×844, plus the week's data (17–23 December).
**Team:** design critique (supervisor), frontend engineering, design engineering, error handling, performance. One reviewer using five
methods, no real readers.
**Verdict: rework the page, keep the design language.** The owner is right. The home page shows one story and an idea. It does not show how
much news is here, what the analysis found, or why the method is new.

## Five-second test (the reviewer's reading, not a user test)

- *What is it?* Clear: "Aynı olay, farklı manşet." is a strong line. Keep it.
- *Why is it special?* Not answered. Nothing says 56 outlets, 20.903 events or daily updates until screen 3 (desktop) or 5 (phone).
- *What do I do?* Weak. The only call to action is a small underlined link at the bottom edge.

## Main findings (severity 0–4)

| # | Finding | Evidence | Principle | Sev. |
|---|---|---|---|---|
| H1 | **The opening comparison is not a fair one.** | BirGün's headline is from 21 December 13:49 ("3 Filistinli"), TRT Haber's from 20 December 12:13 ("11 Filistinli"): two daily reports, 25 hours apart. The page marks "ateşkese rağmen" as BirGün's difference, yet TRT Haber used the same words in its own report that day. Cause: `artOf()` takes each outlet's first headline, whatever the time. In 98 of the week's 484 two-sided events the outermost pair is over 12 hours apart, so event pages are affected too. | H2; trust | 3 |
| H2 | **The week's big stories are missing.** | None of the 7 stories shown is among the 15 most covered. Missing: Cem Küçük's release (32 outlets), Clint Eastwood's death (31), the Konya building collapse (28), the 2027 minimum wage (28), the Van earthquake (27). Shown: a stabbing covered by 7, a job application page. The order uses the gap in loaded language only. | Mental model of a news site | 3 |
| H3 | **The scale is invisible.** | 1.017 new events this week; 7 shown. No date, no "updated", no topics. The three totals are small and sit under "Nasıl çalışır?". | H1 status | 3 |
| H4 | **The analysis is described, never shown.** | Not one finding is stated. "Kim kiminle aynı haberleri seçiyor?" asks a question and gives no answer; the network is the last thing on the page (screen 7 on a phone). The AI review, blind spots and the narrative map appear only as link text. | Show, don't tell; peak-end rule | 3 |
| H5 | **The best evidence is whispered.** | "Yüklü dil puanı: BirGün 9, Sabah 80" is the strongest number on the page and is set as a small caption. | Visual hierarchy | 3 |
| H6 | **Every card is the same.** | Six identical boxes, each with the same black diagonal band. The band shows what headlines *share*; the site is about how they *differ*. | Von Restorff | 2 |
| H7 | **Prime space goes to things that do little.** | The grey "BirGün · Sol / TRT Haber · Sağ" control repeats the cards' labels and only tints the background. "Daha derine in" repeats the menu. "8.1’de yeni" is old project news. | H8 minimalism | 2 |
| H8 | **Three visual styles compete.** | Grey-lilac fog with a sans-serif title, cream pages with serif titles, a red-blue foil. Words are marked red and blue in the hero and yellow below. | H4 consistency | 2 |

**What to keep:** the headline, the red and blue sides, side-by-side headlines, the serif page style, "Hüküm vermiyoruz; farkı ölçüyoruz."

## The wow is already in the data

The same story as the hero, paired by time instead of by first headline:

> BirGün, 21 December 13:49: İsrail'in ateşkese rağmen Gazze'ye düzenlediği saldırılarda son 24 saatte 3 Filistinli hayatını kaybetti
> TRT Haber, 21 December 13:53: **Katil** İsrail'in ateşkese rağmen Gazze'ye düzenlediği saldırılarda son 24 saatte 3 Filistinli hayatını kaybetti

Four minutes apart, the same sentence, one extra word. Loaded-language score: 18 and 84. The first card has the same quality: BirGün 9, Sabah 80,
19 minutes apart, and the word is "Soykırımcı". No decoration competes with that. (The sentence may come from a shared agency text; the
page should not claim that one outlet copied another.)

A simple search found 5 such near-twin pairs this week, 3 of them with a score gap above 60. That is enough for a weekly opening, not for a new one each day.

## Three directions

| | Idea | Shows | Limit |
|---|---|---|---|
| **1. Tek kelime** | One sentence, large. It stays still while the one differing word appears and the score moves from 18 to 84. | The new idea, in three seconds | Needs a near-twin pair |
| **2. Bütün manşetler** | The week's biggest story, every outlet's headline on a line from left to right. Drag or tap along it to read them. | Scale and method; works every day | More to build, needs care on phones |
| **3. Günün sayfası** | A front page: date, one lead, stories in different sizes, a finding, a blind spot | The breadth of news and analysis | Less surprising alone |

**Recommendation: combine them, in this order.**

1. **Opening, direction 1.** The sentence, the word, the two scores. Under it one line: "Bu hafta 1.017 yeni olay · 56 kurum · 23 Aralık’ta güncellendi", and one real button. No near-twin pair that week: use the closest pair within 12 hours.
2. **Haftanın en büyük olayı, direction 2.** One story with all its outlets on the left–right line.
3. **Haftanın haberleri, direction 3.** Eight to ten stories in two or three sizes: by coverage first, then by difference. No service pages. The score gap set large.
4. **Ne bulduk.** Three findings, each a full sentence with a small chart: who shares an agenda, who uses the most loaded language, what one side did not cover.
5. **Nasıl çalışır,** three steps in one row, with the totals. Then the footer. Release notes and repeated menu cards go.

**Motion:** one moment only, the word arriving, about half a second; a still version for reduced motion. The fog and the foil give way to the cream page, so the
word is the only thing that stands out.

**Loading and failure:** the first download is 0.74 MB and should stay under 1 MB. The daily run should pick the pair, the stories and the findings and put only those in it.
Every block needs an answer for "nothing suitable this week", so the page never opens with an empty space or a weak pair.

## Order of work

1. Pair headlines by time (H1). It corrects event pages too, and no redesign should be built on wrong pairs.
2. Draw the new page for desktop and phone; the owner chooses.
3. Build it, then test it with five people: "What does this site do, and what surprised you?"
