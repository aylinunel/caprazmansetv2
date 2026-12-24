# Guideline review of home page proposals A, B, C, D

Verdict: A and B can go to the owner as they are. C needs one fix and D needs two. All are small wording or marking fixes; no layout changes.

| | A | B | C | D |
|---|---|---|---|---|
| G1 real data only | pass | pass | pass | **miss** (D1) |
| G2 pairs at most 12 h apart, both times | pass | pass | pass | pass |
| G3 headlines never shortened | pass | pass | pass | pass |
| G4 no verdict, no accusation | pass | pass | pass | pass |
| G5 unplaced outlets | pass | pass | pass | pass |
| G6 AI HİPOTEZİ tag | pass | pass | pass | pass |
| G7 identity | pass | pass | pass | pass |
| G8 colour meaning | pass | pass | **miss** (C1) | **miss** (D2) |
| G9 type scale, radii | pass | pass | pass (note 1) | pass (note 1) |
| G10 no new style | pass | pass | pass | pass |
| G11 one motion | pass, 0.7 s | pass, 0.85 s | pass, 0.85 s (note 2) | pass, 0.5 s + 0.3 s delay |
| G12 responsive, access, themes | pass | pass | pass (note 3) | pass |
| G13 vanilla, fonts only, under 60 KB | pass | pass | pass | pass |
| G14 Turkish, menu names | pass | pass | pass | pass |
| G15 content | pass | pass | pass | pass |

1. Marker radii in em reach 6.2 px (C lead) and 8.2 px (D opening), which is not a token. The site's own `tests_repo/test_shapes.py` allows marks up to 4 px and exempts the differing-word marker, so not counted as a miss.
2. C also has 0.12 s press and hover feedback, two of them on border-color. Treated as feedback, not a second motion.
3. See C optional remark 2: letter tops leave the yellow box in dark mode.

## Required fixes

**A:** none.

**B:** none.

**C**
1. **G8, "Yargı" story (15/32), BirGün headline.** "edildi!" is yellow, but Karar's headline also has "edildi". The page's own key says "sarı: öteki başlıkta yok", so the key is false here. `build.py` skips its check for any marked text containing "!". Fix: mark only "!" (as D does) or nothing, and remove that exception.

**D**
1. **G1, opening text.** "aynı cümle. Tek fark işaretli kelime. Bu hafta böyle beş çift bulduk." says five pairs differ by one word. The critique says only "5 such near-twin pairs"; the second known pair (BirGün 9, Sabah 80) differs by a word and an exclamation mark. Fix: "Bu hafta neredeyse aynı cümleyi kuran beş çift bulduk."
2. **G8, step 2, reading panel and the 31-headline list.** The phrase in every headline is yellow, including "hayatını kaybetti", which 23 of 31 outlets share. Press "TRT Haber": the shared phrase turns yellow. Yellow may only mark differing words. Fix: no yellow in the 23-outlet group; keep it for the other eight.

## Optional remarks

**Konya pair (all four).** The data supports the suspicion but does not prove it. Takvim, timed 21 Dec 23:57, already has 2 deaths, 11 rescued and 6 detained; BirGün, 15 minutes later, has 1 death. Takvim's figures equal the event's final title (last headline 22 Dec 18:16). This fits a headline edited after first publication. It passes G2 on recorded times, but it is the kind of unfair pair the critique's H1 describes. data.json has no other Konya pair.
- C: swap it; it is the second story. Van (s21668) can move up, with s21877 or s22347 in the free slot.
- B: open another row by default, for example the minimum wage.
- A, D: it is in a closed row. Acceptable for a proposal.

**A.** 1. "hayatını" and "hayata" in the Eastwood pair are not underlined, though the key says all words missing from the other headline are.

**B.** 1. The Sabah headline's extra "!" is not marked, under a title saying "tek sözcük fark". 2. Without JavaScript the headline line and the stories are empty. 3. The theme is read once at load and does not follow a later system change.

**C.** 1. Only chosen words are yellow, and the page does not say so; in the Konya pair "1" and "2 kişi" differ and are unmarked. Suggest "sarı: öteki başlıkta olmayan, seçilmiş sözcükler". 2. In dark mode the tops of "yılı", "Yüzde" and "faciası" reach past the yellow box and disappear; raise the box by about .08em. 3. "Bir sözcük fazla" can be read as "one word too many"; "Fark bir sözcük" is neutral. 4. Put the agency-text note beside 15/32 too.

**D.** 1. Say that the six phrase groups were made by hand for this page. 2. "Bir mevsim" covers almost four months. 3. On a phone the 20.903 dots merge into a grey block, so "her nokta bir olay" cannot be seen.

## Answers to the open points

- **%25 / %15:** in `secim.txt`, stated the same way (left bloc 25, right bloc 15, 6 and 15 outlets). No AI tag there; themes come from a statistical text model (GSDMM, `site/js/v7/oruntu.js`), not the AI review. No tag needed.
- **"Sorumlu tutma":** only D states it. The source tags that sentence AI HİPOTEZİ, and D shows the tag. A, B and C tag their 8-measure findings too.
- **15 or 17 of 32:** both true. 15 is character for character (C: "birebir aynı"). 17 ignores punctuation and capitals, adding BirGün's "!" and Onedio's capitals (B: "noktalama dışında, sözcüğü sözcüğüne aynı").
- **Eastwood groups:** 23, 2, 2, 2, 1, 1 = 31, each headline in exactly one group. All 31 headlines can be read on the page, so readers can check it.
- **C's yellow words:** all are absent from the other headline except "edildi" (C1).
- **Aydınlık red:** correct. data.json has no value for it; the built site data (14 December build) has lean 40, and left is below 45.

## How it was checked

- `review/check.cjs`: 4 designs at 390 and 1440 px, light and dark, stories closed and open. No sideways scroll, page errors, clamped text, small targets, skipped headings or invisible focus (first 40 Tab stops); no requests beyond the fonts. Lowest text contrast 6.29 (`review/probe.cjs`). No animation under reduced motion.
- `review/facts.cjs`: headlines, scores, times and side bars against the sources; longest pair gap 2.3 h. Its "not found" lines for C and D were read by hand: text runs together in C, and D's list shows no scores. None is an error.
- `review/probe.cjs`: in B, all 32 and 31 outlets are reachable by arrow key and no headline is cut.
- Finding sentences, totals and dates were compared with the source texts by reading.
- Size without logos: A 36, B 52, C 38 KB for the whole page; D 65 KB, of which 47 KB is content.
- Not checked: Safari, Firefox, real phones, a screen reader, 200% zoom, links.
