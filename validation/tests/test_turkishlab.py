import json
import tempfile
import unittest
from collections import Counter
from pathlib import Path

from validation.turkishlab.__main__ import gap, is_kurmanji, lemma_map, logodds, parliament, quote_kinds, run, tags
from validation.turkishlab.__main__ import tr_lower
from validation.turkishlab.kumap import build_map, ku_tags, match, matched

T = lambda s: tags(tr_lower(s))  # noqa: E731


class TagsTest(unittest.TestCase):
    def test_agency_and_evidentiality(self):
        self.assertIn("death:agentless", T("Kazada 3 kişi hayatını kaybetti"))
        self.assertIn("death:agent_named", T("Genç kadın eşi tarafından öldürüldü"))
        self.assertIn("death:sacred", T("Pençe bölgesinde 2 asker şehit oldu"))
        self.assertIn("evidential", T("Bakanın istifa edeceği iddia edildi"))
        self.assertNotIn("evidential", T("Merkez Bankası faizi sabit tuttu"))

    def test_grief_crosses_victim_and_frame_only_for_deaths(self):
        t = T("İnşaatta düşen işçi hayatını kaybetti: iş kazası")
        self.assertIn("grief:worker:agentless", t)
        self.assertIn("grief:worker:accident", t)
        self.assertFalse(any(f.startswith("grief:") for f in T("İşçiler zam istedi")))

    def test_scare_quote_is_own_voice_and_speech_is_reported(self):
        self.assertEqual(quote_kinds(tr_lower("Erzincan'da 22 kat 'daha ballı' ihale")), ["own"])
        self.assertEqual(quote_kinds(tr_lower("Balıkçılar 'vira bismillah' dedi")), ["reported"])
        self.assertEqual(quote_kinds(tr_lower("Bakan: 'Derhal uzaklaşın'")), ["reported"])

    def test_deference_needs_the_title_right_before_the_name_with_turkish_casing(self):
        self.assertIn("actor_titled:erdogan", T("Cumhurbaşkanı Erdoğan açıkladı"))
        self.assertIn("actor:erdogan", T("Erdoğan açıkladı"))
        self.assertNotIn("actor_titled:erdogan", T("Erdoğan açıkladı"))
        self.assertIn("actor_titled:imamoglu", T("İBB Başkanı Ekrem İmamoğlu ifade verdi"))

    def test_groups_and_threat_cues(self):
        self.assertEqual({f for f in T("Sınırda kaçak göçmen akını") if "group" in f},
                         {"group:migrants", "group_threat:migrants"})

    def test_kurmanji_is_told_apart_from_turkish(self):
        self.assertTrue(is_kurmanji(tr_lower("Tevî barana zêde li Gola Wanê zexta hişkesaliyê berdewam e")))
        self.assertFalse(is_kurmanji(tr_lower("Van Gölü'nde kuraklık sürüyor")))


class StatsTest(unittest.TestCase):
    def test_gap_counts_each_outlet_once_per_event(self):
        # right: one prolific outlet with 9 feature headlines and one outlet with 1 plain headline -> mean 0.5
        ev = [("right", "a", {"f"})] * 9 + [("right", "b", set()), ("left", "c", set())]
        self.assertEqual(gap([ev], "f")["right_minus_left"], 0.5)

    def test_gap_skips_events_without_both_blocs_or_without_the_feature(self):
        self.assertEqual(gap([[("right", "a", {"f"})], [("right", "a", set()), ("left", "b", set())]], "f")["events"], 0)

    def test_logodds_sign_follows_the_side_that_uses_a_word_more(self):
        a, b = Counter(darbe=3000, haber=5000), Counter(darbe=300, haber=5000, gol=2700)  # haber at the same rate (0.625) on both sides
        z = logodds(a, b, a + b)
        self.assertGreater(z["darbe"], 2)
        self.assertLess(abs(z["haber"]), 1)

    def test_lemma_map_takes_the_most_frequent_lemma(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d, "x.conllu").write_text("1\tŞehitler\tşehit\tNOUN\n1\tşehitler\tşehit\tNOUN\n", encoding="utf-8")
            self.assertEqual(lemma_map(Path(d))["şehitler"], "şehit")

    def test_parliament_is_skipped_without_data_and_scores_with_it(self):
        self.assertFalse(parliament(None, [], [])["run"])
        with tempfile.TemporaryDirectory() as d:
            Path(d, "a.txt").write_text("milli irade " * 10 + "ortak metin " * 5, encoding="utf-8")
            Path(d, "b.txt").write_text("hukuk devleti " * 10 + "ortak metin " * 5, encoding="utf-8")
            rows = [("right", "x", set())] * 300 + [("left", "y", set())] * 300
            texts = ["milli irade vurgusu"] * 300 + ["hukuk devleti çağrısı"] * 300
            res = parliament(Path(d), rows, texts)
            self.assertGreater(res["outlet_rate"]["x"]["a"], res["outlet_rate"]["x"]["b"])


