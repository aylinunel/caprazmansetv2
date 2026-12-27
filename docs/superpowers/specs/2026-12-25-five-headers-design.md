# Five headers, one page format (2026-12-25)

Approved by the owner on 25 December 2026 after a working prototype. The look and the charts stay; the menu, the names and the page format change.

## Why
Örüntüler had seven sub-headers and Kurumlar four, with names that did not say how they relate. The same measure stood in two places
(loaded language, techniques, blind spots). At most five headers plus the method, at most four sub-headers each.

## Menu
| Header | Sub-headers (address) |
|---|---|
| Olaylar | Tüm olaylar `/olaylar`, Olay haritası `/anlati?t=olay`, Sezon haritası `/anlati?t=sezon`, Resmî ilanlar `/olaylar?t=ilan` |
| Gündem | Kör noktalar `/gundem?t=kor`, Ortak gündem `?t=ortak`, İlk verenler `?t=once` |
| Anlatım | Yüklü dil `/anlatim?t=yuklu`, Teknikler `?t=teknik`, Sözcük seçimi `?t=sozcuk`, Sorumlu tutulanlar `?t=sorumlu` |
| Siyaset | Partiler `/siyaset?t=parti`, Belediyeler `?t=belediye` |
| Kurumlar | Tüm kurumlar `/kurumlar`, Karşılaştırma `?t=karsilastir`, Güven ve sahiplik `?t=kayit` |
| Nasıl çalışır | the method, `/yontem` |

"Harita nasıl okunur?" is not in the menu; both maps link to it. Sözcük seçimi and Belediyeler appear only when the build has their data.

## Page format
Page question, one line under it, *Kısaca* (one row per finding: its question and a one-line answer), then the findings, numbered, each under its
question. An answer is computed from the same numbers as the finding, and a finding that asks for a guess keeps its answer back until the guess.
A click in *Kısaca* only scrolls; the address then opens at that finding.

## Merged duplicates
- `dil-yuklu` into `kurum-ortalama` (Yüklü dil). `kurum-yapilar` into `dil-yapilar` (Teknikler), with the chart by bloc.
- Blind spots: the list under Olaylar and the finding under Örüntüler are one page. The outlets that break their own bloc's blind spots became a finding.
- Both distance measures stay, under different questions: the same stories (Tüm kurumlar) and all measures (Karşılaştırma).

## Old addresses
`redirectRoute` in `logic.js` sends every former address straight to its final page, with the finding (`f=`) kept or renamed. One AI concept's page
stays at `/oruntu?q=yz&g=…&k=…`.

## Where the dataset analyses go
Rule: by the question answered; the dataset is named under *Nasıl ölçtük?*. Nothing is shown before its gate passes
(`validation/reference/turkishlab-gates.json`), and no empty page is added.

| Analysis | Place |
|---|---|
| Economy, excuses, women in politics, edits | Anlatım › Sözcük seçimi (on the site) |
| Party name in municipality news | Siyaset › Belediyeler (on the site) |
| Deaths without an agent; workers, soldiers, police | Anlatım › Sorumlu tutulanlar |
| Own words or quotes, group names, Kurdish and Turkish outlets | Anlatım › Sözcük seçimi |
| Titles before names across outlets, echo of parliament | Siyaset › Partiler |
| Rewriting of agency copy | Gündem, as a fourth sub-header "Ajans haberleri" |
| Silence, event by event | Gündem › Kör noktalar |
| Placement of unplaced outlets | Kurumlar › Karşılaştırma |
