import json
import unittest
from unittest import mock

from validation.turkishlab import choices as C
from validation.turkishlab import edits as X


def tags(text):
    return C.tags(C.tr_lower(text).replace("’", "'"))


class PartyTest(unittest.TestCase):
    def test_the_side_comes_from_the_list_and_the_label_must_sit_on_the_municipality(self):
        self.assertEqual(tags("Yahşihan Belediyesi'ne yolsuzluk operasyonu"), {"party:ak"})
        self.assertEqual(tags("AKP’li Yahşihan Belediyesi'ne operasyon"), {"party:ak", "party:named", "label:ak"})
        self.assertEqual(tags("CHP'li Bolu Belediyesi'ne soruşturma"), {"party:opposition", "party:named", "label:opposition"})
        self.assertNotIn("party:named", tags("Yeni Partili Tüzün'den Çukurova Belediyesi'ne düzenlenen operasyona tepki"))
        self.assertEqual(tags("CHP'li belediyeye operasyon"), {"label:opposition"})

    def test_no_side_for_unlisted_ambiguous_or_several_towns(self):
        for t in ("Belgrad belediye başkanı gözaltında", "Yenişehir Belediyesi'ne operasyon", "Bolu Belediyesi park açtı",
                  "Bolu Belediyesi ve Yahşihan Belediyesi'ne operasyon"):
            self.assertFalse({"party:ak", "party:opposition"} & tags(t), t)

    def test_no_municipality_is_on_both_sides_or_also_left_out(self):
        m = json.loads((C.DATA / "municipalities.json").read_text(encoding="utf-8"))
        out = {n for names in m["left_out"].values() for n in names}
        self.assertFalse(set(m["opposition"]) & set(m["ak"]))
        self.assertFalse(out & C.TOWNS.keys())


class EconomyTest(unittest.TestCase):
    def test_one_word_per_headline_the_harder_first(self):
        self.assertEqual(tags("Benzine zam geldi: fiyatlar arttı"), {"price", "price:zam"})
        self.assertEqual(tags("Köprü geçiş ücretleri arttı"), {"price", "price:rise"})
        self.assertEqual(tags("Elektrikte yeni tarife yürürlükte"), {"price", "price:soft"})

    def test_pay_cuts_and_world_markets_are_not_price_news(self):
        for t in ("Memur maaşına zam", "Benzinde indirim, fiyatlar güncellendi", "Brent petrol fiyatı yükseldi", "Elektriğe zam var mı?"):
            self.assertEqual(tags(t), set(), t)


class WomenTest(unittest.TestCase):
    def test_excuse_as_fact_or_as_reported(self):
        self.assertIn("excuse:stated", tags("Kıskançlık krizine giren adam eşini öldürdü"))
        self.assertIn("excuse:said", tags("Eşini öldüren zanlı: 'cinnet geçirdim'"))
        t = tags("Boşanma aşamasındaki eşini öldürdü")
        self.assertIn("leaving", t)
        self.assertNotIn("excuse", t)

    def test_a_woman_who_kills_is_not_a_femicide(self):
        self.assertNotIn("femicide", tags("Kocasını öldüren kadın tutuklandı"))

    def test_office_holders_speak_only_when_they_are_the_source(self):
        w, m = min(C.WOMEN - C.MEN), min(C.MEN - C.WOMEN)
        self.assertEqual(C.office_holders(f"{w}: bunu kabul etmiyoruz"), [(w, True)])
        self.assertEqual(C.office_holders(f"{m} iddiası gündemde"), [(m, False)])
        arts = {i: {"t": t, "bloc": "left"} for i, t in enumerate([f"{w}: hayır", f"{w} toplantıda", f"{m} açıkladı"])}
        v = C.voices(arts)
        self.assertEqual((v["women"]["named"], v["women"]["all"]["left"]["k"], v["women"]["without_top_person"]), (2, 1, {}))
        self.assertIsNone(C.voices({})["women"]["top_person_share"])


class EditsTest(unittest.TestCase):
    def test_kind(self):
        for old, new, want in (("Meclis bugün toplandı", "MECLİS bugün toplandı! - Site", "format"),
                               ("Bakan açıkalma yaptı bugün", "Bakan açıklama yaptı bugün", "typo"),
                               ("İzmir hava durumu 3 Eylül", "İzmir hava durumu 4 Ekim", "reused"),
                               ("Maç özeti burada", "Yeni telefon tanıtıldı", "reused"),
                               ("Kazada yaralılar var", "Kazada yaralılar var: 3 ölü", "update"),
                               ("Muhalefetten sert tepki geldi", "Muhalefetten bir tepki geldi", "reworded")):
            self.assertEqual(X.kind(old, new), want, (old, new))

    def test_direction_uses_first_and_last_title_and_small_outlets_are_not_shown(self):
        vers = {("a", "1"): ["Bakan plan sundu mecliste", "ara", "Bakan yeni plan sundu"], ("a", "2"): ["Aynı"]}
        with mock.patch.object(X, "loaded", side_effect=[[5.0], [2.0]]):
            s = X.section(vers, {"a": "left"})
        self.assertEqual((s["stories"], s["changed"], s["compared"], s["mean_change"]), (2, 1, 1, -3.0))
        self.assertEqual((s["softer"]["blocs"]["left"]["k"], s["softer"]["outlets"]), (1, {}))


class RunTest(unittest.TestCase):
    def test_a_corpus_without_any_matching_headline_still_reports(self):
        core = {"S": [{"s": "a", "lean": 20}], "E": [], "meta": {"packs": {"sources": ["a"]}}}
        pack = {"i": ["x"], "s": [0], "t": ["Hava bugün güzel"], "d": ["2026-09-01T10:00:00Z"]}
        r = C.run(core, [pack])
        self.assertEqual(r["corpus"]["turkish_headlines"], 1)
        self.assertNotIn("5_edits", r)

    def test_the_published_file_holds_no_name_and_no_headline(self):
        text = C.tr_lower(C.OUT.read_text(encoding="utf-8"))
        self.assertFalse([n for n in C.WOMEN | C.MEN if n in text])
        self.assertLess(max(map(len, json.loads(text)["5_edits"]["outlets"])), 20)


if __name__ == "__main__":
    unittest.main()
