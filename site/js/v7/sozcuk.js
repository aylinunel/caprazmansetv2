/* Anlatım › Sözcük seçimi: six word choices, from D.HC (validation/turkishlab/choices.py). The tab exists only when
   the build carries D.HC. Raw counts: each finding says whether its hand check is done (D.WG).
   The sentences state directions ("solda daha sık"); validation/tests/test_choices.py fails when refreshed numbers stop supporting them. */
var SZ_BLOCS = [["left", "Sol"], ["mid", "Orta"], ["right", "Sağ"]];
var SZ_GATE = { party: "13_party", economy: "15_economy", excuse: "9_excuse", women: "11_women", edits: "5_edits", deaths: "17_death_verb", titles: "18_titles" };
function szDay(d) { return +d.slice(8, 10) + " " + V3MONTH[+d.slice(5, 7) - 1]; }
function szHas(m) { return m && m.left && m.mid && m.right && m.left.n && m.mid.n && m.right.n; }
function szSum(m) { return Object.keys(m).reduce(function (a, b) { return { k: a.k + m[b].k, n: a.n + m[b].n }; }, { k: 0, n: 0 }); }

/* ------------------------------------------------------------------ parts of a finding */
/* What the measure looks at, on invented headlines (the lab's output holds no real one). */
function szEx(html) { return '<p class="sz-ex"><b>Örnek.</b> ' + html + " <small>(uydurma başlıklar)</small></p>"; }
var SZ_SURE = { yes: "Evet", open: "Belli değil", none: "Karşılaştırılamadı" };
function szChip(w) { var s = sameStory(w); return '<span class="sz-chip ' + s + '">' + SZ_SURE[s] + "</span>"; }
/* The one check a reader needs: is it the outlet's wording, or only that the two sides cover different stories? */
function szSure(w, what) {
  var s = sameStory(w), r = s === "none" ? "" : w.events + " ortak olay, %95 aralık: ", lo = s !== "none" && w.ci95[0], hi = s !== "none" && w.ci95[1], pt = function (v) { return dec(100 * Math.abs(v), 0); };
  return '<p class="sz-sure"><b>Aynı haberi verdiklerinde de fark var mı?</b> ' + szChip(w) + " " +
    (s === "yes" ? "Aynı olayı veren kurumlarda da " + what + (hi < 0 ? " solda" : " sağda") + " daha sık (" + r + pt(hi < 0 ? hi : lo) + "–" + pt(hi < 0 ? lo : hi) + " puan)."
      : s === "open" ? "Aynı olayı veren kurumlarda " + what + " bakımından fark saptanmadı (" + r + "solda " + pt(lo) + " puan fazla ile sağda " + pt(hi) + " puan fazla arası). Fark, iki tarafın farklı haberleri seçmesinden gelebilir."
        : "İki tarafın birlikte verdiği yeterli olay yok.") + "</p>";
}
/* rows: [{t, cells: [{t, k, n, c}]}]; one dot is 1 % of the headlines, coloured dots are the ones that do it. */
function szDots(rows) {
  return rows.map(function (r) {
    return '<h4 class="sz-h">' + esc(r.t) + '</h4><div class="sz-grid" style="--n:' + r.cells.length + '">' + r.cells.map(function (x) {
      var on = dotsOf(x.k, x.n), svg = "";
      for (var i = 0; i < 100; i++) svg += '<circle cx="' + (i % 10 * 10 + 5) + '" cy="' + (Math.floor(i / 10) * 10 + 5) + '" r="3.7"' + (i < on ? ' fill="' + x.c + '"' : ' class="off"') + "/>";
      var ci = vzWilson(x.k, x.n);
      return '<figure class="sz-dg" tabindex="0"' + vzTipAttr("<span class='k'>" + esc(r.t) + " · " + esc(x.t) + "</span>" + orN(x.n) + " başlıkta " + orN(x.k) + " (" + orP(x.k / x.n) + ")<br>%95 aralık " + orP(ci[0]) + " – " + orP(ci[1])) + ">" +
        "<span>" + esc(x.t) + "</span><b>" + orPc(x.k / x.n) + '</b><svg viewBox="0 0 100 100" aria-hidden="true">' + svg + "</svg><span>" + orN(x.n) + " başlıkta " + orN(x.k) + "</span></figure>";
    }).join("") + "</div>";
  }).join("");
}
/* One bar per row, cut into shares that add up to 100 %. rows: [{label, n, v: [share, …]}], parts: [{t, c, ink}].
   A share too thin for its number has it at the end of the row; a single row has its numbers in the key. */
function szStack(rows, parts) {
  var one = rows.length === 1;
  return vzKey(one ? parts.map(function (p, i) { return { c: p.c, t: p.t + ": " + orPc(rows[0].v[i]) }; }) : parts) + rows.map(function (r) {
    var thin = one ? "" : r.v.filter(function (v) { return v > 0 && v < .09; }).map(orPc).join(" ");
    return '<div class="sz-sr" tabindex="0"' + vzTipAttr("<span class='k'>" + esc(r.label) + " · " + orN(r.n) + " başlık</span>" + parts.map(function (p, i) { return esc(p.t) + ": " + orP(r.v[i]); }).join("<br>")) + "><span>" + esc(r.label) + '</span><span class="sz-bar">' +
      r.v.map(function (v, i) { return !v ? "" : '<i style="flex:' + v.toFixed(4) + " 1 0;background:" + parts[i].c + ";color:" + parts[i].ink + '">' + (v >= .09 ? orPc(v) : "") + "</i>"; }).join("") + '</span><span class="sz-sv">' + thin + "</span></div>";
  }).join("");
}
/* One row per measure, the sides as columns; per: 1 for shares, 10000 for headlines in 10 000. */
function szTable(groups, per) {
  var f = function (v) { return per ? dec(per * v, 1) : orP(v); };
  return vzTable([per ? "10 bin başlıkta" : "Ölçü", "Sol", "Orta", "Sağ", "Başlık sayısı (sol / orta / sağ)"], groups.map(function (g) {
    return [g.t].concat(SZ_BLOCS.map(function (b) { var x = g.m[b[0]]; return f(x.rate) + " (" + f(x.ci95[0]) + "–" + f(x.ci95[1]) + ")"; }), SZ_BLOCS.map(function (b) { return orN(g.m[b[0]].k) + "/" + orN(g.m[b[0]].n); }).join("  ·  "));
  })) + '<p class="sz-cap">Parantez içi %95 aralık: gerçek oranın büyük olasılıkla içinde olduğu sınırlar.</p>';
}
function szHow(lines, key) {
  var H = (D.HC[SZ_GATE[key]] || {}).corpus || D.HC.corpus, g = D.WG && D.WG.measures[SZ_GATE[key]];
  return orHow(lines.concat(["Kapsam: " + szDay(H.from) + " – " + szDay(H.to) + ", " + orN(H.turkish_headlines) + " Türkçe başlık. Sol 45’in altı, sağ 55’in üstü; yerleşimi olmayan kurumlar taraf karşılaştırmasına girmez.",
    g && g.public ? "Elle denetim tamam: iki kodlayıcı etiketleri doğruladı." : "Elle denetim yapılmadı: başlıkları sözcük listeleri ayırıyor ve yanılabilir. Sayılar ham sayımdır, kesin bulgu değildir."]), "sinir");
}
function szCells(m) { return SZ_BLOCS.map(function (b) { return { t: b[1], k: m[b[0]].k, n: m[b[0]].n, c: "var(--" + b[0] + ")" }; }); }

