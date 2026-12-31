# ku_tr_map.json

Kurmanji word -> Turkish word stem (first 5 letters), 1,288 pairs, used by `validation/turkishlab/kumap.py` to pair
AA's Kurmanji headlines with its Turkish ones (measure `6_languages_matched`).

Derived from the Kurmanji-Turkish sentence pairs of **Bianet** (Ataman, D. 2018, "Bianet: A Parallel News Corpus in
Turkish, Kurdish and English", LREC MLP-Moment workshop; OPUS release v1, https://opus.nlpl.eu/Bianet/), which is
distributed under **CC BY-SA 4.0**. This map is an adaptation of it and is shared under the same licence, CC BY-SA 4.0
(https://creativecommons.org/licenses/by-sa/4.0/). It holds single words only, no sentences.

Rebuild: `build_map(ku_lines, tr_lines)` in `kumap.py` over `Bianet.ku-tr.ku` and `Bianet.ku-tr.tr` from OPUS
(moses format). Rule: Dice over sentence co-occurrence, Kurmanji word seen at least 5 times, Dice >= 0.3, words in more
than 5% of sentences left out as function words. Entries are noisy: a few are names, and some pair a word with a
neighbour. Matching only counts words, so a wrong entry costs a match, not a claim.

# municipalities.json

Municipalities won by CHP (`opposition`) or AK Parti (`ak`) on 31 March 2024, from Anadolu Agency's results as shown on
Mynet's province pages. Used by measure `13_party`. Names shared by municipalities of different sides are in `left_out`.

# municipality_changes.tsv

Every change of governing party found between the vote and 25 December 2026, one row per event, with date, mayor and
sources. `choices.py` gives a headline the side that governed on its day. Report, totals and gaps:
`docs/validation/mayor-party-changes-2024-2026.md`.

- `date_is`: `day`, `month` (day unknown) or `by` (happened on or before that date).
- `side_after`: `ak` or `opposition` (CHP and Yeni Parti) when the elected mayor moved there; `none` for an independent, a
  trustee, or an acting mayor from another party, because later headlines are often still about the elected mayor.
- `type` `belde`: listed for completeness, not used by the measure (its bare name can belong to a better known district).
- Moves from CHP to Yeni Parti: provinces and districts come mostly from Doğruluk Payı's maps of 20 November 2026, often with
  only a latest possible date (`by`); about 30 towns are missing. Both parties count as `opposition`, so this does not change the measure.

To add a move: add a row, then rerun `python -m validation.turkishlab.choices`.

# office_holders.json

Turkish office holders and their sex as recorded in Wikidata (CC0). Used by measure `11_women`, so that nobody's sex is
guessed from a first name. `left_out` names the rows removed and why.

`municipality_changes.tsv` is also published on the site (build key `MC`, Örüntüler › Hangi belediye el değiştirdi). When you refresh it, set
`changes_checked` in `municipalities.json` to the day the search was done.

## woman_job_topics.tsv
Headline id and what its story is about, for every headline that writes "kadın" before a listed job (measure `18_titles`):
`first` (first or only woman to do something), `crime` (attack, accident, crime or punishment), `support` (grant, training, meeting or
campaign), `other`, and `none` for a false match, where the woman and the job are two people. One AI read each story once on
31 December 2026; nobody has checked the labels. No headline text is stored. Headlines collected later count as `unread` until somebody adds them.
