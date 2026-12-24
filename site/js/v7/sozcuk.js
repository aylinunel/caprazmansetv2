/* Örüntüler › Hangi sözcüğü seçiyor: five word choices, from D.HC (validation/turkishlab/choices.py). The tab exists only when
   the build carries D.HC. Raw counts: each finding says whether its hand check is done (D.WG). */
var SZ_BLOCS = [["left", "Sol"], ["mid", "Orta"], ["right", "Sağ"]];
var SZ_GATE = { party: "13_party", economy: "15_economy", excuse: "9_excuse", women: "11_women", edits: "5_edits" };
if (D.HC) {
  OR_PAGES.sozcuk = ["Hangi sözcüğü seçiyor", "Aynı tür haberde sol ve sağ kurumların başlıkları hangi sözcüğü seçiyor, hangisini dışarıda bırakıyor?"];
  SUB["/oruntu"].push(["/oruntu", "sozcuk", "Hangi sözcüğü seçiyor"]);
}
/* One small chart per measure, three rows each (sol, orta, sağ) with 95 % intervals, all on one scale.
   groups: [{t: heading, m: {left: {k, n, rate, ci95}, …}}]; per: "%" or 10000 (count in 10 000 headlines). */
function szBlocs(groups, per, axis) {
  var f = per === "%" ? 100 : per, show = function (v) { return per === "%" ? "%" + dec(100 * v, 1) : dec(per * v, 1); }, hi = 0;
  groups.forEach(function (g) { SZ_BLOCS.forEach(function (b) { var x = g.m[b[0]]; if (x) hi = Math.max(hi, 1.03 * f * x.ci95[1]); }); });
  return groups.map(function (g, i) {
    var rows = SZ_BLOCS.filter(function (b) { return g.m[b[0]]; }).map(function (b) {
      var x = g.m[b[0]], v = f * x.rate;
      return { k: g.t + b[0], label: b[1], sw: "var(--" + b[0] + ")", pts: [{ v: v, lo: f * x.ci95[0], hi: f * x.ci95[1], c: "var(--" + b[0] + ")" }], val: show(x.rate),
        tip: "<span class='k'>" + esc(g.t) + " · " + b[1] + "</span>" + orN(x.k) + " / " + orN(x.n) + " başlık<br>%95 aralık " + show(x.ci95[0]) + " – " + show(x.ci95[1]) };
    });
    return '<h4 class="sz-h">' + esc(g.t) + "</h4>" + vzRows(rows, { min: 0, max: hi, lw: 64, fmt: function (v) { return (per === "%" ? "%" : "") + dec(v, v % 1 ? 1 : 0); }, axis: i === groups.length - 1 ? axis : "" });
  }).join("");
}
function szTable(groups, per) {
  var rows = [], P = per ? function (r) { return dec(per * r, 1); } : orP;
  groups.forEach(function (g) { SZ_BLOCS.forEach(function (b) { var x = g.m[b[0]]; if (x) rows.push([g.t, b[1], orN(x.k), orN(x.n), P(x.rate), P(x.ci95[0]) + " – " + P(x.ci95[1])]); }); });
  return vzTable(["Ölçü", "Taraf", "Başlık", "Toplam", per ? "10 bin başlıkta" : "Oran", "%95 aralık"], rows);
}
var SZ_PICK = " Yani yukarıdaki fark, tarafların farklı haberleri seçmesinden de gelebilir.";
function szDay(d) { return +d.slice(8, 10) + " " + V3MONTH[+d.slice(5, 7) - 1]; }
/* What the comparison inside the same events says; w = {events, right_minus_left, ci95}. */
function szGap(w, what) {
  if (!w || !w.events) return "Aynı olayı veren sol ve sağ kurumlar arasında " + what + " için karşılaştırılacak olay çıkmadı.";
  var lo = w.ci95[0], hi = w.ci95[1], sure = lo > 0 || hi < 0, a = hi < 0 ? -hi : lo, b = hi < 0 ? -lo : hi,
    range = w.events + " ortak olay, %95 aralık " + dec(100 * (sure ? a : lo), 0) + " ile " + dec(100 * (sure ? b : hi), 0) + " puan arası";
  return sure ? "Aynı olayı veren kurumlar karşılaştırıldığında da fark sürüyor: " + what + (hi < 0 ? " solda" : " sağda") + " daha sık (" + range + ")."
    : "Aynı olayı veren kurumlar karşılaştırıldığında " + what + " için taraflar arasında fark saptanmıyor (" + range + ").";
}
function szHow(lines, key) {
  var H = D.HC.corpus, g = D.WG && D.WG.measures[SZ_GATE[key]];
  return orHow(lines.concat(["Kapsam: " + szDay(H.from) + " – " + szDay(H.to) + ", " + orN(H.turkish_headlines) + " Türkçe başlık. Sol 45’in altı, sağ 55’in üstü; yerleşimi olmayan kurumlar taraf karşılaştırmasına girmez.",
    g && g.public ? "Elle denetim tamam: iki kodlayıcı etiketleri doğruladı." : "Elle denetim yapılmadı: başlıkları sözcük listeleri ayırıyor ve yanılabilir. Sayılar ham sayımdır, kesin bulgu değildir."]), "sinir");
}
/* "solda %70, sağda %49" */
function szPair(m, f) { return "solda <b>" + f(m.left.rate) + "</b>, sağda <b>" + f(m.right.rate) + "</b>"; }
function szBoth(m) { return m && m.left && m.right && m.left.n && m.right.n; }

