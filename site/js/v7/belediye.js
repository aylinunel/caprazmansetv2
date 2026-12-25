/* Kurumlar › Siyaset › Belediyeler: the municipalities whose government changed after 31 March 2024, from D.MC
   (validation/turkishlab/data/municipality_changes.tsv). The view exists only when the build carries D.MC.
   Counts are computed here; validation/tests/test_choices.py fails when a refreshed list stops supporting the fixed wording. */
var BE_AK = "AK Parti", BE_COAST = ["İstanbul", "Antalya", "İzmir", "Aydın", "Tekirdağ"], BE_PICK = "all";
var BE_TYPE = { district: "ilçe", belde: "belde", metropolitan: "büyükşehir", province: "il merkezi" };
if (D.MC) OR_PAGES.belediye = ["Hangi belediye el değiştirdi", "31 Mart 2024 seçiminden sonra hangi belediyelerin yönetimi değişti? Soruşturma haberleri belediyenin partisini yazıyor mu?"];
function beParty(p) { return { independent: "Bağımsız", trustee: "Kayyum", "": "Kayıtta yok" }[p] || p; }
/* The colours news outlets use for the parties (docs/validation/party-colours-2026.md). A party without one of its own is grey. */
var BE_COL = { "CHP": "chp", "YRP": "yrp", "İYİ": "iyi", "DEM": "dem", "AK Parti": "ak", "Yeni Parti": "yeni", "MHP": "mhp", trustee: "kay" };
var BE_WON = ["CHP", "YRP", "İYİ", "DEM", ""];
function beCol(p) { return "var(--be-" + (BE_COL[p] || "oth") + ")"; }
function beWon(r) { var i = BE_WON.indexOf(r.elected_as); return i < 0 ? 4 : i; }
function beName(r) { return r.municipality.split(" ").map(function (w) { return w.charAt(0).toLocaleUpperCase("tr") + w.slice(1); }).join(" "); }
function bePlace(r) { var n = beName(r); return n === r.province ? n : n + " (" + r.province + ")"; }
function beDate(r) { var p = r.date.split("-"); return (r.date_is === "by" ? "en geç " : "") + (p[2] ? +p[2] + " " : "") + V3MONTH[+p[1] - 1] + " " + p[0]; }
function beHow(r) {
  if (r.kind === "trustee") return "kayyum atandı";
  if (r.kind === "left") return r.from_party + "’den ayrıldı, bağımsız";
  return { joined: "", council: "meclis oylamasıyla ", court: "mahkeme kararıyla " }[r.kind] + r.to_party + "’ye " + (r.kind === "joined" ? "katıldı" : "geçti");
}
function beCount(rows, key) { var m = {}; rows.forEach(function (r) { var k = key(r); m[k] = (m[k] || 0) + 1; }); return m; }
function beTop(m, n) { return Object.keys(m).sort(function (a, b) { return m[b] - m[a] || a.localeCompare(b, "tr"); }).slice(0, n); }
function beKey() { return vzKey(BE_WON.map(function (p) { return { t: p === "YRP" ? "YRP (Yeniden Refah)" : p || "Öteki partiler ve bağımsızlar", c: beCol(p) }; })); }

