# UI audit, round 1 (2026-12-24)

Findings A2, S3, A5, B2, A3, B5 and the polish list of `.10x/reviews/2026-12-24-ux-design-audit.md`. The owner chose these; the rest of the
audit's step 1 (S1, S2, A4, B7, B9, empty word rows) is not approved.

- **No placement is not the centre.** `lean(null)` returns `--none`; dots are hollow, bars and lines dashed. `noneKey()` adds "yerleşimsiz" to a
  legend only when the chart holds such an outlet. A hollow dot must not mean centre anywhere, so the dots on event cards (`.xspec`) are solid.
  Exceptions, by colour only: table-map row bars, the comparison panel, season-chart dots (hollow already means "other outlets" there).
- **Coverage bar.** The shares are of placed outlets only; `covBase()` says so under the bar and in its spoken name.
- **Focus.** `land()` runs once the real content is drawn: the h1 (or the chapter an address points to) after a page change, the same control after
  a tab, chip or redraw. `setRoute()` never moves focus; neither does the first load.
- **Olaylar.** The bare address is the last 7 days (`FEEDF.week`) and stays bare; the whole period is `?t=liste`; any address with parameters means
  what it did. A search or topic typed while the default week is the only filter searches the whole period.
- **Titles.** `storyLabel()` and `narrName()` no longer shorten. SVG labels may; their tooltip gives the full title.
- **Numbers.** Shown through `orN`, `dec`, `orPc`. `vzTable` formats numeric cells itself: pass a year as a string.

Noticed, not changed: S1 (Olay haritası slides sideways on phones); outlet links on topic pages are 22 px high; topic-page bars do not say
that unplaced outlets are left out; charts without a name on `#/kurumlar?t=kayit`, `#/oruntu?q=dil` and `#/anlati?t=olay`.
Not checked: a real phone, Safari, Firefox, a screen reader.