function szParty() {
  var P = D.HC["13_party"], O = P && P.opposition, A = P && P.ak; if (!P || !szBoth(O.blocs) || !szBoth(A.blocs)) return null;
  var G = [{ t: "Belediyeyi muhalefet yönetiyor", m: O.blocs }, { t: "Belediyeyi AK Parti yönetiyor", m: A.blocs }];
  var cell = function (m, b) { return orN(m.blocs[b].k); }, LO = P.label_opposition, LA = P.label_ak;
  return { id: "sozcuk-parti",
    claim: "Bir belediyeye soruşturma haberinde başlık partiyi de anıyor mu? AK Parti’nin yönettiği belediyelerde " + szPair(A.blocs, orPc) + "; muhalefetin yönettiklerinde " + szPair(O.blocs, orPc) + ".",
    viz: szBlocs(G, "%", "Belediyeyi soruşturmayla birlikte anan başlıklar içinde “AK Partili”, “CHP’li” ya da “Yeni Partili” diyenlerin payı"),
    read: "Nokta o taraftaki payı, çizgi %95 aralığı gösterir. AK Parti satırları az başlığa dayanır (solda " + orN(A.blocs.left.n) + ", sağda " + orN(A.blocs.right.n) + "), bu yüzden aralıkları geniştir.",
    means: "Partinin adı başlıkta yoksa okur, soruşturulan belediyenin kimin yönetiminde olduğunu başlıktan öğrenemez. AK Partili belediyeler: " + szGap(A.within_event, "partinin adı") + " Muhalefet belediyeleri: " + szGap(O.within_event, "partinin adı") +
      " Dikkat: AK Parti tarafında yalnızca " + orN(P.events.ak) + " olay var ve çoğu birkaç küçük ilçeyle ilgili; muhalefet tarafında " + orN(P.events.opposition) + ". Tanınan bir belediyenin partisini yazmaya daha az gerek duyulmuş olabilir.",
    table: szTable(G) + vzTable(["Partiyi anan başlık, belediyenin adı geçmese de", "Sol", "Orta", "Sağ"], [["Muhalefet partisi", LO], ["AK Parti", LA]].map(function (r) { return [r[0], cell(r[1], "left"), cell(r[1], "mid"), cell(r[1], "right")]; })),
    how: szHow(["Her belediyenin partisi haberlerden değil, 31 Mart 2024 seçim sonuçlarından alındı (Anadolu Ajansı verisi, Mynet) ve bilinen parti değişiklikleri işlendi. CHP’den seçilen pek çok başkan 2026’da Yeni Parti’ye geçtiği için iki ad da muhalefet sayıldı. Dönem içinde parti değiştiren ya da adı başka ilçeyle karışan belediyeler çıkarıldı.",
      "Birim: listedeki tek bir belediyeyi ve soruşturma, gözaltı, tutuklama, görevden alma gibi bir sözcüğü birlikte içeren başlık. Parti adı belediyeye ya da başkanına bağlı olmalı; tepki veren siyasetçinin partisi sayılmaz."], "party") };
}
function szEconomy() {
  var X = D.HC["15_economy"]; if (!X || !szBoth(X.price.blocs) || !szBoth(X.opening.blocs) || !szBoth(X.zam.blocs)) return null;
  var ten = function (r) { return dec(1e4 * r, 0); };
  var A = [{ t: "Fiyat artışı haberi", m: X.price.blocs }, { t: "Açılış ve temel atma haberi", m: X.opening.blocs }];
  var B = [{ t: "“Zam” diyor", m: X.zam.blocs }, { t: "“Arttı”, “yükseldi” diyor", m: X.rise.blocs }, { t: "“Yeni tarife”, “düzenleme”, “güncelleme” diyor", m: X.soft.blocs }];
  return { id: "sozcuk-zam", nopin: true,
    claim: "Her 10 bin başlıkta fiyat artışı haberi " + szPair(X.price.blocs, ten) + "; açılış ve temel atma haberi " + szPair(X.opening.blocs, ten) + ". Fiyat artışına “zam” diyenlerin payı " + szPair(X.zam.blocs, orPc) + ".",
    viz: '<div class="sz-two"><div>' + szBlocs(A, 1e4, "10 bin başlıkta kaç tane") + "</div><div>" + szBlocs(B, "%", "Fiyat artışı başlıkları içindeki pay") + "</div></div>",
    read: "İlk iki grafik hangi haberin seçildiğini, son üçü fiyat artışının hangi sözcükle verildiğini gösterir. Çizgi %95 aralıktır.",
    means: "Aynı ekonomi, seçilen habere göre kötüye ya da iyiye gidiyor görünebilir. Sözcük de fark yaratır: “zam” artışı açıkça söyler, “yeni tarife” söylemez. " + szGap(X.zam.within_event, "“zam” sözcüğü") + SZ_PICK,
    table: szTable(A, 1e4) + szTable(B),
    how: szHow(["Maaş, emekli ve asgari ücret zammı ayrı tutuldu; “zam var mı, ne kadar” türü fiyat listesi başlıkları, indirimler, dünya piyasaları ve gümrük tarifeleri de sayılmadı.",
      "Bir başlık tek sözcüğe yazılır: önce “zam”, yoksa “arttı”, o da yoksa yumuşak sözcük."], "economy") };
}
function szExcuse() {
  var X = D.HC["9_excuse"]; if (!X || !szBoth(X.excuse.blocs)) return null;
  var G = [{ t: "Öfke, kıskançlık, tartışma ya da cinnet", m: X.excuse.blocs }, { t: "Kadının ayrılma kararı", m: X.leaving.blocs }], n = 0, k = 0, said = 0;
  Object.keys(X.excuse.blocs).forEach(function (b) { n += X.excuse.blocs[b].n; k += X.excuse.blocs[b].k; said += X.said.blocs[b].k; });
  return { id: "sozcuk-bahane",
    claim: "Kadın cinayeti başlıklarının <b>" + orPcS(k / n) + "</b> fail için bir gerekçe içeriyor: kıskançlık, tartışma, cinnet. Bu <b>" + orN(k) + "</b> başlığın yalnızca <b>" + orN(said) + "</b> tanesi gerekçeyi bir ifadeye ya da iddiaya bağlıyor; ötekiler olgu gibi yazıyor.",
    viz: szBlocs(G, "%", "Kadın cinayeti başlıkları içindeki pay"),
    read: "Üstte faile gerekçe veren başlıklar, altta kadının ayrılmak ya da boşanmak istediğini söyleyenler. Çizgi %95 aralıktır.",
    means: "“Kıskançlık cinayeti” gibi bir söz, cinayeti failin gözünden açıklar ve sorumluluğu hafifletir. “Boşanma aşamasındaki eşi” ise çoğu zaman yalnızca ilişkiyi anlatır; bu yüzden ayrı sayıldı. " + szGap(X.excuse.within_event, "gerekçe"),
    table: szTable(G.concat([{ t: "Gerekçe olgu gibi", m: X.stated.blocs }, { t: "Gerekçe aktarılmış", m: X.said.blocs }])),
    how: szHow(["Birim: bir kadının tanıdığı bir erkekçe öldürüldüğünü ya da saldırıya uğradığını söyleyen " + orN(n) + " başlık. Failin kadın olduğu başlıklar, diziler ve toplu sayılar çıkarıldı.",
      "Gerekçe tırnak içindeyse ya da başlıkta ifade, iddia, savunma, bahane gibi bir sözcük varsa “aktarılmış” sayıldı."], "excuse") };
}
function szWomen() {
  var X = D.HC["11_women"], V = X && X.speaks_when_named; if (!X || !szBoth(X.victim.blocs) || !szBoth(V.women.all) || !szBoth(V.men.all)) return null;
  var A = [{ t: "Kadın mağdur olarak", m: X.victim.blocs }, { t: "Annesi, kızı, karısı olarak", m: X.relation.blocs }, { t: "Siyasetçi olarak, adıyla", m: X.office.blocs }];
  var rate = function (m) { var k = 0, n = 0; Object.keys(m).forEach(function (b) { k += m[b].k; n += m[b].n; }); return n ? k / n : 0; };
  var row = function (label, s) {
    var a = V[s].all, b = V[s].without_top_person;
    return { k: s, label: label, span: "pts", val: orPc(rate(a)) + " / " + orPc(rate(b)), pts: [{ v: 100 * rate(a), c: "var(--ink)" }, { v: 100 * rate(b), c: "var(--ink)", hollow: true }],
      tip: "<span class='k'>" + label + "</span>Adı geçen başlık: " + orN(V[s].named) + ", " + orN(V[s].people) + " kişi<br>Konuşan: " + orP(rate(a)) + "<br>En çok anılan kişi çıkarılınca: " + orP(rate(b)) };
  };
  return { id: "sozcuk-kadin", nopin: true,
    claim: "Adıyla anılan kadın siyasetçi başlıkların <b>" + orPcS(rate(V.women.all), "de") + "</b> konuşan kişi, erkek siyasetçi <b>" + orPcS(rate(V.men.all), "de") + "</b>. En çok anılan kişiler çıkarılınca oranlar " + orPc(rate(V.women.without_top_person)) + " ve " + orPc(rate(V.men.without_top_person)) + ".",
    viz: '<div class="sz-two"><div><h4 class="sz-h">Adı geçen siyasetçi konuşuyor mu?</h4>' +
      vzRows([row("Kadın", "women"), row("Erkek", "men")], { min: 0, lw: 64, vw: 96, fmt: function (v) { return "%" + v; }, axis: "Adının geçtiği başlıklar içinde konuşan kişi olduğu pay" }) +
      vzKey([{ c: "var(--ink)", t: "bütün başlıklar" }, { c: "var(--ink)", kind: "o", t: "en çok anılan kişi çıkarılınca" }]) + "</div><div>" +
      szBlocs(A, "%", "Bir kadının mağdur, yakın ya da siyasetçi olarak geçtiği başlıklar içindeki pay") + "</div></div>",
    read: "İlk grafik kadın ve erkek siyasetçileri, sonraki üçü tarafların bir kadını hangi rolle başlığa taşıdığını karşılaştırır. Bir başlık birden çok role girebilir.",
    means: "Kadın siyasetçileri anan başlıkların " + orPcS(V.women.top_person_share) + " tek bir kişiyle ilgili; bu yüzden ikinci okuma daha güvenlidir. " + szGap(X.relation.within_event, "bir kadını yakınlığıyla anmak") + SZ_PICK,
    table: vzTable(["Siyasetçi", "Adı geçen başlık", "Kişi", "Konuşuyor", "En çok anılan kişi çıkınca"], [["Kadın", "women"], ["Erkek", "men"]].map(function (s) { var v = V[s[1]]; return [s[0], orN(v.named), orN(v.people), orP(rate(v.all)), orP(rate(v.without_top_person))]; })) + szTable(A),
    how: szHow(["Siyasetçiler ve cinsiyetleri Vikiveri’deki görev kayıtlarından alındı (" + orN(X.office_list.women) + " kadın, " + orN(X.office_list.men) + " erkek); hiçbir addan cinsiyet tahmin edilmedi. Yalnız soyadıyla ya da unvanla anılanlar sayılmadı.",
      "“Konuşuyor”: adın ardından iki nokta, “…’dan tepki, açıklama, yanıt” ya da “açıkladı, dedi, uyardı” gibi bir fiil geliyor."], "women") };
}
var SZ_KIND = { format: "yalnız biçim ya da site adı", reused: "aynı adreste başka haber ya da gün", reworded: "başka sözcükler", update: "yeni bilgi", typo: "yazım düzeltmesi" };
function szEdits() {
  var X = D.HC["5_edits"]; if (!X || !X.compared) return null;
  var sum = function (d) { var k = 0; Object.keys(X[d].blocs).forEach(function (b) { k += X[d].blocs[b].k; }); return k; }, up = sum("harder"), down = sum("softer");
  var ks = Object.keys(SZ_KIND).sort(function (a, b) { return X.kinds[b] - X.kinds[a]; }), outs = szEditRows();
  return { id: "sozcuk-duzeltme", nopin: true,
    claim: "Birden çok başlıkla topladığımız <b>" + orN(X.changed) + "</b> haberin yalnızca <b>" + orN(X.compared) + "</b> tanesinde başlığın sözü gerçekten değişti. Bunların <b>" + orPcS(down / X.compared) + "</b> yumuşadı, <b>" + orPcS(up / X.compared) + "</b> sertleşti; ötekilerin puanı aynı kaldı.",
    viz: '<h4 class="sz-h">Ne değişti?</h4>' + vzRows(ks.map(function (k) { return { k: k, label: SZ_KIND[k], span: "zero", pts: [{ v: X.kinds[k], c: "var(--ink)" }], val: orN(X.kinds[k]), tip: "<span class='k'>" + SZ_KIND[k] + "</span>" + orN(X.kinds[k]) + " haber · " + orP(X.kinds[k] / X.changed) }; }),
      { min: 0, lw: 230, fmt: function (v) { return orN(v); }, axis: "Haber sayısı, ilk ve son toplanan başlık karşılaştırılarak" }) +
      '<h4 class="sz-h">Hangi yöne?</h4>' + aiBox("edits", "Kurum başına yumuşayan ve sertleşen başlıkların payı; aynı veri tabloda"),
    read: "Alttaki grafikte her satır bir kurum: sola doğru yumuşayan, sağa doğru sertleşen başlıkların payı. En az 30 sözü değişmiş başlığı olan kurumlar gösterilir.",
    means: "Sessiz düzeltme okura görünmez; site de her haberin ilk toplanan başlığını kullanır, yani kurumun sonradan yumuşattığı ya da sertleştirdiği başlığı görmez. Ortalama değişim " + dec(X.mean_change, 2) + " puan (%95 aralık " + dec(X.mean_change_ci95[0], 2) + " ile " + dec(X.mean_change_ci95[1], 2) + "): küçük bir yumuşama. " +
      "Kurumlar farklı sıklıkta toplandığı için hangi kurumun daha çok düzelttiği bu sayılardan çıkarılamaz.",
    table: vzTable(["Kurum", "Sözü değişen", "Yumuşadı", "Sertleşti", "Aynı kaldı"], outs.map(function (r) { return [srcName(r.s), orN(r.n), orP(r.soft), orP(r.hard), orP(1 - r.soft - r.hard)]; })),
    how: szHow(["Kaynak: toplayıcının sakladığı bütün çalışmalar (" + orN(X.stories) + " haber). Aynı adresin ilk ve son başlığı karşılaştırılır; aradaki düzeltmeler ve toplayıcının görmediği değişiklikler sayılmaz.",
      "Sertlik, sitenin yüklü dil puanıdır (kural tabanlı); büyük harf ve noktalama dahil. Yalnız tarihi değişen hava durumu sayfaları ve sözcüklerinin dörtte birinden azı ortak olan başlıklar aynı haber sayılmadı."], "edits") };
}
function szEditRows() {
  var X = D.HC["5_edits"], H = X.harder.outlets, S = X.softer.outlets;
  return Object.keys(H).map(function (s) { return { s: s, n: H[s].n, hard: H[s].rate, soft: S[s].rate }; }).sort(function (a, b) { return (b.hard - b.soft) - (a.hard - a.soft) || b.n - a.n; });
}
/* Diverging bars, one row per outlet: softened to the left, hardened to the right of a shared zero. */
AI_DRAW.edits = function (box, T) {
  var rows = szEditRows(), W = Math.max(320, Math.min(1100, box.clientWidth || 720)), narrow = W < 520, rh = 30, m = { t: 26, r: 46, b: 34, l: narrow ? 104 : 150 }, H = m.t + rows.length * rh + m.b;
  var mx = d3.max(rows, function (r) { return Math.max(r.hard, r.soft); }), gut = 40, x = d3.scaleLinear([-mx, mx], [m.l + gut, W - m.r]);
  var y = d3.scaleBand(rows.map(function (r) { return r.s; }), [m.t, H - m.b]).padding(.42), pct = function (v) { return "%" + Math.round(100 * Math.abs(v)); };
  var svg = d3.create("svg").attr("viewBox", [0, 0, W, H]).attr("class", "ai-svg");
  svg.append("g").attr("class", "ai-ax").attr("transform", "translate(0," + (H - m.b) + ")").call(d3.axisBottom(x).ticks(narrow ? 3 : 5).tickFormat(pct).tickSize(-(H - m.t - m.b))).call(function (g) { g.select(".domain").remove(); });
  [["yumuşadı", -1], ["sertleşti", 1]].forEach(function (d) { svg.append("text").attr("class", "ai-axt").attr("x", x(0) + 8 * d[1]).attr("y", 14).attr("text-anchor", d[1] < 0 ? "end" : "start").text(d[1] < 0 ? "← " + d[0] : d[0] + " →"); });
  var g = svg.append("g").selectAll("g").data(rows).join("g").attr("tabindex", 0)
    .attr("data-tip", function (r) { return "<span class='k'>" + esc(srcName(r.s)) + "</span>" + orN(r.n) + " sözü değişen başlık<br>Yumuşadı " + orP(r.soft) + "<br>Sertleşti " + orP(r.hard); })
    .attr("aria-label", function (r) { return srcName(r.s) + ": yumuşadı " + orP(r.soft) + ", sertleşti " + orP(r.hard); });
  g.append("rect").attr("x", 0).attr("width", W).attr("y", function (r) { return y(r.s) - 6; }).attr("height", y.bandwidth() + 12).attr("fill", "transparent");
  [["soft", -1, T.muted], ["hard", 1, T.hot]].forEach(function (d) {
    g.append("rect").attr("y", function (r) { return y(r.s); }).attr("height", y.bandwidth()).attr("rx", 2).attr("fill", d[2])
      .attr("x", function (r) { return d[1] < 0 ? x(-r[d[0]]) : x(0) + 1; }).attr("width", function (r) { return Math.max(0, Math.abs(x(r[d[0]]) - x(0)) - 1); });
    g.append("text").attr("class", "ai-lab").attr("y", function (r) { return y(r.s) + y.bandwidth() / 2 + 4; }).attr("text-anchor", d[1] < 0 ? "end" : "start")
      .attr("x", function (r) { return x(d[1] * r[d[0]]) + 6 * d[1]; }).text(function (r) { return pct(r[d[0]]); });
  });
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t - 4).attr("y2", H - m.b).attr("stroke", T.ink2);
  g.append("text").attr("class", "ai-lab").attr("x", 0).attr("y", function (r) { return y(r.s) + y.bandwidth() / 2 + 4; }).text(function (r) { return srcName(r.s); });
  box.append(svg.node());
};
/* The page ends with how sure these counts are, for all five at once. */
function szEnd() {
  var g = D.WG && D.WG.measures, open = g ? Object.keys(SZ_GATE).filter(function (k) { return g[SZ_GATE[k]] && g[SZ_GATE[k]].public; }).length : 0;
  return '<section class="sec">' + pHead("Okurken", "Bu sayılar ne kadar kesin?") + "<p>Beş ölçünün <b>" + open + "</b> tanesi elle denetimden geçti. Geçmeyenler ham sayımdır: farkın yönünü gösterir, kesin bulgu sayılmaz. " +
    'Hangi koşulların arandığı <a class="lnk" href="#/yontem?s=sinir">Yöntem › Sınırlılıklar</a> bölümünde, “Yayın kapısı” başlığı altında.</p></section>';
}
function orSozcuk() {
  return orPage("sozcuk", [szParty(), szEconomy(), szExcuse(), szWomen(), szEdits()], []).replace(/<\/div>$/, szEnd() + "</div>");
}