/* ------------------------------------------------------------------ the findings; szParty is shown under Siyaset › Belediyeler */
function szParty() {
  var P = D.HC["13_party"], O = P && P.opposition, A = P && P.ak; if (!P || !szHas(O.blocs) || !szHas(A.blocs)) return null;
  var a = A.blocs, cell = function (m, b) { return orN(m.blocs[b].k); };
  return { id: "belediye-parti", t: "Haber dili",
    q: "Soruşturulan belediyenin partisi yazılıyor mu?", a: "Belediye AK Partiliyse solda sık, sağda neredeyse hiç. Muhalefetteyse iki tarafta da seyrek.", w: A.within_event,
    claim: "Soruşturulan belediye AK Partiliyse sol kurumlar partinin adını sık yazıyor (<b>" + orN(a.left.n) + "</b> başlığın <b>" + orNS(a.left.k) + "</b>), sağ kurumlar neredeyse hiç (<b>" + orN(a.right.n) + "</b> başlığın <b>" + orNS(a.right.k) + "</b>).",
    viz: szEx("“Karşıdere Belediyesi’ne operasyon” partiyi yazmıyor; “<mark>X Partili</mark> Karşıdere Belediyesi’ne operasyon” yazıyor.") +
      szDots([{ t: "Belediyeyi AK Parti yönetiyor", cells: szCells(a) }, { t: "Belediyeyi muhalefet yönetiyor", cells: szCells(O.blocs) }]) +
      '<p class="sz-cap">Her nokta başlıkların %1’i. Renkli noktalar partinin adını yazan başlıklar.</p>' + szSure(A.within_event, "AK Parti’nin adının yazılması"),
    read: "AK Parti satırı az başlığa, ortak olay karşılaştırması yalnız " + orN(A.within_event.events || 0) + " olaya dayanır; birkaç başlık sonucu değiştirebilir.",
    means: "Partinin adı başlıkta yoksa okur, soruşturulan belediyeyi kimin yönettiğini başlıktan öğrenemez. Sayılar iki soruyu yanıtlamaz: AK Partili belediyelerin neden daha az haberde olduğunu (" + orN(P.events.ak) + " olaya karşı muhalefette " + orN(P.events.opposition) +
      ") ve partinin neden yazıldığını. Küçük bir ilçenin partisi, okur bilmediği için yazılmış olabilir.",
    table: szTable([{ t: "AK Parti yönetiyor", m: a }, { t: "Muhalefet yönetiyor", m: O.blocs }]) +
      vzTable(["Belediyenin adı geçmese de partiyi yazan başlık", "Sol", "Orta", "Sağ"], [["AK Parti", P.label_ak], ["Muhalefet partisi", P.label_opposition]].map(function (r) { return [r[0], cell(r[1], "left"), cell(r[1], "mid"), cell(r[1], "right")]; })),
    how: szHow(["Her belediyenin partisi haberlerden değil, 31 Mart 2024 seçim sonuçlarından alındı (Anadolu Ajansı verisi, Mynet) ve başkanların parti değişiklikleri tarihleriyle işlendi: başlık, yayımlandığı gün belediyeyi hangi taraf yönetiyorsa ona yazıldı" + (D.MC ? " (<a class=\"lnk\" href=\"#/siyaset?t=belediye&f=belediye-liste\">değişikliklerin listesi</a>)" : "") + ". CHP’den seçilen pek çok başkan 2026’da Yeni Parti’ye geçtiği için iki ad da muhalefet sayıldı. Seçilen başkanın yerine başka partiden biri geçen, kayyum atanan, başkanı bağımsız kalan ya da adı başka ilçeyle karışan belediyeler sayılmadı.",
      "Birim: listedeki tek bir belediyeyi ve soruşturma, gözaltı, tutuklama, görevden alma gibi bir sözcüğü birlikte içeren başlık. Parti adı belediyeye ya da başkanına bağlı olmalı; tepki veren siyasetçinin partisi sayılmaz."], "party") };
}
function szEconomy() {
  var X = D.HC["15_economy"]; if (!X || !szHas(X.price.blocs) || !szHas(X.opening.blocs) || !szHas(X.zam.blocs)) return null;
  var z = X.zam.blocs, W = [["zam", "“zam”", 1], ["rise", "“arttı”, “yükseldi”", 2], ["soft", "“yeni tarife”, “düzenleme”", 3]];
  return { id: "sozcuk-zam", t: "Ekonomi",
    q: "Fiyat artışına “zam” deniyor mu?", a: "Solda, sağdan daha sık.", w: X.zam.within_event,
    of: "Fiyat artışı başlıklarında “zam” diyenler", bars: szSides(z),
    claim: "Sol kurumlar fiyat artışını daha sık haber yapıyor ve daha çok “zam” diyor: fiyat artışı başlıklarının solda <b>" + orPcS(z.left.rate, "de") + "</b>, sağda <b>" + orPcS(z.right.rate, "de") + "</b> bu sözcük var.",
    viz: szEx("Üçü de aynı haberi verebilir: “Akaryakıta <mark>zam</mark>”, “Akaryakıt fiyatı <mark>arttı</mark>”, “Akaryakıtta <mark>yeni tarife</mark>”.") +
      '<h4 class="sz-h">Hangi haberi seçiyor? Her 10 bin başlıkta</h4>' + aiBox("price", "Her 10 bin başlıkta açılış ve fiyat artışı haberleri, sol, orta ve sağ; aynı veri tabloda") +
      '<h4 class="sz-h">Fiyat artışına ne diyor?</h4>' + szStack(SZ_BLOCS.map(function (b) { return { label: b[1], n: z[b[0]].n, v: W.map(function (w) { return X[w[0]].blocs[b[0]].rate; }) }; }),
        W.map(function (w) { return { t: w[1], c: "var(--sz" + w[2] + ")", ink: "var(--sz" + w[2] + "t)" }; })) + szSure(X.zam.within_event, "“zam” sözcüğü"),
    read: "İlk grafik hangi haberin seçildiğini, ikincisi aynı tür haberin hangi sözcükle verildiğini gösterir.",
    means: "Aynı ekonomi, seçilen habere göre kötüye ya da iyiye gidiyor görünebilir. Sözcük de fark yaratır: “zam” artışı açıkça söyler, “yeni tarife” söylemez.",
    table: szTable([{ t: "Fiyat artışı haberi", m: X.price.blocs }, { t: "Açılış ve temel atma", m: X.opening.blocs }], 1e4) + szTable(W.map(function (w) { return { t: w[1], m: X[w[0]].blocs }; })),
    how: szHow(["Maaş, emekli ve asgari ücret zammı ayrı tutuldu; “zam var mı, ne kadar” türü fiyat listesi başlıkları, indirimler, dünya piyasaları ve gümrük tarifeleri de sayılmadı.",
      "Bir başlık tek sözcüğe yazılır: önce “zam”, yoksa “arttı”, o da yoksa yumuşak sözcük."], "economy") };
}
function szExcuse() {
  var X = D.HC["9_excuse"]; if (!X || !szHas(X.excuse.blocs)) return null;
  var all = szSum(X.excuse.blocs), own = szSum(X.stated.blocs).k, b = X.excuse.blocs;
  return { id: "sozcuk-bahane", t: "Kadına yönelik şiddet",
    q: "Kadın cinayeti ve saldırısı başlığı olaya gerekçe yazıyor mu?", a: "100 başlıktan " + orNS(dotsOf(all.k, all.n)) + " yazıyor.", s: "Bu, bütün kurumların ortalaması; sol ile sağ neredeyse aynı",
    of: "Olaya gerekçe yazan başlıklar", bars: szSides(b),
    claim: "Her 100 kadın cinayeti ve saldırısı başlığından <b>" + orNS(dotsOf(all.k, all.n)) + "</b> olaya kıskançlık, tartışma ya da cinnet gibi bir gerekçe yazıyor. Bu <b>" + orN(all.k) + "</b> başlığın <b>" + orNS(own) + "</b> gerekçeyi kimseye dayandırmıyor.",
    viz: szEx("“<mark>Kıskançlık</mark> cinayeti” gerekçeyi kurumun kendi sözü yapıyor; “Zanlı: ‘<mark>Kıskandım</mark>’” onu zanlıya bırakıyor.") +
      '<h4 class="sz-h">Gerekçe yazan ' + orN(all.k) + ' başlık</h4><div class="sz-bar" aria-hidden="true"><i style="flex:' + own + ' 1 0;background:var(--sz-warm)"></i><i style="flex:' + (all.k - own) + ' 1 0;box-shadow:inset 0 0 0 2px var(--sz-warm)"></i></div>' +
      vzKey([{ c: "var(--sz-warm)", t: "kimseye dayandırılmıyor: " + orN(own) }, { c: "var(--sz-warm)", kind: "o", t: "bir ifadeye ya da iddiaya bağlı: " + orN(all.k - own) }]) +
      '<h4 class="sz-h">Gerekçe yazan başlıkların payı</h4>' + vzRows(szCells(b).map(function (x) {
        var ci = vzWilson(x.k, x.n); return { k: x.t, label: x.t, sw: x.c, pts: [{ v: 100 * x.k / x.n, lo: 100 * ci[0], hi: 100 * ci[1], c: x.c }], val: orPc(x.k / x.n), tip: "<span class='k'>" + x.t + "</span>" + orN(x.n) + " başlıkta " + orN(x.k) + "<br>%95 aralık " + orP(ci[0]) + " – " + orP(ci[1]) };
      }), { min: 0, lw: 64, fmt: function (v) { return "%" + v; } }) + '<p class="sz-sure"><b>Sol ile sağ arasında fark var mı?</b> Görünmüyor: ikisinin oranı neredeyse aynı. ' + (X.excuse.within_event.events ? orN(X.excuse.within_event.events) + " ortak olayda da fark saptanmadı." : "") + (b.mid && b.mid.n ? " Ortadaki kurumlarda oran " + orPc(b.mid.k / b.mid.n) + "." : "") + "</p>",
    read: "Son grafikte nokta oranı, çizgi %95 aralığı gösterir. Çizgiler üst üste biniyorsa aradaki fark rastlantı olabilir.",
    means: "“Kıskançlık cinayeti” gibi bir söz, olayı failin gözünden açıklar ve sorumluluğu hafifletir. “Boşanma aşamasındaki eşi” ise çoğu zaman yalnızca ilişkiyi anlatır; bu yüzden gerekçe sayılmadı, tabloda ayrı duruyor.",
    table: szTable([{ t: "Gerekçe var", m: b }, { t: "– kimseye dayandırılmıyor", m: X.stated.blocs }, { t: "– ifadeye ya da iddiaya bağlı", m: X.said.blocs }, { t: "Kadının ayrılma kararı", m: X.leaving.blocs }]),
    how: szHow(["Birim: bir kadının tanıdığı bir erkekçe öldürüldüğünü ya da saldırıya uğradığını söyleyen " + orN(all.n) + " başlık, yerleşimi olmayan kurumlarınki dahil. Failin kadın olduğu başlıklar, diziler ve toplu sayılar çıkarıldı.",
      "Gerekçe tırnak içindeyse ya da başlıkta ifade, iddia, savunma, bahane gibi bir sözcük varsa birine dayandırılmış sayıldı."], "excuse") };
}
var SZ_ROLE = [["victim", "Mağdur"], ["relation", "Birinin annesi, kızı, karısı"], ["office", "Siyasetçi, adıyla"]];
function szRoles(X) {
  var hi = Math.max.apply(null, SZ_ROLE.map(function (r) { return Math.max.apply(null, SZ_BLOCS.map(function (b) { return X[r[0]].blocs[b[0]].rate; })); }));
  return '<div class="sz-roles">' + SZ_BLOCS.map(function (b) {
    var v = SZ_ROLE.map(function (r) { return X[r[0]].blocs[b[0]]; }), top = Math.max.apply(null, v.map(function (x) { return x.rate; }));
    return "<div><h5><b>" + b[1] + "</b> · " + orN(v[0].n) + " başlık</h5>" + SZ_ROLE.map(function (r, i) {
      var on = v[i].rate === top;
      return '<div class="sz-role' + (on ? " top" : "") + '" tabindex="0"' + vzTipAttr("<span class='k'>" + b[1] + " · " + esc(r[1]) + "</span>" + orN(v[i].n) + " başlıkta " + orN(v[i].k) + "<br>%95 aralık " + orP(v[i].ci95[0]) + " – " + orP(v[i].ci95[1])) +
        "><span>" + esc(r[1]) + '</span><i style="width:' + (100 * v[i].rate / hi).toFixed(1) + "%" + (on ? ";background:var(--" + b[0] + ")" : "") + '"></i><em>' + orPc(v[i].rate) + "</em></div>";
    }).join("") + "</div>";
  }).join("") + "</div>";
}
function szWomen() {
  var X = D.HC["11_women"], V = X && X.speaks_when_named; if (!X || !szHas(X.victim.blocs) || !szHas(V.women.all) || !szHas(V.men.all)) return null;
  var c = function (s, m) { var x = szSum(V[s][m]); return { t: s === "women" ? "Kadın siyasetçi" : "Erkek siyasetçi", k: x.k, n: x.n, c: "var(--ink)" }; };
  var w = c("women", "without_top_person"), m = c("men", "without_top_person"), w0 = c("women", "all"), m0 = c("men", "all");
  return { id: "sozcuk-kadin", t: "Kadın siyasetçiler",
    q: "Başlıktaki kadın siyasetçi konuşuyor mu?", a: "Erkek siyasetçiden daha seyrek.", s: "Sol–sağ değil, kadın–erkek karşılaştırması",
    of: "Adı geçen siyasetçinin konuştuğu başlıklar; en çok anılan birer kişi sayılmadan", bars: [{ t: "Kadın", k: w.k, n: w.n, c: "var(--ink)" }, { t: "Erkek", k: m.k, n: m.n, c: "var(--muted)" }],
    claim: "En çok anılan birer kişi sayılmadığında, başlıkta adı geçen siyasetçi erkekse 100 başlığın <b>" + orNS(dotsOf(m.k, m.n), "de") + "</b> konuşan kişi o; kadınsa <b>" + orNS(dotsOf(w.k, w.n), "de") + "</b>.",
    viz: szEx("“Bakan Ayşe Örnek<mark>: Bütçe yeterli</mark>” başlığında kadın konuşuyor; “Bakan Ayşe Örnek’e tepki” başlığında onun hakkında konuşuluyor.") +
      '<div class="sz-two"><div>' + szDots([{ t: "En çok anılan birer kişi sayılmadan", cells: [w, m] }]) + "</div><div>" + szDots([{ t: "Bütün başlıklar", cells: [w0, m0] }]) + "</div></div>" +
      vzKey([{ c: "var(--ink)", t: "siyasetçi konuşuyor" }, { c: "var(--line2)", t: "konuşmuyor" }]) + '<p class="sz-cap">Her nokta başlıkların %1’i.</p>' +
      '<h4 class="sz-h">Başlığa giren kadın en çok hangi rolde?</h4>' + szRoles(X) + '<p class="sz-cap">Renkli çubuk, o tarafta en sık görülen rol. Bir başlık birden çok role girebilir.</p>' + szSure(X.relation.within_event, "kadının yakınlığıyla anılması"),
    read: "İlk iki kare daha güvenilir: kadın siyasetçileri anan başlıkların " + orPcS(V.women.top_person_share) + " tek bir kişiyle ilgili ve o kişi sonucu tek başına değiştiriyor.",
    means: "Hakkında konuşulan ama konuşmayan siyasetçi, okurun gözünde olayın öznesi değil konusu olur. Rol grafiği de aynı soruyu genişletiyor: bir kadın başlığa kendi işiyle mi, başına gelenle mi, yoksa birinin yakını olarak mı giriyor?",
    table: vzTable(["Adı geçen siyasetçi", "Başlık", "Kişi", "Konuşuyor", "En çok anılan kişi sayılmadan"], [["Kadın", "women", w0, w], ["Erkek", "men", m0, m]].map(function (s) { var v = V[s[1]]; return [s[0], orN(v.named), orN(v.people), orP(s[2].k / s[2].n), orP(s[3].k / s[3].n)]; })) +
      szTable(SZ_ROLE.map(function (r) { return { t: r[1], m: X[r[0]].blocs }; })),
    how: szHow(["Siyasetçiler ve cinsiyetleri Vikiveri’deki görev kayıtlarından alındı (" + orN(X.office_list.women) + " kadın, " + orN(X.office_list.men) + " erkek); hiçbir addan cinsiyet tahmin edilmedi. Yalnız soyadıyla ya da unvanla anılanlar sayılmadı.",
      "“Konuşuyor”: adın ardından iki nokta, “…’dan tepki, açıklama, yanıt” ya da “açıkladı, dedi, uyardı” gibi bir fiil geliyor."], "women") };
}
var SZ_KIND = { format: "yalnız biçim ya da site adı", reworded: "başka sözcükler", reused: "aynı adreste başka haber ya da gün", update: "yeni bilgi", typo: "yazım düzeltmesi" };
function szEdits() {
  var X = D.HC["5_edits"]; if (!X || !X.compared) return null;
  var up = szSum(X.harder.blocs).k / X.compared, down = szSum(X.softer.blocs).k / X.compared, part = function (t, v, i) { return { t: t, c: "var(--" + v + ")", ink: "var(--" + (i || "raise") + ")" }; };
  return { id: "sozcuk-duzeltme", t: "Düzeltmeler",
    q: "Başlıklar yayımlandıktan sonra değişiyor mu?", a: "Sözü değişen az; yumuşayan ile sertleşen neredeyse eşit.", s: "Sol–sağ değil, önce–sonra karşılaştırması",
    of: "Sözü değişen " + orN(X.compared) + " başlıkta", bars: [{ t: "Yumuşadı", k: down, n: 1, c: "var(--sz-cool)" }, { t: "Sertleşti", k: up, n: 1, c: "var(--sz-warm)" }],
    claim: "Başlığın sözü sonradan değiştiğinde yumuşayan ile sertleşen neredeyse eşit: <b>" + orN(X.compared) + "</b> haberin <b>" + orPcS(down) + "</b> yumuşadı, <b>" + orPcS(up) + "</b> sertleşti.",
    viz: szEx("“<mark>Skandal</mark> karar!” sonradan “Kurul kararını açıkladı” olursa başlık yumuşamış sayılır.") +
      '<h4 class="sz-h">Başlığı değişen ' + orN(X.changed) + " haberde ne değişti?</h4>" + szStack([{ label: "Değişen", n: X.changed, v: [X.compared, X.kinds.reused, X.kinds.format + X.kinds.typo].map(function (k) { return k / X.changed; }) }],
        [part("başlığın sözü", "ink", "paper"), part("aynı adreste başka haber", "muted"), part("yalnız biçim, site adı ya da yazım", "line2", "ink")]) +
      '<h4 class="sz-h">Sözü değişen ' + orN(X.compared) + " haberde yön ne?</h4>" + szStack([{ label: "Yön", n: X.compared, v: [down, 1 - down - up, up] }], [part("yumuşadı", "sz-cool"), part("aynı kaldı", "line2", "ink"), part("sertleşti", "sz-warm")]) +
      '<h4 class="sz-h">Kurum kurum</h4>' + aiBox("edits", "Kurum başına yumuşayan ve sertleşen başlıkların payı; aynı veri tabloda"),
    read: "Son grafikte sözü en az 30 kez değişmiş kurumlar var. Kurumlar farklı sıklıkta toplandığı için bu sayılardan hangi kurumun daha çok düzelttiği çıkarılamaz.",
    means: "Sessiz düzeltme okura görünmez. Site de her haberin ilk toplanan başlığını kullanır, yani kurumun sonradan yumuşattığı ya da sertleştirdiği başlığı görmez. Ortalama yine de çok az yumuşamaya kayıyor: yüklü dil puanı " + dec(Math.abs(X.mean_change), 2) + " düşüyor (%95 aralık " + dec(Math.abs(X.mean_change_ci95[1]), 2) + "–" + dec(Math.abs(X.mean_change_ci95[0]), 2) + ").",
    table: vzTable(["Ne değişti?", "Haber", "Pay"], Object.keys(SZ_KIND).map(function (k) { return [SZ_KIND[k], orN(X.kinds[k]), orP(X.kinds[k] / X.changed)]; })) +
      vzTable(["Kurum", "Sözü değişen", "Yumuşadı", "Sertleşti", "Aynı kaldı"], szEditRows().map(function (r) { return [srcName(r.s), orN(r.n), orP(r.soft), orP(r.hard), orP(1 - r.soft - r.hard)]; })),
    how: szHow(["Kaynak: toplayıcının sakladığı bütün çalışmalar (" + orN(X.stories) + " haber). Aynı adresin ilk ve son başlığı karşılaştırılır; aradaki düzeltmeler ve toplayıcının görmediği değişiklikler sayılmaz.",
      "Sertlik, sitenin yüklü dil puanıdır (kural tabanlı); büyük harf ve noktalama dahil. Yalnız tarihi değişen hava durumu sayfaları ve sözcüklerinin dörtte birinden azı ortak olan başlıklar aynı haber sayılmadı."], "edits") };
}
function szEditRows() {
  var X = D.HC["5_edits"], H = X.harder.outlets, S = X.softer.outlets;
  return Object.keys(H).map(function (s) { return { s: s, n: H[s].n, hard: H[s].rate, soft: S[s].rate }; }).sort(function (a, b) { return (b.hard - b.soft) - (a.hard - a.soft) || b.n - a.n; });
}

