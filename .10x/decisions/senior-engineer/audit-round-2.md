# UI audit, round 2 (2026-12-25)

Findings B1, B4, B6, B10 and B11 of `.10x/reviews/2026-12-24-ux-design-audit.md`, and its empty word rows.

- **B4.** Solved by PR 77: every outlet has a page and is in the picker. This round only adds a smoke check that the picker lists them all.
- **B10.** Release notes are linked from Yöntem › Veri, no longer from the home page. The version is PR 77's `SITE_VERSION`.
- **B11.** `saverNote()` stands beside each large download on the search page when the browser reports data saver.
- **B1.** `serviceEvent()` keeps guides (match times, applications, prices) off the home page only: half of an event's outlets, or a third plus the title.
  It caught 789 of 21,069 events. In 60 read by hand about 48 were plain guides and 5 arguable news. A match most outlets title "hangi kanalda" is dropped too.
- **B6.** `tellingWords()` picks the words on event cards: not what most of the event's outlets use, not in more than 0.5% of headlines, not in `MARK_WEAK`.
  The build stores the result in the event row (`x.df`), so it does not depend on the packs loaded. `compareHeads()` is unchanged: the event page, the home
  pairs and the review sample still use it, so a card and its event page can mark different words. An outlet without a telling word has no row.

**Left and right are not even, and why.** The outlet further right in a pair has 6.8% more marked words. Measured step by step (right / left): 1.049 for words that
differ at all, 1.104 without the event's common words, 1.115 after the frequency limit, 1.135 after `MARK_WEAK`. So most of it is in the headlines: the outlet
further left uses more of the wording the others share. The hand-written list adds about 2%. Measure again when changing that list.