/* ------------------------------------------------------------------ findings */
function beTime() {
  var F = muniFacts(D.MC.rows), M = {};
  F.ak.forEach(function (r) { var k = r.date.slice(0, 7), g = M[k] = M[k] || [0, 0, 0, 0, 0]; g[beWon(r)]++; });
  return { id: "belediye-zaman",
    claim: "31 Mart 2024’ten bu yana <b>" + orN(F.ak.length) + "</b> belediye AK Parti’ye geçti. İlk dalga küçük partilerden, ikincisi CHP’den geldi: 14 Ağustos 2025’ten önce geçen <b>" + orN(F.early.n) + "</b> belediyenin <b>" + orNS(F.early.chp, "i") +
      "</b> CHP kazanmıştı, sonraki <b>" + orN(F.late.n) + "</b> belediyenin <b>" + orNS(F.late.chp, "i") + "</b>.",
    viz: beKey() + aiBox("be-time", "AK Parti’ye geçen belediyeler aylara göre; renk 2024 seçimini kazanan parti. Aynı veri tabloda"),
    read: "Her nokta bir belediye, yeri AK Parti’ye geçtiği ay, rengi 2024’te kazanan parti. Sütunlar toplu törenler yüzünden yükseliyor: " + orN(F.ak.length) + " geçişin " + orNS(F.big.n) + " yalnız " + orN(F.big.days) + " günde oldu.",
    means: "Grafik geçişlerin zamanını gösterir, nedenini göstermez. 14 Ağustos, AK Parti’nin kuruluş yıl dönümüdür; toplu katılımların bir bölümü o güne denk geliyor.",
    table: vzTable(["Ay", "CHP kazanmıştı", "YRP", "İYİ", "DEM", "Öteki", "Toplam"], Object.keys(M).sort().map(function (k) { var g = M[k]; return [V3MONTH[+k.slice(5) - 1] + " " + k.slice(0, 4)].concat(g, g.reduce(function (a, b) { return a + b; })); })),
    how: beHowTo(["Sayı belediyedir, başkan değil: " + orN(F.joined) + " başkan AK Parti’ye katıldı, " + orN(F.ak.length - F.joined) + " yerde ise seçilen başkan parti değiştirmeden yönetim belediye meclisi oylaması ya da mahkeme kararıyla AK Parti’ye geçti."]) };
}
function beFlowRows() { return muniFacts(D.MC.rows).last; }
function beFlow() {
  var L = beFlowRows(), to = function (e, t) { return L.filter(function (r) { return r.elected_as === e && (!t || r.to_party === t); }).length; }, seen = {};
  L.forEach(function (r) { var k = r.elected_as + "|" + r.to_party; seen[k] = (seen[k] || 0) + 1; });
  var yeni = L.filter(function (r) { return r.to_party === "Yeni Parti"; });
  return { id: "belediye-akis",
    claim: "CHP’nin kazanıp sonra el değiştiren <b>" + orN(to("CHP")) + "</b> belediyenin <b>" + orNS(to("CHP", "Yeni Parti")) + "</b> Yeni Parti’ye, <b>" + orNS(to("CHP", BE_AK)) + "</b> AK Parti’ye geçti, <b>" + orNS(to("CHP", "independent")) +
      "</b> bağımsız kaldı. Listedeki YRP belediyelerinin ise neredeyse tamamı AK Parti’ye geçti (<b>" + orN(to("YRP")) + "</b> belediyenin <b>" + orNS(to("YRP", BE_AK)) + "</b>).",
    viz: aiBox("be-flow", "2024’te kazanan partiden son kayıtlı değişikliğe akış, " + L.length + " belediye. Aynı veri tabloda"),
    read: "Solda 2024’te kazanan, sağda belediyenin son kayıtlı değişikliği var; bant kalınlaştıkça belediye sayısı artar. Bant, belediyeyi 2024’te kazanan partinin renginde. Hiç değişmeyen belediyeler grafikte yok.",
    means: "Yeni Parti, Temmuz 2026’da CHP’den ayrılanların kurduğu partidir; bu yüzden en kalın bant bir seçim sonucunu değil, bir parti bölünmesini gösterir. <b>Eksik kalanlar çoğunlukla küçük beldeler:</b> Elips Haber 4 Aralık 2026’da 242 belediye başkanının Yeni Parti’ye katıldığını yazdı, burada " + orN(yeni.length) + " belediye var ve yalnız " + orNS(yeni.filter(function (r) { return r.type === "belde"; }).length) + " belde.",
    table: vzTable(["2024’te kazanan", "Son değişiklik", "Belediye"], beTop(seen, 99).map(function (k) { var p = k.split("|"); return [beParty(p[0]), beParty(p[1]), seen[k]]; })),
    how: beHowTo(["Bir belediyede birden çok değişiklik olduysa sonuncusu sayılır."]) };
}
function beMapRows() { return muniFacts(D.MC.rows).ak.filter(function (r) { return BE_PICK === "all" || (BE_PICK === "chp") === (r.elected_as === "CHP"); }); }
function beMap() {
  var ak = muniFacts(D.MC.rows).ak, chp = ak.filter(function (r) { return r.elected_as === "CHP"; }), oth = ak.filter(function (r) { return r.elected_as !== "CHP"; });
  var il = function (r) { return r.province; }, C = beCount(chp, il), O = beCount(oth, il), A = beCount(ak, il), top = beTop(O, 3);
  var coast = BE_COAST.reduce(function (n, p) { return n + (C[p] || 0); }, 0);
  BE_PICK = "all";
  var chip = function (v, t) { return '<button type="button" class="chip" data-be="' + v + '" aria-pressed="' + (v === BE_PICK) + '">' + t + "</button>"; };
  return { id: "belediye-harita",
    claim: "CHP’den AK Parti’ye geçen <b>" + orN(chp.length) + "</b> belediyenin <b>" + orNS(coast) + "</b> beş kıyı ilinde: İstanbul, Antalya, İzmir, Aydın ve Tekirdağ. Öteki partilerden geçenler en çok " + top.map(function (p) { return esc(p) + " (<b>" + O[p] + "</b>)"; }).join(", ").replace(/, ([^,]*)$/, " ve $1") + " illerinde.",
    viz: '<div class="be-chips" role="group" aria-label="Haritada sayılan belediyeler">' + chip("all", "Tümü, " + ak.length) + chip("chp", "CHP’den, " + chp.length) + chip("rest", "Ötekilerden, " + oth.length) + "</div>" +
      aiBox("be-map", "AK Parti’ye geçen belediyeler illere göre harita. Aynı veri tabloda") + vzKey(BE_BINS.map(function (b) { return { t: b[1], c: b[2] }; })),
    read: "Renk ne kadar güçlüyse ilde AK Parti’ye geçen belediye o kadar çok. Harita yer sayar, nüfus saymaz: küçük bir belde ile bir büyükşehir aynı ağırlıkta.",
    means: "Tek tek haberlerde ayrı ayrı görünen geçişler haritada bir araya geliyor: CHP’den geçenler birkaç ilde yoğunlaşıyor, ötekiler daha çok ile dağılıyor. Düğmelerle ikisini ayrı ayrı görebilirsiniz.",
    table: vzTable(["İl", "CHP’den", "Ötekilerden", "Toplam"], beTop(A, 99).map(function (p) { return [p, C[p] || 0, O[p] || 0, A[p]]; })),
    how: beHowTo(["İl sınırları Natural Earth verisinden, küçük bir harita için sadeleştirildi."]) };
}
var BE_BINS = [[0, "yok", "var(--sunk)"], [1, "1", "var(--seq1)"], [2, "2–3", "var(--seq2)"], [4, "4–6", "var(--seq3)"], [7, "7 ve üstü", "var(--seq4)"]];
/* Only web addresses become links. */
function beLinks(s) {
  return s.split(/\s+/).filter(function (u) { return /^https?:\/\//.test(u); }).map(function (u) { return '<a class="lnk" href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u.split("/")[2].replace(/^www\./, "")) + "</a>"; }).join(", ");
}
function beRowsHtml(q, all) {
  var hit = matchWords(q || ""), rows = D.MC.rows.slice().reverse().filter(function (r) { return !q || hit(trFold([r.municipality, r.province, r.mayor, beParty(r.elected_as), beHow(r)].join(" "))); }), sh = all ? rows : rows.slice(0, 10);
  if (!rows.length) return '<p class="or-hint" role="status">Eşleşen belediye yok. Adın bir bölümünü yazmayı deneyin.</p>';
  return '<p class="sz-cap" role="status">' + orN(rows.length) + " değişiklik" + (sh.length < rows.length ? ", en yeni " + sh.length + " gösteriliyor" : "") + '</p><div class="scroller"><table class="v7-dt be-t"><thead><tr>' +
    ["Belediye", "Tarih", "2024’te kazanan", "Değişiklik", "Başkan", "Kaynak"].map(function (h) { return '<th scope="col">' + h + "</th>"; }).join("") + "</tr></thead><tbody>" + sh.map(function (r) {
      return '<tr><th scope="row">' + esc(bePlace(r)) + "</th><td>" + beDate(r) + "</td><td>" + esc(beParty(r.elected_as)) + "</td><td>" + esc(beHow(r)) + (r.confidence === "medium" ? " <small>(daha az kesin)</small>" : "") + "</td><td>" + esc(r.mayor) + (r.acting ? " (vekil)" : "") + "</td><td>" + beLinks(r.sources) + "</td></tr>";
    }).join("") + "</tbody></table></div>" + (sh.length < rows.length ? '<p class="be-more"><button type="button" class="chip" data-be-all>' + orN(rows.length) + " değişikliğin tümünü göster</button></p>" : "");
}
function beList() {
  var R = D.MC.rows, med = R.filter(function (r) { return r.confidence === "medium"; }).length;
  return { id: "belediye-liste",
    claim: "Listede <b>" + orN(R.length) + "</b> değişiklik var; her birinin tarihi ve kaynağı yazılı. Günü bilinmeyenlerde “en geç” ile başlayan son tarih var.",
    viz: '<div class="ctl"><input type="search" id="be-q" placeholder="Belediye, il ya da başkan ara…" aria-label="Belediye, il ya da başkan ara" autocomplete="off"></div><div id="be-rows">' + beRowsHtml("") + "</div>",
    read: "Bu liste, <a class=\"lnk\" href=\"#/kurumlar?t=siyaset&v=belediye&f=belediye-parti\">soruşturma başlıklarında partinin adı yazılıyor mu</a> sorusunun dayanağıdır: her başlık, yayımlandığı gün belediyeyi yöneten tarafa yazılır.",
    means: orN(med) + " kayıt daha az kesin: çoğu Yeni Parti’ye geçiş ve tek bir listeye, Doğruluk Payı’nın 20 Kasım 2026 tarihli belediye haritasına dayanıyor; bir bölümü ise yalnız bir başlığa. Küçük beldeler eksik olabilir. Haber listeleri çoğunlukla AK Parti’ye geçişleri izlediği için öteki partiler arasındaki geçişler de eksik sayılmış olabilir.",
    how: beHowTo(["Kayıtlar haberlerden ve partilerin duyurularından tek tek derlendi. AK Parti’ye katılan başkanların toplamı, Evrensel’in 19 Kasım 2026’da yayımladığı 117 sayısıyla aynı."]) };
}
function beHowTo(lines) {
  return orHow(lines.concat(["2024’te kazanan: 31 Mart 2024 seçim sonucu (Anadolu Ajansı verisi, Mynet). Değişiklikler " + beDate({ date: D.MC.checked }) + " tarihine kadar tarandı; liste kendiliğinden güncellenmez.", "Parti renkleri haber sitelerinin seçim sayfalarındaki renklere göre seçildi, okunabilirlik için tonları ayarlandı. YRP’nin yerleşik bir rengi yok: siteler kırmızı, turkuaz ve gri kullanıyor; burada CHP ile karışmasın diye yeşil."]), "sinir");
}
/* The questions with a short answer each, as on the word-choice tab (szIntro). */
function beIntro() {
  var F = muniFacts(D.MC.rows), won = function (p) { return F.last.filter(function (r) { return r.elected_as === p; }).length; };
  var P = D.HC && szParty();
  return "<section>" + pHead("Kısaca", P ? "Beş soru, beş kısa yanıt" : "Dört soru, dört kısa yanıt") + '<ol class="sz-sum">' + [
    ["zaman", "Ne zaman geçtiler?", "AK Parti’ye " + F.ak.length + " geçişin " + orNS(F.big.n) + " yalnız " + F.big.days + " günde."],
    ["akis", "Kimden kime geçtiler?", "En çok CHP’nin (" + won("CHP") + ") ve YRP’nin (" + won("YRP") + ") kazandığı belediyeler el değiştirdi."],
    ["harita", "Nerede geçtiler?", "AK Parti’ye geçiş " + Object.keys(beCount(F.ak, function (r) { return r.province; })).length + " ilde görüldü."],
    ["liste", "Hangi belediyeler, hangi kaynakla?", D.MC.rows.length + " değişikliğin tümü aranabilir."]
  ].concat(P ? [["parti", P.q, P.a]] : []).map(function (x) { return '<li><span><a class="lnk" href="#/kurumlar?t=siyaset&v=belediye&f=belediye-' + x[0] + '">' + x[1] + "</a></span><span>" + x[2] + "</span></li>"; }).join("") + "</ol>" +
    (P && !(D.WG && D.WG.measures[SZ_GATE.party] || {}).public ? '<p class="sz-cap">Son yanıt henüz elle denetlenmedi: sayılar ham sayımdır, kesin bulgu değildir (<a class="lnk" href="#/yontem?s=sinir">yayın koşulları</a>).</p>' : "") + "</section>";
}
function orBelediye() { return orPage("belediye", [beTime(), beFlow(), beMap(), beList(), D.HC && szParty()], [], siSwitch("belediye") + beIntro()); }

/* ------------------------------------------------------------------ charts (drawn by aiMount, aiimza.js) */
function beSvg(box, H) {
  var W = Math.max(300, Math.min(1100, box.clientWidth || 720)), h = H(W), s = d3.create("svg").attr("viewBox", [0, 0, W, h]).attr("class", "ai-svg");
  box.append(s.node()); return { s: s, W: W, H: h };
}
AI_DRAW["be-time"] = function (box) {
  var ak = muniFacts(D.MC.rows).ak;
  var last = D.MC.checked.slice(0, 7), months = d3.utcMonths(new Date("2024-04-01"), new Date(last + "-02")).map(function (d) { return d.toISOString().slice(0, 7); });
  var by = d3.group(ak, function (r) { return r.date.slice(0, 7); }), most = d3.max(Array.from(by.values()), function (v) { return v.length; }), c;
  var g = beSvg(box, function (W) { c = Math.min(W / months.length, 22); return most * c + 66; }), s = g.s, base = g.H - 40, x = d3.scaleBand(months, [0, g.W]);
  s.append("line").attr("x2", g.W).attr("y1", base).attr("y2", base).style("stroke", "var(--ink2)");
  months.forEach(function (m) {
    var q = +m.slice(5), year = q === 1 || m === months[0]; if (q % 3 !== 1) return;
    s.append("line").attr("x1", x(m)).attr("x2", x(m)).attr("y1", base).attr("y2", base + (year ? 34 : 6)).style("stroke", "var(--line2)");
    if (g.W > 640) s.append("text").attr("class", "ai-axt").attr("x", x(m) + 5).attr("y", base + 16).text(V3MONTH[q - 1]);
    if (year) s.append("text").attr("class", "ai-sv").attr("x", x(m) + 5).attr("y", base + 33).text(m.slice(0, 4));
  });
  by.forEach(function (v, m) {
    s.append("g").selectAll("circle").data(d3.sort(v, beWon)).join("circle").attr("cx", x(m) + x.bandwidth() / 2).attr("cy", function (r, i) { return base - c * (i + .5) - 1; }).attr("r", Math.max(3.4, c / 2 - 1.2)).style("fill", function (r) { return beCol(r.elected_as); })
      .attr("data-tip", function (r) { return "<span class='k'>" + esc(bePlace(r)) + " · " + BE_TYPE[r.type] + "</span>" + beDate(r) + "<br>2024’te kazanan: " + esc(beParty(r.elected_as)) + "<br>" + esc(r.mayor) + (r.acting ? " (vekil)" : "") + ": " + esc(beHow(r)); });
    if (v.length === most) s.append("text").attr("class", "ai-lab").attr("x", x(m) + x.bandwidth()).attr("y", base - c * most - 8).attr("text-anchor", x(m) > g.W / 2 ? "end" : "start").text(V3MONTH[+m.slice(5) - 1] + " " + m.slice(0, 4) + ": " + most);
  });
};
AI_DRAW["be-flow"] = function (box) {
  var L = beFlowRows(), A = ["CHP", "YRP", "İYİ", "DEM", "independent", BE_AK], B = ["Yeni Parti", BE_AK, "independent", "trustee", "CHP", "MHP"];
  var from = function (r) { return !r.elected_as ? "" : A.indexOf(r.elected_as) >= 0 ? r.elected_as : "Öteki"; }, AA = A.concat(["Öteki", ""]);
  var g = beSvg(box, function () { return 540; }), s = g.s, m = g.W < 560 ? 104 : 140, gap = 17, top = 30, k = (g.H - top - 8 - gap * (AA.length - 1)) / L.length;
  var side = function (names, key) { var y = top; return new Map(names.map(function (n) { var c = L.filter(function (r) { return key(r) === n; }).length, o = { n: n, c: c, y: y, at: y }; y += c * k + gap; return [n, o]; })); };
  var a = side(AA, from), b = side(B, function (r) { return r.to_party; });
  s.append("text").attr("class", "ai-axt").attr("x", m).attr("y", 14).attr("text-anchor", "end").text(g.W < 560 ? "2024" : "2024’te kazanan"); s.append("text").attr("class", "ai-axt").attr("x", g.W - m).attr("y", 14).text(g.W < 560 ? "Son" : "Son değişiklik");
  a.forEach(function (p) { b.forEach(function (q) {
    var v = L.filter(function (r) { return from(r) === p.n && r.to_party === q.n; }), w = v.length * k; if (!v.length) return;
    s.append("path").attr("d", d3.linkHorizontal()({ source: [m + 10, p.at + w / 2], target: [g.W - m - 10, q.at + w / 2] })).style("fill", "none").style("stroke", beCol(p.n)).attr("stroke-opacity", .6).attr("stroke-width", Math.max(2, w))
      .attr("data-tip", "<span class='k'>" + esc(beParty(p.n)) + " → " + esc(beParty(q.n)) + "</span>" + v.length + " belediye<br>" + esc(v.slice(0, 8).map(beName).join(", ")) + (v.length > 8 ? " ve " + (v.length - 8) + " belediye daha" : ""));
    p.at += w; q.at += w;
  }); });
  [[a, m, "end", -8], [b, g.W - m - 10, "start", 18]].forEach(function (e) { e[0].forEach(function (n) {
    if (!n.c) return;
    s.append("rect").attr("x", e[1]).attr("y", n.y).attr("width", 10).attr("height", Math.max(2, n.c * k)).style("fill", beCol(n.n));
    var t = s.append("text").attr("class", "ai-lab").attr("x", e[1] + e[3]).attr("y", n.y + n.c * k / 2 + 4).attr("text-anchor", e[2]); t.append("tspan").text(beParty(n.n) + " "); t.append("tspan").attr("font-weight", 700).text(n.c);
  }); });
};
AI_DRAW["be-map"] = function (box) {
  var by = d3.group(beMapRows(), function (r) { return r.province; }), n = function (p) { return (by.get(p) || []).length; }, col = d3.scaleThreshold([1, 2, 4, 7], BE_BINS.map(function (b) { return b[2]; }));
  var g = beSvg(box, function (W) { return W * ILLER_H / 1000; }), z = g.W / 1000, names = Object.keys(ILLER);
  g.s.append("g").attr("transform", "scale(" + z + ")").selectAll("path").data(names).join("path").attr("d", function (p) { return ILLER[p][0]; }).attr("class", "be-il").style("fill", function (p) { return col(n(p)); })
    .attr("data-tip", function (p) { return "<span class='k'>" + esc(p) + ": " + (n(p) || "yok") + "</span>" + esc((by.get(p) || []).map(function (r) { return beName(r) + " (" + beParty(r.elected_as) + ")"; }).join(", ")); });
  if (g.W > 640) g.s.append("g").attr("class", "be-lab").selectAll("text").data(names.filter(function (p) { return n(p) >= 4; })).join("text").attr("class", "ai-lab").attr("x", function (p) { return ILLER[p][1] * z; }).attr("y", function (p) { return ILLER[p][2] * z + 4; }).attr("text-anchor", "middle").text(function (p) { return p + " " + n(p); });
};
function beWire(root) {
  if (root._be) return; root._be = 1;
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-be],[data-be-all]"); if (!b) return;
    if (b.hasAttribute("data-be-all")) { document.getElementById("be-rows").innerHTML = beRowsHtml(document.getElementById("be-q").value.trim(), true); return; }
    BE_PICK = b.getAttribute("data-be");
    [].forEach.call(root.querySelectorAll("[data-be]"), function (x) { x.setAttribute("aria-pressed", x === b); });
    var m = root.querySelector('[data-ai="be-map"]'); m.removeAttribute("data-done"); aiMount(root);
  });
  root.addEventListener("input", function (ev) { if (ev.target.id === "be-q") document.getElementById("be-rows").innerHTML = beRowsHtml(ev.target.value.trim()); });
}
