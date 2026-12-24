# A · Tek kelime
**Idea.** One sentence printed by two outlets 4 minutes apart. It stays still; the one differing word lands in a gap left for it, and the score travels 18 → 84.
**Order.** 1 the word, the two scores, freshness, one filled button. 2 the week's 8 most covered stories as a plain list: one dot per outlet, open a row for its two
headlines. 3 one finding (232 blind spots) plus two short ones. 4 method and totals. 5 "Bütün olayları aç". The word comes first because it explains the site without an explanation.
**The daily run must supply.** `nearTwins` (id, outlet count, both outlets, times, scores, full headlines); `topStories` with `bySide` and a pair at most 12 h apart; totals; the
finding numbers. `build.py` checks the pair: exactly one differing word, at most 12 h, score gap at least 40 (closer scores would make the two buttons collide on a phone).
Stories come from data.json; totals, findings and the 1.017 line are typed into the template for this proposal.
**A week without a good pair.** Keep the latest pair that passes, with its own date (the line under the title already shows it). Never loosen the rule. Not built: `build.py`
stops instead. The 21 December Sabah pair is no substitute: it differs by a word and an exclamation mark.
**Skills**
- interaction-design: the scale is also the switch, so score, outlet and control are one object; every state is defined (before, after, pressed, focus, still, no JavaScript).
- web-animation-design: one motion, 0.7 s on arrival, 0.32 s on tap, none from the keyboard; transform and opacity only; the word enters ease-out, the score moves ease-in-out.
- ux-writing: "Fark tek sözcük." replaces an explanation; buttons say what opens; the agency-text note sits beside the comparison.
**Checked.** Sentence position identical in both states; 320–1440 px without sideways scroll, all rows open; targets 44 px; arrows, Tab, Enter; dark; reduced motion; no JavaScript.
**Not checked.** Real readers, a screen reader, Safari and Firefox, measured contrast ratios, slow font loading. Links point to real site routes but do nothing here.
**For the owner.** The opening word is "Katil", on a war story. It is the strongest and cleanest pair of the week, but it sets the tone of the first screen.
