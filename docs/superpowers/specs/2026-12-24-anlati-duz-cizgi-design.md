# Anlatı haritası: "Düz çizgi" (design K)

Approved by the owner on 2026-12-24 after three design rounds. Replaces the three-card Girne example (`#/anlati?t=nasil`) and the
"Anahtar bulgular" list (`#/anlati?t=sezon`).

**Idea.** Every outlet (or finding) is one line through four stages. The reader makes two separate choices: a line, and which stage is open.
Lines that give the same answer meet; a line breaks where the headline gives no answer.

| | 1 | 2 | 3 | 4 | Opens on |
|---|---|---|---|---|---|
| Example | Olgu | Sorular | Hikâye | Çözüm | stage 3, Sabah |
| Findings | Başlık | Yanıt | Sezon farkı | Haftalar | stage 1, the clearest finding with 10+ cases and an example |

**Rules**
- Colour shows placement only, always with words. A hollow dot means no placement. Nothing claims a cause or an intention.
- A week without events is a dotted gap, not a zero.
- Percentages come from the counts. Under 10 cases the text asks for caution.
- Example headlines (`findingEvidence` in `logic.js`) never come from accusation, arrest or health stories, never name different places,
  never pair identical texts, and stay under 130 characters. A finding without a usable pair says so and keeps its numbers.
- At most 14 findings: each needs a 44px row.
- Under 800px one stage fills the width and the chosen row stays under the finger.
- A table twin holds the same data and is the fallback when D3 does not load.
