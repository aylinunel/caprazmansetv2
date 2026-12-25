import json
import unittest
from collections import Counter
from unittest import mock

from validation.turkishlab import choices as C
from validation.turkishlab import edits as X


def tags(text, day=None):
    return C.tags(C.tr_lower(text).replace("’", "'"), day)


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

    def test_a_headline_gets_the_side_that_governed_on_its_day(self):
        t = "Çiğli Belediyesi'ne operasyon"  # the mayor joined AK Parti on 29 September 2026
        for day, want in (("2026-09-28T23:00:00Z", {"party:opposition"}), ("2026-09-29T08:00:00Z", set()),
                          ("2026-09-30T00:00:00Z", {"party:ak"}), (None, set())):
            self.assertEqual(tags(t, day), want, day)
        self.assertEqual(tags("Bolu Belediyesi'ne operasyon"), {"party:opposition"})  # CHP to Yeni Parti stays opposition: no date needed

    def test_a_move_inside_the_same_side_changes_nothing_that_day(self):
        self.assertEqual(C.side("bakırköy", "2026-10-27"), "opposition")  # CHP to Yeni Parti

    def test_no_side_once_somebody_else_governs_for_the_arrested_mayor(self):
        t = "Üsküdar Belediyesi'ne operasyon"  # council vote of 8 September 2026
        self.assertEqual(tags(t, "2026-09-07"), {"party:opposition"})
        self.assertEqual(tags(t, "2026-10-01"), set())

    def test_a_small_town_does_not_change_its_namesake(self):
        self.assertEqual(C.side("yeşilova", "2026-10-01"), "opposition")  # Burdur; the move was Muş's Yeşilova
        self.assertIsNone(C.side("gölbaşı", "2026-10-01"))  # Ankara's and Adıyaman's differ

    def test_every_change_has_a_source_a_date_and_a_known_side(self):
        for r in C.CHANGES:
            self.assertRegex(r["date"], r"^202[4-6]-\d\d(-\d\d)?$", r)
            self.assertIn(r["date_is"], ("day", "month", "by"), r)
            self.assertIn(r["side_after"], ("ak", "opposition", "none"), r)
            self.assertTrue(r["sources"].startswith("http"), r)
            self.assertIn(r["type"], ("metropolitan", "province", "district", "belde"), r)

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

    def test_the_change_list_still_supports_the_municipality_tab(self):
        """site/js/v7/belediye.js writes these directions as fixed text."""
        ak = [r for r in C.CHANGES if r["to_party"] == "AK Parti"]

        def chp(rows):
            return sum(r["elected_as"] == "CHP" for r in rows) / len(rows)

        self.assertLess(chp([r for r in ak if r["date"] < "2025-08-14"]), 0.2)  # "İlk dalga küçük partilerden"
        self.assertGreater(chp([r for r in ak if r["date"] >= "2025-08-14"]), 0.5)  # "ikincisi CHP’den"
        won, rest = (Counter(r["province"] for r in ak if (r["elected_as"] == "CHP") == side) for side in (True, False))

        def top5(c):
            return sum(n for _, n in c.most_common(5)) / sum(c.values())

        self.assertGreater(top5(won), top5(rest))  # "CHP’den geçenler birkaç ilde yoğunlaşıyor"
        self.assertLess(len(won), len(rest))  # "ötekiler daha çok ile dağılıyor"
        yrp = [r for r in C.CHANGES if r["elected_as"] == "YRP"]
        self.assertGreater(sum(r["to_party"] == "AK Parti" for r in yrp) / len(yrp), 0.9)  # "neredeyse tamamı"
        last = {(r["province"], r["municipality"], r["type"]): r for r in C.CHANGES}.values()
        chp_won = Counter(r["to_party"] for r in last if r["elected_as"] == "CHP")
        self.assertEqual([p for p, _ in chp_won.most_common(3)], ["Yeni Parti", "AK Parti", "independent"])  # "en kalın bant"
        yeni = [r for r in last if r["to_party"] == "Yeni Parti"]
        self.assertLess(sum(r["type"] == "belde" for r in yeni), 50)  # "Eksik kalanlar çoğunlukla küçük beldeler"
        self.assertFalse([r for r in C.CHANGES if r["to_party"] == "Yeni Parti" and r["date"] < "2026-07"])  # founded 24 July 2026
        moves = Counter((r["province"], r["municipality"], r["type"], r["to_party"], r["date"]) for r in C.CHANGES)
        self.assertEqual(max(moves.values()), 1)  # no move listed twice
        self.assertEqual(sum(r["kind"] == "joined" for r in ak), 117)  # "Evrensel’in … 117 sayısıyla aynı"
        for r in C.CHANGES:  # the wording of beHow() and the links of beLinks()
            self.assertIn(r["kind"], ("joined", "left", "trustee", "council", "court"))
            self.assertTrue(r["kind"] != "left" or r["to_party"] == "independent", r)
            self.assertTrue(r["kind"] in ("left", "trustee") or r["to_party"] in ("AK Parti", "Yeni Parti", "CHP", "MHP"), r)
            self.assertTrue(r["sources"] and all(u.startswith(("https://", "http://")) for u in r["sources"].split()), r)

    def test_committed_numbers_still_support_the_sentences_on_the_page(self):
        """site/js/v7/sozcuk.js writes these directions as fixed text; a refresh that breaks one must fail here."""
        d = json.loads(C.OUT.read_text(encoding="utf-8"))

        def rate(b, side):
            return b["blocs"][side]["rate"]

        def pooled(blocs):
            return sum(b["k"] for b in blocs.values()) / sum(b["n"] for b in blocs.values())

        party, eco, excuse, women, edits = (d[k] for k in ("13_party", "15_economy", "9_excuse", "11_women", "5_edits"))
        self.assertGreater(rate(party["ak"], "left"), 0.2)  # "solda sık"
        self.assertLess(rate(party["ak"], "right"), 0.05)  # "sağda neredeyse hiç"
        self.assertLess(max(rate(party["opposition"], s) for s in ("left", "right")), 0.05)  # "iki tarafta da seyrek"
        for m in ("price", "zam"):  # "solda daha sık", "daha çok zam"
            self.assertGreater(rate(eco[m], "left"), rate(eco[m], "right"), m)
        self.assertGreater(pooled(excuse["stated"]["blocs"]), pooled(excuse["excuse"]["blocs"]) / 2)  # "çoğu kimseye dayandırmıyor"
        self.assertLess(abs(rate(excuse["excuse"], "left") - rate(excuse["excuse"], "right")), 0.03)  # "ikisinin oranı neredeyse aynı"
        lo, hi = excuse["excuse"]["within_event"]["ci95"]
        self.assertTrue(lo <= 0 <= hi)  # "ortak olayda da fark saptanmadı"
        for cut in ("all", "without_top_person"):  # "erkekten daha seyrek"
            v = women["speaks_when_named"]
            self.assertLess(pooled(v["women"][cut]), pooled(v["men"][cut]), cut)
        self.assertLess(edits["compared"] / edits["stories"], 0.05)  # "sözü değişen az"
        self.assertLess(abs(pooled(edits["harder"]["blocs"]) - pooled(edits["softer"]["blocs"])), 0.05)  # "neredeyse aynı sayıda"
        self.assertLess(edits["mean_change_ci95"][1], 0)  # "çok küçük bir yumuşama"


if __name__ == "__main__":
    unittest.main()
