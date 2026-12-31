# How agreement will be measured

Fixed before anyone answers. This computes all of it (`DIR` is outside the repository):

    python -m validation.handpack score --a reviewer-A.xlsx --b reviewer-B.xlsx --key keep-private/key.json --out DIR

## Between the two reviewers
Only items both answered count. "unsure" and blank are left out and reported as a share.

| Part | Measure | Good enough | Where the bar comes from |
|---|---|---|---|
| 1 Cards | Krippendorff's alpha and % agreement, all cards and per card | alpha 0.67 or more, at least 30 items | `validation/answerkey/record.py` |
| 2 Blame, frame | Krippendorff's alpha and % agreement | alpha 0.67 or more | audit finding C5 (`reviews/audit-plan-full.md`) |
| 3 Wording | Cohen's kappa per measure | kappa 0.6 or more, at least 150 coded by both | `.10x/specs/2026-12-21-gate-plan.md` |

Per card there are 30 items in Block 1 and 45 with Block 2, so read a per-card figure as rough.
With Block 1 only there are 20 flagged items per card, and a card needs 18 of 20 to clear the 0.70 bound below.

## Then, the AI label against the two reviewers
Only items where both reviewers gave the same answer count.
- Part 1: precision per card = of the items the AI flagged, the share both call "yes", with a one-sided 95% lower
  bound. Also the number of unflagged items both call "yes" (possible misses; too few to give a recall figure).
  The repo's card gate asks for a lower bound of 0.70 (`validation/reference/gates.json`). It was agreed for
  non-blind reviews, so using it here is a proposal, not a settled rule.
- Part 2: AI against the agreed answer: % agreement and alpha, weighted back for the oversampling of blame.
  The AI's free-text frames are mapped to categories with the codebook, which is not approved yet. A frame with no
  mapping counts as "Diğer".
- Part 3: the repo's own command does this and can open the gate. The score script writes its input files:
  `python -m validation.turkishlab.handcheck agree --a DIR/m2-A.csv --b DIR/m2-B.csv --key DIR/m2-key.csv --record`
  (same for 3 and 5), then `handcheck gate`. Precision must be 0.8 or more.

## Disagreements
`DIR/disagreements.csv` lists them. Keep the first answers as they are. Agreement is always reported on the
first answers, never on answers changed after discussion.
If alpha or kappa is below the bar, rewrite the definition and recode NEW items.
