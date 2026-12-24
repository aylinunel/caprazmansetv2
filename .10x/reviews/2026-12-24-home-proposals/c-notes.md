# C · Günün sayfası
**Idea.** A front page where every story carries two headlines and hangs from a line showing who ran it: left, centre, right, and unplaced as an empty box.
**Order.** Date and scale, the motto as nameplate, topic counts, lead (minimum wage, 28 outlets, 8 minutes apart). Then the Van earthquake and the
most-covered story (15 of 32 outlets used the identical sentence), the "Katil" pair, eight smaller stories with the blind-spot feature, three findings, method.
The lead comes first because it is big news and shows the method in one look. "Bu haftanın olaylarını aç" is the one next step.
**The daily run must supply**
- Totals, topic counts, and per story: id, topic, outlet/headline counts, `bySide`, a pair at most 12 hours apart with times and scores.
- Words to mark. Here I chose them by hand; `build.py` rejects a marked word the other headline has. Only selected words are marked; the key says so.
- Lead rule used: most-covered story whose pair has a score gap of 10+ and at most 130 characters in total, so it fits the large size.
- Editor-written or templated lines: the lead's note and short label ("Asgari ücret"), and the sentence under 15/32 (needs Turkish suffix rules).
- Findings, blind-spot totals and examples from the analysis pages.
**A week without a good pair.** No near-twin: the dark band is left out and the grid closes up. No story passes the lead rule: drop the gap condition, then
the length condition (set at the second size). No identical-sentence count: that slot becomes a normal story. No pair within 12 hours: the story is not shown.
**Skills**
- design-elevation: function first, a 12-column grid, strong scale contrast, findings as titles, direct labels. Its Tailwind defaults gave way to the site tokens.
- design-systems: one story component in four sizes plus the lead; every colour, radius and type size is a token; one display size (`--fs-mast`).
- make-interfaces-feel-better: tabular numbers, balanced wrapping, whole story clickable, 44 px targets, press feedback, named transitions, no shadows on cards.
**Motion.** The yellow marker is drawn over the lead's differing words, 0.85 s in all. Reduced motion and dark theme get the finished state.
**Data caution.** The Konya collapse (28 outlets) is left out: Takvim's 23:57 headline was probably updated later. The daily run needs a check for that.
**Not checked.** Real readers, screen readers, Safari/Firefox, 200% text zoom, links (routes of the live site, dead in this file), other weeks' data.
