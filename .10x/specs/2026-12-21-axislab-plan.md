# axislab: a government–opposition score from each outlet's own wording (idea 10)

`python -m validation.axislab [--boun-dir DIR] [--boot N]` → `validation/reference/axislab.json` (aggregates and
single words only). Runs in about 35 s with the default 200 bootstrap draws.

## Design and why
- **Events:** only events where both blocs (`_bloc`: left < 45, right > 55) carried the story. Kurmanji headlines
  (`is_kurmanji`) and court notices (`is_notice_article`) are out. An identical headline inside an event is a wire
  copy and counts once.
- **Features:** `tr_lower` words of 3+ letters (the turkishlab `WORD` pattern; lemmas with `--boun-dir`), after
  removing SEO formulas (`son dakika`, `canlı izle`, `canlı yayın`, `izle`, `kimdir`, `nedir`, `ne zaman`, `nerede`,
  `hangi kanalda`, `şifresiz`). A word must be used by 5+ outlets, so no outlet is spotted by its own name.
- **Event fixed effect:** for each (event, outlet), the share of the outlet's headlines that use each word, minus
  the mean over the event's outlets. An outlet's profile is the mean of its centred rows; it needs 30+ events.
- **Model: supervised (design a).** Ridge regression of hand lean (0–100) on the profiles, penalty chosen by
  `RidgeCV` inside each fold. Chosen over the first principal component (design b) because the first component of
  word-use variation is likely house style (SEO, wire use, length), not politics, and nothing would make it pick the
  political direction; the supervised fit targets that direction directly and its score sits on the hand-lean
  scale. Its cost: it can only repeat the hand placements' view, so it is a way to extend them, not to test them.
- **Gate:** leave-one-outlet-out Spearman between the held-out score and hand lean on placed outlets. 95% interval:
  resample events with replacement, rebuild every profile, redo the whole held-out run (200 draws). `gate: pass`
  only when the point estimate is ≥ 0.8; only then are unplaced outlets given placements (fit on all placed
  outlets, interval from the same bootstrap).
- **Site:** only on a pass. `build.py` would add `D.AX` from the reference file and the Kurum page's "Diğer sayılar"
  would show one line for unplaced outlets. Not built, because the gate failed.

## Result (2026-12-21, public/data 8.2 build)
5,919 events, 9,506 words, 25 placed and 22 unplaced outlets with 30+ events.
**Held-out Spearman 0.497 (95% CI 0.306–0.626): gate fail.** No placements are written and the site is unchanged.
The words with the largest weights are mostly format words (`işte`, `maç`, `canlı`, `saat`, `kaçta`), so house style
still drives the axis. Clear misses: Milli Gazete (lean 72, score 42), Aydınlık (40 → 65), Sözcü (42 → 63).

## Not tried (would need a new, stated-in-advance design, not tuning against this gate)
- A longer SEO/format stop list, or political vocabulary only (actors, institutions, frames from turkishlab).
- Lemmas from UD Turkish-BOUN (`--boun-dir`), not downloaded in this run.
- Two axes: the hand lean mixes government–opposition with secular–religious and nationalist positions
  (Aydınlık, Sözcü, Milli Gazete are the misses), so one word axis may not match one lean number.