/* 17. The verb of a death headline (naming.death_page): only öldü, hayatını kaybetti and yaşamını yitirdi, each outlet against
   the others in the same events; "vefat etti" against "öldü" apart. */
var SZ_PLAIN = [["died", "öldü", "sz1"], ["lost", "hayatını kaybetti", "sz2"], ["life", "yaşamını yitirdi", "sz3"]];
var SZ_LANES = [["left", "Sol"], ["mid", "Orta"], ["right", "Sağ"], ["unplaced", "Yerleşimsiz"]];
var SZ_GROUPS = [["more", "Daha sık “öldü” diyenler"], ["same", "Belirgin farkı olmayanlar"], ["less", "Daha seyrek “öldü” diyenler"]];
function szGroup(o) { return o.ci95[0] > 0 ? "more" : o.ci95[1] < 0 ? "less" : "same"; }
function szPts(v) { var n = Math.round(100 * v); return (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n); }
var szBloc = function (b) { return b === "unplaced" ? "var(--none)" : "var(--" + b + ")"; };
/* Outlets, the one that writes "öldü" most against the others first. */
function szByGap() {
  var O = D.HC["17_death_verb"].page.outlets;
  return Object.keys(O).sort(function (a, b) { return O[b].gap - O[a].gap; });
}
/* One outlet: its own "öldü" share against the others' in the same events. */
function szOutlet(s) {
  var o = D.HC["17_death_verb"].page.outlets[s], g = szGroup(o);
  var bar = function (t, v, c) { return '<span class="sz-pb"><span>' + t + '</span><i><u style="width:' + 100 * v + "%;background:" + c + '"></u></i><b>' + orPc(v) + "</b></span>"; };
  return "<h5>" + esc(srcName(s)) + " <small>" + orN(o.n) + ' ortak olay</small></h5><span class="sz-pair">' + bar("Kendisi", o.own, "var(--ink)") + bar("Ötekiler", o.others, "var(--muted)") + "</span><p>" +
    (g === "same" ? "Aradaki fark rastlantı olabilir." : "Aynı ölümleri verirken ötekilerden <b>" + Math.abs(Math.round(100 * o.gap)) + " puan</b> daha " + (g === "more" ? "sık" : "seyrek") + " “öldü” yazıyor.") +
    ' <a class="lnk" href="#/kurum?s=' + encodeURIComponent(s) + '">Kurum sayfası →</a></p>';
}
function szPassed(P) {
  var sq = function (on, c) { return '<i class="' + (on ? "on" : "") + '" style="--c:' + c + '"></i>'; };
  return '<div class="sz-sq">' + SZ_LANES.map(function (l) {
    var x = P.sides[l[0]], c = szBloc(l[0]), out = "";
    for (var i = 0; i < x.n; i++) out += sq(i < x.k, c);
    return "<div><span>" + l[1] + '</span><span class="sz-sqs" aria-hidden="true">' + out + "</span><small>" + orN(x.n) + " başlıkta " + orN(x.k) + "</small></div>";
  }).join("") + '</div><p class="sz-cap">Her kare bir başlık. Dolu kare “vefat etti”, boş kare “öldü” diyen başlık.</p>';
}
function szDeaths() {
  var X = D.HC["17_death_verb"], P = X && X.page; if (!P || !P.blocs.left.n || !P.blocs.right.n || !Object.keys(P.outlets).length) return null;
  var O = P.outlets, by = szByGap(), hi = by[0], lo = by[by.length - 1], total = P.headlines;
  var side = function (s, t) { return { t: t, k: P.blocs[s].k, n: P.blocs[s].n, c: "var(--" + s + ")" }; };
  return { id: "sozcuk-olum", t: "Ölüm haberleri",
    q: "Bir ölüm hangi fiille yazılıyor?", a: "Kuruma göre değişiyor; siyasetten çok alışkanlık gibi.", w: P.left_right,
    of: "Ölüm başlıklarında “öldü” diyenler", bars: [side("left", "Sol"), side("right", "Sağ")],
    claim: "Aynı ölümleri verirken kurumlar farklı fiil seçiyor: " + esc(srcName(hi)) + " ötekilerden <b>" + Math.round(100 * O[hi].gap) + " puan</b> daha sık “öldü” yazıyor, " + esc(srcName(lo)) + " <b>" + Math.abs(Math.round(100 * O[lo].gap)) + " puan</b> daha seyrek.",
    viz: '<div id="sz-verbs">' + szEx("Üçü de aynı haberi verebilir: “Kazada 3 kişi <mark>öldü</mark>”, “Kazada 3 kişi <mark>hayatını kaybetti</mark>”, “Kazada 3 kişi <mark>yaşamını yitirdi</mark>”.") +
      '<h4 class="sz-h">En çok hangi fiil kullanılıyor?</h4>' + szStack([{ label: "Başlıklar", n: total, v: SZ_PLAIN.map(function (w) { return P.verbs[w[0]] / total; }) }],
        SZ_PLAIN.map(function (w) { return { t: w[1], c: "var(--" + w[2] + ")", ink: "var(--" + w[2] + "t)" }; })) +
      '<h4 class="sz-h">Kurumlar ne kadar farklı?</h4><p class="sz-cap">Her nokta bir kurum. Sağa gittikçe aynı olaylarda ötekilerden daha sık “öldü” diyor.</p>' +
      aiBox("olum", "Kurum başına “öldü” kullanımının aynı olaylardaki öteki kurumlardan farkı, sol, orta, sağ ve yerleşimsiz satırlarında; aynı veri tabloda") +
      '<p class="sz-cap">Ayrıntı için bir kuruma basın.</p>' + SZ_GROUPS.map(function (g) {
        var list = by.filter(function (s) { return szGroup(O[s]) === g[0]; });
        return !list.length ? "" : '<h5 class="sz-grp">' + g[1] + " <small>" + list.length + ' kurum</small></h5><div class="or-ctl" role="group" aria-label="' + g[1] + '">' + list.map(function (s) {
          return '<button type="button" class="chip sz-out" data-sz-outlet="' + esc(s) + '" aria-pressed="' + (s === hi) + '"><i style="background:' + szBloc(O[s].bloc) + '" aria-hidden="true"></i>' + esc(srcName(s)) + "</button>";
        }).join("") + "</div>";
      }).join("") + vzKey([{ c: "var(--left)", t: "sol" }, { c: "var(--mid)", t: "orta" }, { c: "var(--right)", t: "sağ" }, { c: "var(--none)", t: "yerleşimi yok" }]) +
      '<div class="sz-card" id="sz-outlet" aria-live="polite">' + szOutlet(hi) + "</div>" +
      '<h4 class="sz-h">Peki “vefat etti” mi, “öldü” mü?</h4><p class="sz-cap">Aynı ölüm için bir kurumun “vefat etti”, bir başkasının “öldü” yazdığı yalnızca <b>' + orN(P.passed.events) + " olay</b> var. “Vefat etti” sağ kurumlarda daha sık görünüyor, ama sayılar bundan sonuç çıkarmak için çok küçük.</p>" + szPassed(P.passed) +
      szSure(P.left_right, "“öldü” kullanımı") + "</div>",
    read: "Sıfır çizgisinden uzaklaştıkça kurum ötekilerden o kadar ayrılıyor. Sol ve sağ kurumlar çizginin iki yanında da var.",
    means: "Fiil seçimi niyet göstermez: kurumun yazım kuralı ya da başlığa sığan uzunluk da etkili olabilir. Yine de aynı ölümü okur, seçtiği siteye göre daha düz ya da daha yumuşak bir sözle öğreniyor.",
    table: vzTable(["Kurum", "Ortak olay", "Kendisi “öldü”", "Ötekiler “öldü”", "Fark (puan)", "%95 aralık"], by.map(function (s) { var o = O[s]; return [srcName(s), orN(o.n), orPc(o.own), orPc(o.others), szPts(o.gap), szPts(o.ci95[0]) + " ile " + szPts(o.ci95[1])]; })),
    how: szHow(["Yalnızca üç çekimli biçim sayıldı: “öldü”, “hayatını kaybetti”, “yaşamını yitirdi” (çoğullarıyla). “2 ölü” gibi sayılar, “vefat”, “can verdi”, “şehit” ve “neden öldü?” gibi soru başlıkları dışarıda; “vefat etti” yalnızca ayrı bölümde “öldü” ile karşılaştırıldı.",
      "En az iki kurumun bu fiillerden biriyle verdiği " + orN(P.events) + " olayın " + orNS(P.split_events, "de") + " fiiller ayrışıyor; kurumlar yalnız bu olaylarda, kendi aralarında karşılaştırıldı. Her kurumun ilk başlığı sayılır. En az 30 ayrışan olayı olan " + orN(by.length) + " kurum gösterilir.",
      "Olay eşleştirmesini bilgisayar yaptı ve elle denetlenmedi; bazı eşleşen başlıklar farklı olaylar olabilir. Sol tarafta az kurum olduğu için sol–sağ karşılaştırması zayıftır."], "deaths") };
}
/* 18. "kadın" before a job. The stories' subjects were read by an AI (data/woman_job_topics.tsv), hence the badge. */
var SZ_TOPIC = [["crime", "saldırı, kaza, suç", "sz-warm", "raise"], ["support", "destek, eğitim, toplantı", "sz-cool", "raise"], ["first", "“ilk kadın” haberi", "ink", "paper"], ["other", "başka", "line2", "ink"]];
function szTitles() {
  var X = D.HC["18_titles"]; if (!X || !X.woman_stories) return null;
  var all = X.woman_stories + X.man_stories, J = X.jobs, top = Object.keys(J).filter(function (j) { return J[j].woman_stories - J[j].topics.unread >= 15; });
  var share = function (t) { var n = SZ_TOPIC.reduce(function (a, k) { return a + t[k[0]]; }, 0); return { n: n, v: SZ_TOPIC.map(function (k) { return n ? t[k[0]] / n : 0; }) }; };
  var row = function (label, t) { var s = share(t); return { label: label, n: s.n, v: s.v }; }, d = J["sürücü"], g = J["girişimci"];
  return { id: "sozcuk-meslek", t: "Meslek adları",
    q: "Mesleğin önüne hangi cinsiyet yazılıyor?", a: "Neredeyse hep “kadın”; “erkek” çok seyrek.", s: "Sol–sağ değil, kadın–erkek karşılaştırması",
    of: "Mesleğin önüne cinsiyet yazan haberler", bars: [{ t: "“Kadın”", k: X.woman_stories, n: all, c: "var(--ink)" }, { t: "“Erkek”", k: X.man_stories, n: all, c: "var(--muted)" }],
    claim: "Başlıklar <b>" + orN(X.woman_stories) + "</b> haberde mesleğin önüne “kadın”, yalnız <b>" + orN(X.man_stories) + "</b> haberde “erkek” yazdı." +
      (d && g ? " “Kadın sürücü” en çok kaza ve kavga haberinde (<b>" + orN(d.woman_stories) + "</b> haberin <b>" + orNS(d.topics.crime) + "</b>), “kadın girişimci” en çok destek haberinde (<b>" + orN(g.woman_stories) + "</b> haberin <b>" + orNS(g.topics.support) + "</b>) geçiyor." : ""),
    viz: szEx("“<mark>Kadın sürücü</mark> kaza yaptı” cinsiyeti yazıyor; “Sürücü kaza yaptı” yazmıyor.") +
      '<h4 class="sz-h">“Kadın” yazılan haberler neyle ilgili? ' + yzBadge() + "</h4>" + szStack([row("Tümü", X.topics)].concat(top.map(function (j) { return row(j, J[j].topics); })), SZ_TOPIC.map(function (k) { return { t: k[1], c: "var(--" + k[2] + ")", ink: "var(--" + k[3] + ")" }; })) +
      '<p class="sz-cap">En az 15 haberi olan meslekler. Haberlerin konusunu bir yapay zekâ tek tek okuyarak ayırdı; elle denetlenmedi.</p>',
    read: "Her satır bir meslek, her renk haber konusu. Aynı haberi veren kurumlar tek haber sayıldı; yoksa çok kopyalanan bir haber bütün satırı doldururdu.",
    means: "Cinsiyet yalnız kadınlarda yazılınca, mesleğin “olağan” sahibi erkekmiş gibi görünür. Sayılar bunun nedenini söylemez: bazı mesleklerde kadın azdır ve “ilk kadın” haberi tam da bunu anlatır, bazı haberlerde ise (kadın girişimcilere destek gibi) cinsiyet haberin konusudur.",
    table: vzTable(["Meslek", "Mesleği anan başlık", "“Kadın” (haber)", "“Erkek” (haber)"].concat(SZ_TOPIC.map(function (k) { return k[1]; })), Object.keys(J).map(function (j) { return [j, orN(J[j].named), orN(J[j].woman_stories), orN(J[j].man_stories)].concat(SZ_TOPIC.map(function (k) { return orN(J[j].topics[k[0]]); })); })),
    how: szHow([orN(X.jobs_listed) + " meslek ve görev adı arandı; adı geçen başlık " + orN(X.named) + ". Spor haberleri sayılmadı, çünkü orada “kadın” ve “erkek” takım adıdır. “Kadın” ya da “erkek” sözcüğü mesleğin hemen önünde olmalı.",
      "Aynı olaydaki ya da altı gün içinde sözcüklerinin çoğu ortak olan başlıklar tek haber sayıldı. İki mesleği birden anan haber iki kez sayılır.",
      "“Gözaltına alınan kadın polise direndi” gibi, kadın ile meslek sahibinin ayrı kişiler olduğu başlıklar çıkarıldı." + (X.topics.unread ? " Konusu henüz okunmamış " + orN(X.topics.unread) + " haber grafikte yok." : "")], "titles") };
}
function szWire(root) {
  if (root._sz) return; root._sz = 1;
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest && ev.target.closest("[data-sz-outlet]"); if (!b) return;
    [].forEach.call(root.querySelectorAll("[data-sz-outlet]"), function (x) { x.setAttribute("aria-pressed", x === b); });
    vzSwap(document.getElementById("sz-outlet"), szOutlet(b.getAttribute("data-sz-outlet")));
  });
}

