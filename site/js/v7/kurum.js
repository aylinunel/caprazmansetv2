/* v7 Kurumlar: outlet-page findings, each linking to the finding page that holds the full chart. */
function kuLink(page, id, text) { return '<a class="lnk" href="#' + page + "&f=" + id + '">' + text + "</a>"; }
function kuName(k) { var b = BIA[k]; return b ? b.tr + " (" + b.en + ")" : k; }
/* Fingerprint rows: how often the outlet's political headlines trigger each structure, against all outlets (ratio 1 = average). */
function fpCounts() {
  return wholeTotal("fp", function () {
    var o = { pol: 0, all: {}, by: {} };
    D.A.forEach(function (x) {
      if (!x.p) return; o.pol++;
      x.k.forEach(function (c) { var m = o.by[x.s] = o.by[x.s] || {}; o.all[c] = (o.all[c] || 0) + 1; m[c] = (m[c] || 0) + 1; });
    });
    return o;
  });
}
function kuFp(k) {
  var F = fpCounts(), st = STAT[k], corpusPol = F.pol, corpusRate = F.all, mine = F.by[k] || {};
  return Object.keys(mine).map(function (c) {
    var mr = mine[c] / Math.max(1, st.pol), ar = corpusRate[c] / Math.max(1, corpusPol), v = ar ? mr / ar : 0;
    return { k: c, n: mine[c], value: +v.toFixed(2), display: dec(v, 1) + "×", label: BIA[c] ? BIA[c].en : c,
      tip: "<span class='k'>" + esc(BIA[c] ? BIA[c].en : c) + "</span>" + mine[c] + " başlıkta · bütün haberlerin ortalamasının " + dec(v, 1) + " katı" };
  }).sort(function (x, y) { return y.value - x.value; });
}
/* Loaded-language row for the outlet and its bloc's mean (null without 20 political headlines or without a placement). */
function kuDil(k) {
  var ok = function (s) { return STAT[s] && STAT[s].pol >= 20 && SRC[s]; }, p = STAT[k], n = 0, sum = 0;
  if (ACT5.indexOf(k) < 0 || !ok(k)) return null;
  ACT5.forEach(function (s) { if (ok(s) && bloc(s) === bloc(k)) { n += STAT[s].pol; sum += STAT[s].sum; } });
  return { row: { n: p.pol, mean: p.mean }, bl: SRC[k].lean != null && bloc(k) !== "none" ? sum / n : null };
}
function kuFirst(k) {
  var o = (V5.leadLag || {}).outlets || {}, ll = o[k];
  if (!ll || ll.firstShare == null) return null;
  var xs = Object.keys(o).filter(function (s) { return o[s].firstShare != null; }).map(function (s) { return o[s].firstShare; });
  return { v: ll.firstShare, med: median5(xs) };
}
/* Titles before power holders' names: this outlet's share per person it names in 20+ headlines, and the outlets' median. */
function respectTot() { return wholeTotal("respect", function () { return respectCounts(D.A); }); }
function kuRespect(k) {
  var R = respectTot(), mine = R[k] || {}, ok = function (s, a) { return R[s] && R[s][a] && R[s][a][1] >= 20; };
  return RESPECT_ACTORS.filter(function (x) { return ok(k, x[0]); }).map(function (x) {
    return { name: x[1], n: mine[x[0]][1], v: mine[x[0]][0] / mine[x[0]][1],
      med: median5(Object.keys(R).filter(function (s) { return ok(s, x[0]); }).map(function (s) { return R[s][x[0]][0] / R[s][x[0]][1]; })) };
  }).sort(function (a, b) { return b.n - a.n; });
}
/* Wording marks (lab measures 1-3, 5): this outlet's share of its headlines with each mark, and the median of outlets with 30+ relevant headlines. */
function grammarTot() { return wholeTotal("grammar", function () { return grammarCounts(D.A); }); }
var KUGRAM_ROWS = [["agentless", "fail belirsiz ölüm"], ["evidential", "duyuma dayalı"], ["own", "kendi tırnağı"], ["reported", "aktarılan tırnak"], ["attributed", "kaynak belirtilmiş"]];
function kuGrammar(k) {
  var G = grammarTot(), mine = G[k], ok = function (s, f) { return G[s][f][1] >= 30; };
  if (!mine) return [];
  return KUGRAM_ROWS.filter(function (x) { return ok(k, x[0]); }).map(function (x) {
    return { f: x[0], name: x[1], n: mine[x[0]][1], hit: mine[x[0]][0], v: mine[x[0]][0] / mine[x[0]][1],
      med: median5(Object.keys(G).filter(function (s) { return ok(s, x[0]); }).map(function (s) { return G[s][x[0]][0] / G[s][x[0]][1]; })) };
  });
}
function kurumFindings7(s) {
  var evs = orEvents(), mine = evs.filter(function (e) { return e.s.indexOf(s) >= 0; }), L = [], blocks = "";
  if (!mine.length) return "";
  L.push(kuLink("/gundem?t=kor", "secim-kapsama", "Olay kapsamı") + ": " + orN(evs.length) + " olayın " + orN(mine.length) + " tanesini verdi (" + orPc(mine.length / evs.length) + ").");
  var bs = evs.filter(function (e) { return e.bs; }), bsm = bs.filter(function (e) { return e.s.indexOf(s) >= 0; });
  if (bs.length) L.push(kuLink("/gundem?t=kor", "secim-kor", "Kör nokta olayları") + ": tek taraflı kalan " + orN(bs.length) + " olayın " + orN(bsm.length) + " tanesinde yer aldı.");
  var r = bg7Rates()[s];
  if (r && r.cov >= 5) L.push(kuLink("/anlatim?t=teknik", "dil-yz-kavram", "YZ incelemesi") + " " + yzBadge() + ": incelenen " + orN(r.cov) + " olayın " + orN(r.hit) +
    bg7loc(r.hit) + " başlığı YZ incelemesinde kanıt olarak alıntılandı (" + orPc(r.rate) + "). Alıntı bir yanlılık hükmü değildir.");
  var og = CM3.ownerGroups(D).filter(function (g) { return g.members.indexOf(s) >= 0; })[0];
  if (og) {
    var gk = {}; CM3.ownerGroups(D).forEach(function (g) { g.members.forEach(function (m) { gk[m] = g.key; }); });
    var os = ownerSameText(evs, ART, s, function (o) { return gk[o] || ""; });
    if (os.same.n >= 20 && os.diff.n) L.push("Sahip: " + esc(og.label) + " çatısındaki " + og.members.filter(function (m) { return m !== s; }).map(srcA).join(", ") +
      " ile ortak olaylarda aynı başlık metnini kullanma oranı %" + dec(100 * os.same.k / os.same.n, 1) + " (" + orN(os.same.n) + " kurum-olay çifti); başka sahipli kurumlarla " +
      "%" + dec(100 * os.diff.k / os.diff.n, 1) + ". Büyük/küçük harf ve noktalama farkı sayılmadı. Bu oran bir nedeni göstermez.");
  }
  var A = ADV && ADV.agenda, name = srcName(s);
  if (A && A.phi[s]) {
    var nb = A.order.filter(function (x) { return x !== s; }).sort(function (a, b) { return A.phi[s][b] - A.phi[s][a]; }).slice(0, 7);
    blocks += findingBlock({ id: "kurum-gundem", claim: "Haber yaptığı olaylar bu kurumunkilerle en çok örtüşen yedi kurum.",
      viz: g6Box("agenda", s, "Bu kurumun gündem komşuları ağı"),
      read: "Yakın ve kalın çizgili olanlar daha benzer; kesikli çizgi, benzerliğin tesadüften ayırt edilemeyecek kadar küçük olduğunu gösterir. " + kuLink("/gundem?t=ortak", "secim-gundem", "Bütün ağ"),
      table: vzTable(["Kurum", "Ortak olay", "Gündem benzerliği (φ)"], nb.map(function (x) { return [srcName(x), orShared(s, x), dec(A.phi[s][x], 2)]; })),
      how: "Benzerlik, iki kurumun aynı olayları ne ölçüde seçtiğine bakar; ayrıntı için " + kuLink("/gundem?t=ortak", "secim-gundem", "Ortak gündem") + "." });
  }
  var dl = kuDil(s);
  if (dl) blocks += findingBlock({ id: "kurum-dil",
    claim: "Siyasi başlıklarda ortalama yüklü dil puanı " + dec(dl.row.mean, 1) + (dl.bl != null ? "; kendi bloğunun ortalaması " + dec(dl.bl, 1) : "") + " (" + orN(dl.row.n) + " başlık).",
    viz: fig("cdil", "bu kurum ve kendi bloğu · 0–100"),
    read: "Nokta bu kurum" + (dl.bl != null ? ", dikey çizgi kendi bloğunun ortalaması" : "") + ". " + kuLink("/anlatim?t=yuklu", "kurum-ortalama", "Bütün kurumlarla yüklü dil →"),
    table: vzTable(["", "Ortalama", "Başlık"], [[name, dec(dl.row.mean, 1), orN(dl.row.n)]].concat(dl.bl != null ? [["Kendi bloğu", dec(dl.bl, 1), ""]] : [])) });
  var rs = kuRespect(s);
  if (rs.length) blocks += findingBlock({ id: "kurum-unvan",
    claim: "<b>" + esc(rs[0].name) + "</b> adının geçtiği başlıklarının " + orPcS(rs[0].v, "de") + " adın önünde bir unvan var; kurumların ortancası " + orPc(rs[0].med) + ".",
    viz: fig("cunvan", "unvanla anma payı · bu kurum ve kurumların ortancası"),
    read: "Nokta bu kurum, dikey çizgi kurumların ortancası. Unvan, adın hemen önündeki “Cumhurbaşkanı”, “Başkan”, “Genel Başkanı”, “Bakanı” ya da “lideri”dir; “Başkan Erdoğan” da unvanlı sayılır. Yalnızca kişiyi en az 20 başlıkta anan kurumlar karşılaştırılır.",
    table: vzTable(["Kişi", "Başlık", "Unvanla", "Kurumların ortancası"], rs.map(function (r) { return [r.name, orN(r.n), orPc(r.v), orPc(r.med)]; })),
    how: "Bütün başlıklar sayılır; aynı olaydaki sol ve sağ kurumların farkı ayrıca ölçüldü (validation/turkishlab, ölçüm 8). Kurumların yazım kılavuzu da bu payı etkiler." });
  var gr = kuGrammar(s);
  if (gr.length) blocks += findingBlock({ id: "kurum-dilbilgisi",
    claim: "Başlıklarda söz kalıpları: " + gr.map(function (r) { return r.name + " " + orPc(r.v) + " (ortanca " + orPc(r.med) + ")"; }).join("; ") + ".",
    viz: fig("cgram", "başlıkların payı · bu kurum ve kurumların ortancası"),
    read: "Nokta bu kurum, dikey çizgi kurumların ortancası. “Fail belirsiz ölüm”, “hayatını kaybetti” gibi kimin yaptığını yazmayan ölüm başlıklarının, ölüm geçen bütün başlıklara oranı; diğerleri tüm Türkçe başlıkların payı. “Duyuma dayalı”: iddia, “göre”, bildirildi gibi kalıplar; “kendi tırnağı”: konuşan belirtilmeden tırnağa alınan söz; “aktarılan tırnak”: konuşana ya da söze bağlanan tırnak; “kaynak belirtilmiş”: başlıkta konuşan ya da kaynak var. En az 30 ilgili başlığı olan kurumlar karşılaştırılır.",
    table: vzTable(["Kalıp", "Başlık", "Bu kurum", "Kurumların ortancası"], gr.map(function (r) { return [r.name, orN(r.n), orPc(r.v), orPc(r.med)]; })),
    how: "Kalıplar sözlükle işaretlenir (validation/turkishlab); bir kalıp tek başına niyet göstermez, kurumlar arası fark başlık yazım alışkanlığını da yansıtır." });
  var fp = STAT[s].pol < 20 ? [] : kuFp(s).filter(function (x) { return x.value > 0; }), top = fp.filter(function (x) { return x.n >= 5; })[0];
  if (fp.length) blocks += findingBlock({ id: "kurum-parmak",
    claim: top && top.value >= 1.5 ? "En belirgin farkı <b>" + esc(kuName(top.k)) + "</b> yapısında: bu kurum ona bütün haberlerin ortalamasından " + dec(top.value, 1) + " kat sık başvuruyor." :
      (fp[0].value >= 1.5 ? "En az beş başlıkta görülen hiçbir" : "Hiçbir") + " yapıya bütün haberlerin ortalamasından belirgin biçimde sık başvurmuyor.",
    viz: fig("cfp", "bu kurum ÷ bütün haberlerin ortalaması"),
    read: "Bir yapının oranı, bu kurumun siyasi başlıklarındaki görülme payının bütün kurumların payına bölünmesiyle bulunur. 1× ortalama demektir; 2×, o yapıya iki kat sık başvurulduğu. Sayı yerine oran kullanılır, çünkü çok haber veren kurum her şeyden daha çok tetikler.",
    table: vzTable(["Yapı", "Başlık", "Ortalamanın katı"], fp.map(function (x) { return [x.label, x.n, x.display]; })) });
  var fs = kuFirst(s);
  if (fs && mine.length >= 20) blocks += findingBlock({ id: "kurum-ilk",
    claim: "Verdiği olayların " + orPcS(fs.v, "de") + " ilk o verdi.",
    viz: fig("cfirst", "ilk veren payı · bu kurum ve kurumların ortancası"),
    read: "Nokta bu kurum, dikey çizgi kurumların ortancası (" + orPc(fs.med) + "). " + kuLink("/gundem?t=once", "hiz-ilk", "Bütün kurumlarla ilk veren payı →"),
    table: vzTable(["", "İlk veren payı"], [[name, orPc(fs.v)], ["Kurumların ortancası", orPc(fs.med)]]) });
  return '<div class="v7-kurum-lines">' + blocks + '<section class="sec v7-more">' + pHead(name, "Diğer sayılar") + '<ul class="or-how">' +
    L.map(function (x) { return "<li" + (x.indexOf("yz-badge") >= 0 ? ' class="yz"' : "") + ">" + x + "</li>"; }).join("") + "</ul></section></div>";
}
