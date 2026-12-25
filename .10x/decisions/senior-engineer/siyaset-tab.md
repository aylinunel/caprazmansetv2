# Kurumlar › Siyaset (2026-12-25)

The owner asked for all political analyses under one subheader of Kurumlar.

- One tab, **Siyaset**, in place of Partiler, with the Liste/Harita chip switch: **Partiler** (unchanged) and **Belediyeler** (`&v=belediye`).
- Belediyeler holds the municipality tab moved from Örüntüler, and the word-choice finding "Soruşturulan belediyenin partisi yazılıyor mu?" (`szParty`,
  now `belediye-parti`), because both rest on the same dated list. The word-choice tab keeps four findings and links to it.
- Moved, not copied. `redirectRoute()` sends `?t=partiler`, `?q=belediye` (with `f`) and `sozcuk-parti` to the new addresses.
- The word-choice summary ("Kısaca") became rows that are links to their finding: question, answer in display type, the two compared shares as bars on
  one 0–100 % scale, and what is being compared. Bars grow on scroll (`MOTION_K.led`), figures never move. A row without counts keeps only its answer.
  "Not checked by hand" stays visible; only the meaning of "Aynı haberde de" folds away.
- Left in place: Kimi sorumlu tutuyor, Kim neyi haber yapıyor and the other word choices. They compare outlets on all news, not on politics.