/* ------------------------------------------------------------------ D3 drawings */
/* Mirror bars on one scale: rows [{label, l, r, tip}], sides [left title, right title], fmt(value). */
function szMirror(box, T, rows, sides, fmt) {
  var W = Math.max(300, Math.min(1100, box.clientWidth || 720)), narrow = W < 520, rh = 30, m = { t: 28, r: 48, b: 6, l: narrow ? 104 : 150 }, H = m.t + rows.length * rh + m.b;
  if (rows.length < 5) m.l = 56;
  var mx = d3.max(rows, function (r) { return Math.max(r.l, r.r); }), x = d3.scaleLinear([-mx, mx], [m.l + 44, W - m.r]);
  var y = d3.scaleBand(rows.map(function (r) { return r.label; }), [m.t, H - m.b]).padding(.4);
  var svg = d3.create("svg").attr("viewBox", [0, 0, W, H]).attr("class", "ai-svg");
  sides.forEach(function (s, i) { svg.append("text").attr("class", "ai-axt").attr("x", x(0) + (i ? 8 : -8)).attr("y", 14).attr("text-anchor", i ? "start" : "end").text(i ? s + " →" : "← " + s); });
  var g = svg.append("g").selectAll("g").data(rows).join("g").attr("tabindex", 0).attr("data-tip", function (r) { return "<span class='k'>" + esc(r.label) + "</span>" + r.tip; })
    .attr("aria-label", function (r) { return r.label + ": " + sides[0] + " " + fmt(r.l) + ", " + sides[1] + " " + fmt(r.r); });
  g.append("rect").attr("width", W).attr("y", function (r) { return y(r.label) - 6; }).attr("height", y.bandwidth() + 12).attr("fill", "transparent");
  [["l", -1, "var(--sz-cool)"], ["r", 1, "var(--sz-warm)"]].forEach(function (d) {
    g.append("rect").attr("y", function (r) { return y(r.label); }).attr("height", y.bandwidth()).attr("rx", 3).style("fill", d[2])
      .attr("x", function (r) { return d[1] < 0 ? x(-r[d[0]]) : x(0) + 1; }).attr("width", function (r) { return Math.max(0, Math.abs(x(r[d[0]]) - x(0)) - 1); });
    g.append("text").attr("class", "ai-lab").attr("y", function (r) { return y(r.label) + y.bandwidth() / 2 + 4; }).attr("text-anchor", d[1] < 0 ? "end" : "start")
      .attr("x", function (r) { return x(d[1] * r[d[0]]) + 6 * d[1]; }).text(function (r) { return fmt(r[d[0]]); });
  });
  svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", m.t - 4).attr("y2", H).attr("stroke", T.ink2);
  g.append("text").attr("class", "ai-lab").attr("y", function (r) { return y(r.label) + y.bandwidth() / 2 + 4; }).text(function (r) { return r.label; });
  box.append(svg.node());
}
AI_DRAW.edits = function (box, T) {
  szMirror(box, T, szEditRows().map(function (r) { return { label: srcName(r.s), l: r.soft, r: r.hard, tip: orN(r.n) + " sözü değişen başlık<br>Yumuşadı " + orP(r.soft) + "<br>Sertleşti " + orP(r.hard) }; }), ["yumuşadı", "sertleşti"], orPc);
};
AI_DRAW.price = function (box, T) {
  var X = D.HC["15_economy"], ten = function (v) { return dec(1e4 * v, 0); }, tip = function (t, x) { return t + ": " + orN(x.k) + " başlık, 10 binde " + ten(x.rate) + " (%95 aralık " + ten(x.ci95[0]) + "–" + ten(x.ci95[1]) + ")"; };
  szMirror(box, T, SZ_BLOCS.map(function (b) { var o = X.opening.blocs[b[0]], p = X.price.blocs[b[0]]; return { label: b[1], l: o.rate, r: p.rate, tip: tip("Açılış", o) + "<br>" + tip("Fiyat artışı", p) }; }), ["açılış, temel atma", "fiyat artışı"], ten);
};
/* One lane per side, a dot per outlet at its gap; dots that would overlap move up or down only. */
AI_DRAW.olum = function (box, T) {
  var O = D.HC["17_death_verb"].page.outlets, W = Math.max(300, Math.min(1100, box.clientWidth || 720)), lh = 64, m = { t: 8, r: 14, b: 40, l: 92 }, H = m.t + SZ_LANES.length * lh + m.b, r = 6;
  var mx = d3.max(Object.keys(O), function (s) { return Math.abs(O[s].gap); }), x = d3.scaleLinear([-mx, mx], [m.l + r, W - m.r - r]).nice();
  var svg = d3.create("svg").attr("viewBox", [0, 0, W, H]).attr("class", "ai-svg");
  x.ticks(W < 520 ? 4 : 8).forEach(function (v) {
    svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", m.t).attr("y2", H - m.b).attr("stroke", v ? T.line : T.ink2);
    svg.append("text").attr("class", "ai-lab").attr("x", x(v)).attr("y", H - m.b + 16).attr("text-anchor", "middle").text(szPts(v));
  });
  svg.append("text").attr("class", "ai-axt").attr("x", x(0) - 8).attr("y", H - 6).attr("text-anchor", "end").text("← daha seyrek");
  svg.append("text").attr("class", "ai-axt").attr("x", x(0) + 8).attr("y", H - 6).text("daha sık →");
  SZ_LANES.forEach(function (l, i) {
    var cy = m.t + lh * (i + .5), placed = [];
    svg.append("text").attr("class", "ai-lab").attr("x", 0).attr("y", cy + 4).text(l[1]);
    Object.keys(O).filter(function (s) { return O[s].bloc === l[0]; }).sort(function (a, b) { return O[a].gap - O[b].gap; }).forEach(function (s) {
      var px = x(O[s].gap), dy = 0;
      for (var k = 0; k < 9; k++) {
        var c = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (r + 2);
        if (!placed.some(function (p) { return Math.hypot(p[0] - px, p[1] - c) < 2 * r; })) { dy = c; break; }
      }
      placed.push([px, dy]);
      var o = O[s];
      svg.append("circle").attr("cx", px).attr("cy", cy + dy).attr("r", r).style("fill", szBloc(o.bloc)).attr("tabindex", 0)
        .attr("data-tip", "<span class='k'>" + esc(srcName(s)) + "</span>Kendisi " + orPc(o.own) + ", ötekiler " + orPc(o.others) + " “öldü”<br>" + orN(o.n) + " ortak olay")
        .attr("aria-label", srcName(s) + ": " + szPts(o.gap) + " puan");
    });
  });
  box.append(svg.node());
};
/* ------------------------------------------------------------------ page */
function szSides(m) { return szCells(m).filter(function (c) { return c.t !== "Orta"; }); }
/* The two compared shares, all rows on one 0–100 % scale; without both counts the row keeps only its answer. */
function szPair(f) {
  if (!f.bars.every(function (b) { return b.n > 0; })) return "";
  return '<span class="sz-pair"><small>' + f.of + "</small>" + f.bars.map(function (b) {
    return '<span class="sz-pb"><span>' + b.t + '</span><i><u style="width:' + 100 * b.k / b.n + "%;background:" + b.c + '"></u></i><b>' + orPc(b.k / b.n) + "</b></span>";
  }).join(" ") + "</span>";
}
/* The questions, their short answers with the two numbers behind each, and how sure each one is, before the detail. */
function szIntro(finds) {
  var g = D.WG && D.WG.measures, open = g ? Object.keys(SZ_GATE).filter(function (k) { return k !== "party" && g[SZ_GATE[k]] && g[SZ_GATE[k]].public; }).length : 0;
  return "<section>" + pHead("Kısaca", orCount(finds.length)) + '<ol class="sz-led" data-m="led">' + finds.map(function (f) {
    return '<li><a' + orGoAttr(f.id) + '><span class="sz-qa"><span>' + f.q + "</span> <strong>" + f.a + "</strong> <small>" +
      (f.w ? "Aynı haberde de fark var mı? " + szChip(f.w) : esc(f.s)) + "</small></span> " + szPair(f) + '<span class="sz-go" aria-hidden="true">↓</span></a></li>';
  }).join("") + '</ol><p class="sz-cap">' + (open ? "Elle denetlenen ölçü: " + open + " / " + finds.length + ". Ötekiler " : "Henüz elle denetlenmedi: sayılar ") + 'ham sayımdır, kesin bulgu değildir (<a class="lnk" href="#/yontem?s=sinir">yayın koşulları</a>).</p>' +
    '<details class="v7-how"><summary>“Aynı haberde de” ne demek?</summary><p>Sol ve sağ kurumlar aynı olayı verdiğinde fark sürüyor mu? “Belli değil” ise fark, iki tarafın farklı haberleri seçmesinden gelebilir.</p></details>' +
    (D.MC ? '<p class="sz-cap">Soruşturulan belediyenin partisi yazılıyor mu? Yanıtı <a class="lnk" href="#/siyaset?t=belediye&f=belediye-parti">Siyaset › Belediyeler</a> sayfasında.</p>' : "") + "</section>";
}