filler = lambda p: [p + chr(97 + i // 26) + chr(97 + i % 26) + "x" for i in range(300)]  # noqa: E731  one unique word per line


class MatchedLanguagesTest(unittest.TestCase):
    KMAP = {"walî": "valil", "sêvan": "elmal", "bajar": "şehir", "teqîn": "patla"}  # tiny synthetic map

    def test_build_map_takes_the_top_stem_per_word_at_the_count_floor(self):
        ku = ["walî bajar", "walî dibêje", "walî hat", "walî çû", "walî ma", "bajar mezin"] + filler("k")
        tr = ["vali şehir", "vali söyledi", "vali geldi", "vali gitti", "vali kaldı", "şehir büyük"] + filler("t")
        m = build_map(ku, tr, min_count=5, min_dice=0.3)
        self.assertEqual(m["walî"], "vali")
        self.assertNotIn("bajar", m)  # seen twice: under the floor

    def test_match_needs_two_shared_words_jaccard_and_48_hours(self):
        tr = [("2026-10-01T10:00", "valilik elmalı şehir açıklaması", set()), ("2026-10-09T10:00", "valil elmal şehir", set())]
        ku = [("2026-10-01T12:00", "walî sêvan bajar")]
        self.assertEqual(len(match(ku, [("2026-10-01T10:00", "valil elmal şehir", {"death:agentless"})], self.KMAP)), 1)
        self.assertEqual(match(ku, tr[1:], self.KMAP), [])  # eight days apart
        self.assertEqual(match([("2026-10-01T12:00", "walî")], [("2026-10-01T10:00", "valil elmal", set())], self.KMAP), [])

    def test_matched_counts_kept_and_dropped_tags_and_writes_no_text(self):
        ku = [("2026-10-01T12:00", "walî sêvan bajar 3 kes hatin kuştin"), ("2026-10-02T12:00", "walî sêvan bajar 5 kes")]
        tr = [("2026-10-01T10:00", "valil elmal şehir 3 kişi hayatını kaybetti", {"death:agentless"}),
              ("2026-10-02T10:00", "valil elmal şehir 5 kişi öldü", {"death:agentless"})]
        res = matched(ku, tr, self.KMAP)
        self.assertEqual(res["matched_pairs"], 2)
        self.assertEqual((res["tags"]["death"]["turkish_n"], res["tags"]["death"]["kept"]), (2, 1))
        self.assertEqual(res["tags"]["death:agent_named"]["kurmanji_only"], 1)
        self.assertNotIn("kişi", json.dumps(res, ensure_ascii=False))

    def test_other_language_headlines_are_not_turkish_candidates(self):
        ku = [("2026-10-01T12:00", "walî sêvan bajar")]
        self.assertEqual(matched(ku, [("2026-10-01T10:00", "valil elmal šehir je došao", set())], self.KMAP)["matched_pairs"], 0)

    def test_kurmanji_tags(self):
        self.assertEqual(ku_tags("4 kesan jiyana xwe ji dest da"), {"death", "death:agentless"})
        self.assertIn("evidential", ku_tags("hat îdiakirin ku trump"))


class RunTest(unittest.TestCase):
    def core_and_packs(self):
        core = {"S": [{"s": "sol1", "lean": 10}, {"s": "sag1", "lean": 90}, {"s": "sag2", "lean": 90}],
                "FD": [{"s": "unused"}], "meta": {"packs": {"sources": ["sol1", "sag1", "sag2", "ajans"]}},
                "E": [{"a": ["1", "2", "3", "4", "5"]}]}
        packs = [{"i": ["1", "2", "3", "4", "5"], "s": [0, 1, 2, 2, 3],
                  "t": ["Cumhurbaşkanı Erdoğan’ın gizli toplantısı", "Erdoğan’ın gizli toplantısı",
                        "Erdoğan’ın gizli toplantısı", "Erdoğan’ın gizli toplantısı", "Serokomar Erdogan û hevdîtina li Enqereyê"]}]
        return core, packs

    def test_run_uses_pack_sources_drops_wire_copies_and_kurmanji_and_writes_no_headline(self):
        res = run(*self.core_and_packs())
        self.assertEqual(res["corpus"]["kurmanji_headlines"], 1)
        self.assertEqual(res["6_languages"]["kurmanji_by_outlet"], {"ajans": 1})
        self.assertEqual(res["corpus"]["wire_copies_dropped_in_events"], 2)
        self.assertEqual(res["8_deference"]["erdogan"]["titled_share"]["blocs"]["left"]["rate"], 1.0)
        self.assertNotIn("gizli toplantısı", json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    unittest.main()
