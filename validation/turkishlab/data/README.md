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
Mynet's province pages, with known moves to AK Parti applied. Used by measure `13_party`. The list of moves is not complete:
press reports count 44 mayors who left CHP for AK Parti by September 2026 and only the ones named in the sources are here.
Names shared by municipalities of different sides, and those that changed side during the period, are in `left_out`.

# office_holders.json

Turkish office holders and their sex as recorded in Wikidata (CC0). Used by measure `11_women`, so that nobody's sex is
guessed from a first name. `left_out` names the rows removed and why.
