/* v7 "Düz çizgi": one line per outlet (or per finding) running through four stages, one stage open at a time. Used for the worked example
   (#/anlati?t=nasil) and the key findings (#/anlati?t=sezon). czBox() leaves a placeholder and a table twin; czMount() draws once D3 is there.
   The panel-widens-on-choice mechanic is adapted from:
   From Uiverse.io by kamehame-ha - https://uiverse.io/kamehame-ha/chilly-snake-91
   MIT License, Copyright (c) kamehame-ha (kameHame HA) */
var CZ_Q = { frame: "Bu ne tür bir hikâye?", hero: "Merkezde kim var?", blame: "Kim sorumlu?", cause: "Neden oldu?", cons: "Hangi sonuç önde?",
  aff: "Kim etkilendi?", sol: "Ne yapılmalı?", moral: "Hangi değer önde?", start: "Hikâye nerede başlıyor?" };
var CZ_D = { frame: "Çerçeve", hero: "Aktör", blame: "Sorumlu", cause: "Neden", cons: "Sonuç", aff: "Etkilenen", sol: "Çözüm", moral: "Değer", start: "Başlangıç" };
var CZ_FILL = { frame: "olayın ne tür bir hikâye olduğunu daha sık belli ediyor", hero: "başlığın merkezine daha sık bir aktör koyuyor",
  blame: "başlıkta daha sık bir sorumlu gösteriyor", cause: "olayın nedenini daha sık söylüyor", cons: "olayın sonucunu daha sık söylüyor",
  aff: "olaydan kimin etkilendiğini daha sık söylüyor", sol: "ne yapılması gerektiğini daha sık söylüyor",
  moral: "olayı daha sık bir değer üzerinden tartıyor", start: "hikâyenin nerede başladığını daha sık söylüyor" };
var CZ_SKIP = { frame: "olayın ne tür bir hikâye olduğunu", hero: "başlığın merkezinde kimin olduğunu", blame: "kimin sorumlu olduğunu", cause: "olayın nedenini",
  cons: "olayın sonucunu", aff: "olaydan kimin etkilendiğini", sol: "ne yapılması gerektiğini", moral: "olayın hangi değer üzerinden tartıldığını", start: "hikâyenin nerede başladığını" };
var CZ_MAX = 14; /* findings shown: each needs a 44px row */
var CZ_NONE = "başlıkta yok", CZ_HEAD = 60, CZ_H = 656, CZ_PH = 800; /* header and stage height; below CZ_PH px the phone layout */

function czDot(b) { return '<i class="cz-dot ' + b + '" style="--c:' + AN_SC[b] + '"></i>'; }
function czVal(v) { return v ? esc(v) : "<em>" + CZ_NONE + "</em>"; }
function czP(cls, html) { return "<p" + (cls ? ' class="' + cls + '"' : "") + ">" + html + "</p>"; }
function czBig(v) { return czP(v.length > 16 ? "bg h2" : "bg", czVal(v)); } /* a long answer in the smaller size stays on one line */
function czText(s) { return esc(String(s || "").replace(/ — /g, ": ")); }
function czCell(k, v) { return "<div>" + CZ_Q[k] + '<span class="v' + (v ? "" : " no") + '">' + esc(v || CZ_NONE) + "</span></div>"; }
function czLineKey(items) { return items.map(function (x) { return "<span>" + x + "</span>"; }).join(""); }
function czBox(kind, table) {
  return '<div class="cz" data-cz="' + kind + '"><p class="ai-wait">Çizgiler çiziliyor…</p></div><details class="v7-tbl cz-tbl"><summary>Tabloyu göster</summary>' + table + "</details>";
}

/* ---------------------------------------------------------------- worked example: one shared fact, one line per outlet */
var CZ_EX = { key: "girne", h: "Aynı gemi, dokuz soru, on iki hikâye", fact: "8 ölü, 20 kayıp", more: "Enkaz 550 metrede.", first: "sabah" };
function czExampleData() {
  var key = D.N[CZ_EX.key] ? CZ_EX.key : Object.keys(D.N)[0], n = D.N[key];
  return n && (n.rows || []).length > 1 ? { key: key, n: n, x: key === CZ_EX.key ? CZ_EX : { h: narrName(key), fact: "Tek olay", more: "", first: "" } } : null;
}
function anExample() {
  var E = czExampleData(); if (!E) return "";
  var rows = orderOutlets(E.n.rows, v7Lean), hand = E.n.status !== "agent_coded";
  return '<div class="an-ex" id="an-ornek"><p class="an-kick">Bir örnek · ' + (hand ? "elle" : "yapay zekâ ile") + ' kodlandı</p><h3 class="cz-h">' + esc(E.x.h) + "</h3>" +
    (E.n.q && E.n.q.happened ? czP("cz-lede", czText(E.n.q.happened)) : "") +
    czBox("ornek", vzTable(["Kurum", "Yerleşim"].concat(NORD.map(anDim)), rows.map(function (r) {
      return [srcName(r.s), SIDE[bloc(r.s)]].concat(NORD.map(function (d) { return anVal(r, d) || CZ_NONE; }));
    }))) +
    czP("cz-foot", (rows.some(function (r) { return r.hl; }) ? "" : "Bu örnekte başlık metinleri yer almıyor; gördükleriniz " + (hand ? "elle" : "yapay zekâ ile") + " kodlanmış yanıtlardır. ") + "Yerleşim iyi ya da kötü demek değildir.") +
    (E.n.ev && EV[E.n.ev] ? '<p><a class="lnk" href="#/olay?e=' + encodeURIComponent(E.n.ev) + '">Olayın bütün başlıkları →</a></p>' : "") + "</div>";
}
function czExample() {
  var E = czExampleData(), q = E.n.q || {}, N = E.n.rows.length;
  var ans = function (r) { return NORD.filter(function (d) { return r[d]; }).length; };
  var all = orderOutlets(E.n.rows, v7Lean).map(function (o) {
    var r = { s: o.s, name: srcName(o.s), side: bloc(o.s) }; NORD.forEach(function (d) { r[d] = anVal(o, d); }); return r;
  });
  var none = all.filter(function (r) { return !r.sol; });
  /* outlets without a solution last, so their lines meet at the bottom */
  var rows = all.filter(function (r) { return r.sol; }).concat(none).map(function (r, i) {
    r.i = i; r.sub = V7_BL[r.side]; r.aria = r.name + ", " + V7_BL[r.side] + ": çerçeve " + (r.frame || CZ_NONE) + ", çözüm " + (r.sol || CZ_NONE); return r;
  });
  var bead = function (xa, xb, i) { return xa + (xb - xa) * (i + .5) / NORD.length; };
  var differ = q.differ ? "<p><strong>Ayrışan ne?</strong><br>" + czText(q.differ) + "</p>" : "";
  var agree = q.agree ? "<p><strong>Ayrışmayan ne?</strong><br>" + czText(q.agree) + "</p>" : "";
  var fact = E.x.fact + (E.x.more ? ". " + E.x.more : "");
  return { rows: rows, first: Math.max(0, rows.map(function (r) { return r.s; }).indexOf(E.x.first)), open: 2, LY: 88, pick: "Bir kurum seçin",
    key: czLineKey([czDot("left") + "sol", czDot("right") + "sağ"].concat(
      ["mid", "none"].filter(function (b) { return rows.some(function (r) { return r.side === b; }); }).map(function (b) { return czDot(b) + V7_BL[b]; }),
      ['<i class="key-l"></i>her çizgi bir kurum', '<i class="key-b"><i></i></i>çizgi kopuyor: yanıt başlıkta yok'])),
    say: function (r) { return r.frame ? r.name + " olayı “" + r.frame + "” olarak çerçeveliyor" : r.name + " başlığında belli bir çerçeve yok"; },
    count: function (r) {
      var mean = d3.mean(rows.filter(function (x) { return x !== r; }), ans);
      return "<b>" + NORD.length + " sorudan " + ans(r) + "</b> tanesi yanıtlı; öteki kurumların ortalaması <b>" + mean.toFixed(1).replace(".", ",") + "</b>. Öne çıkan çözüm: <b>" + esc(r.sol || CZ_NONE) + "</b>.";
    },
    stages: [
      { n: "Olgu", s: "herkeste aynı", all: true, key: function () { return "x"; },
        dt: function (r, op, ph) {
          return op ? { up: "<p>Herkeste aynı olgu</p>" + czP("se big", ph ? esc(fact) : czText(q.happened || fact)), lo: agree + (ph ? "" : differ) } :
            { up: '<span class="se">' + esc(E.x.fact) + "</span>", lo: N + " çizgi, tek olgu" };
        } },
      { n: "Sorular", s: "yanıtlı mı, boş mu", key: function (r) { return r.i; },
        gaps: function (r, xa, xb) { return NORD.map(function (d, i) { var x = bead(xa, xb, i); return r[d] ? null : [x - 6, x + 6]; }).filter(Boolean); },
        make: function (g) {
          g.selectAll("circle").data(function (r) { return NORD.map(function (d) { return { r: r, d: d }; }); }).join("circle")
            .attr("class", function (x) { return "bd" + (x.r[x.d] ? "" : " no"); });
        },
        draw: function (g, r, xa, xb, y, c) {
          var same = function (x) { return !!r[x.d] && c.sel[x.d] === r[x.d]; };
          g.selectAll("circle").attr("cx", function (x, i) { return bead(xa, xb, i); }).attr("cy", y).classed("sm", same)
            .attr("r", function (x) { return c.thin ? 0 : c.on && c.op ? 5 : c.op && same(x) ? 4.5 : 3; });
        },
        lb: function (r, op, ph) { return ph && !op ? String(ans(r)) : ""; },
        dt: function (r, op) {
          var gone = NORD.filter(function (d) { return !r[d]; });
          return op ? { up: "<p><strong class=\"lg\">Aynı dokuz soru, " + ans(r) + " yanıt</strong><br>Başka satırdaki parlak nokta: " + esc(r.name) + " ile aynı yanıt.</p>" +
              '<p class="wk" style="--n:' + NORD.length + '">' + NORD.map(function (d, i) { return "<span>" + (i + 1) + "</span>"; }).join("") + "</p>",
            lo: '<div class="g3">' + NORD.map(function (d, i) { return "<div>" + (i + 1) + " " + CZ_D[d] + '<span class="v s' + (r[d] ? "" : " no") + '">' + esc(r[d] || CZ_NONE) + "</span></div>"; }).join("") + "</div>" } :
            { up: "<strong>" + ans(r) + "/" + NORD.length + " yanıtlı</strong>", lo: gone.length ? "Boş: " + esc(gone.map(function (d) { return anLow(anDim(d)); }).join(", ")) : "Boş soru yok" };
        } },
      { n: "Hikâye", s: "nasıl çerçeveliyor", key: function (r) { return r.i; },
        make: function (g) { g.append("circle").attr("class", function (r) { return "nd " + (r.frame ? r.side : "no"); }); },
        draw: function (g, r, xa, xb, y, c) { czNode(g, c.op ? xb - 3 : xa + 3, y, c.on); },
        lb: function (r) { return esc(r.frame || CZ_NONE); }, no: function (r) { return !r.frame; },
        dt: function (r, op, ph) {
          return op ? { up: czP("", CZ_Q.frame) + czBig(r.frame), lo: '<div class="g2">' +
              (ph ? ["start", "cause", "blame", "cons"] : ["start", "cause", "blame", "cons", "hero", "aff"]).map(function (k) { return czCell(k, r[k]); }).join("") + "</div>" + (ph ? differ : "") } :
            { up: '<span class="se">' + czVal(r.frame) + "</span>", lo: r.start ? "Hikâye şuradan başlıyor: <strong>" + esc(r.start) + "</strong>" : "" };
        } },
      { n: "Çözüm", s: "ne yapılmalı diyor", key: function (r) { return r.sol || "-"; }, no: function (r) { return !r.sol; },
        make: function (g) { g.append("circle").attr("class", function (r) { return "nd " + (r.sol ? r.side : "no"); }); },
        draw: function (g, r, xa, xb, y, c) { czNode(g, xb - 3, y, c.on); },
        lb: function (r, op, ph) { return r.sol ? esc(r.sol) : ph ? CZ_NONE : op ? none.length + " kurumda " + CZ_NONE : CZ_NONE + " (" + none.length + ")"; },
        dt: function (r, op) {
          return op ? { up: czP("", CZ_Q.sol) + czBig(r.sol),
              lo: (r.sol ? '<div class="g2">' + czCell("blame", r.blame) + czCell("moral", r.moral) + "</div>" :
                "<p><strong>" + none.length + " çizgi burada buluşuyor:</strong> " + esc(none.map(function (x) { return x.name; }).join(", ")) + ".</p>") +
                (q.care ? "<p><strong>Neden önemli?</strong><br>" + czText(q.care) + "</p>" : "") } :
            { up: '<span class="se">' + czVal(r.sol) + "</span>", lo: r.sol ? "Sorumlu: <strong>" + esc(r.blame || CZ_NONE) + "</strong>" : none.length + " çizgi aynı boşlukta buluşuyor" };
        } }
    ] };
}
function czNode(g, x, y, on) { g.select(".nd").attr("cx", x).attr("cy", y).attr("r", on ? 5.5 : 3.5); }

/* ---------------------------------------------------------------- key findings: from a headline to its weeks */
function czSay(f) {
  if (f.kind === "fill") return srcName(f.s) + " " + CZ_FILL[f.d];
  if (f.kind === "skip") return srcName(f.s) + " " + CZ_SKIP[f.d] + " daha sık boş bırakıyor";
  return srcName(f.s) + (f.d === "frame" ? " olayı daha sık “" + f.val + "” olarak çerçeveliyor" : f.d === "hero" ? " başlığın merkezine daha sık “" + f.val + "” yanıtını koyuyor" :
    " “" + CZ_Q[f.d] + "” sorusuna daha sık “" + f.val + "” yanıtını veriyor");
}
/* narrFindings counts empty answers for skip and fill; a fill finding is told by its answered ones */
function czCounts(f) { return f.kind === "fill" ? { k: f.n - f.k, e: f.n - f.e } : { k: f.k, e: f.e }; }
function anFindings() {
  var S = anSeasonData(), F = S.find.slice(0, CZ_MAX);
  if (!F.length) return '<h3 class="an-h3">Anahtar bulgular</h3><p class="v7-note">Bu ölçütle hiçbir kurumda öteki kurumlardan belirgin biçimde ayrılan bir alışkanlık bulunmadı.</p>';
  return '<p class="an-kick">Anahtar bulgular</p><h3 class="cz-h">Kim neyi daha sık söylüyor, neyi boş bırakıyor?</h3>' +
    czP("cz-lede", (S.find.length > F.length ? "En belirgin " + F.length + " bulgu. " : "") + "Her kurum, yalnız kendi verdiği olaylarda, aynı olayları veren öteki kurumlarla karşılaştırılır.") +
    czBox("bulgu", vzTable(["Kurum", "Yerleşim", "Bulgu", "Olay", "Kurum", "Öteki kurumlar"], F.map(function (f) {
      var c = czCounts(f), k = c.k, e = c.e;
      return [srcName(f.s), SIDE[bloc(f.s)], czSay(f), f.n, k + "/" + f.n + " (" + anPct(k / f.n) + ")", anPct(e / f.n)];
    }))) + czP("cz-foot", "Oranlar neyin kaç kez kodlandığını gösterir; nedenini ya da niyeti göstermez. Suçlama, gözaltı ve sağlık haberleri örnek başlık olarak seçilmez.");
}
/* "28 Kasım–4 Aralık" counts as Aralık: consecutive weeks under one month name. */
function czMonths(weeks) {
  var out = [];
  weeks.forEach(function (w) { var m = (w[0].match(/[A-ZÇĞİÖŞÜ][a-zçğıöşü]+/g) || [""]).pop(), l = out[out.length - 1]; if (l && l[0] === m) l[1]++; else out.push([m, 1]); });
  return out;
}
function czFindings() {
  var S = anSeasonData(), KO = { fill: 0, rep: 1, skip: 2 };
  var title = function (k) { var t = narrName(k); return /^w\d+-s\d+$/i.test(t) ? "" : t; };
  var gk = function (f) { return f.kind + f.d + f.val; }, top = {};
  var F = S.find.slice(0, CZ_MAX); F.forEach(function (f) { top[gk(f)] = Math.max(top[gk(f)] || 0, Math.abs(f.z)); });
  /* the same answer side by side, so lines that meet do not cross the others */
  var rows = F.slice().sort(function (a, b) { return KO[a.kind] - KO[b.kind] || top[gk(b)] - top[gk(a)] || trCmp(gk(a), gk(b)) || Math.abs(b.z) - Math.abs(a.z); }).map(function (f, i) {
    var c = czCounts(f), k = c.k, e = c.e;
    var r = { i: i, s: f.s, name: srcName(f.s), side: bloc(f.s), sub: anDim(f.d), kind: f.kind, d: f.d, g: gk(f), n: f.n, k: k, pct: Math.round(100 * k / f.n), oth: Math.round(100 * e / f.n), exp: e, z: Math.abs(f.z),
      say: czSay(f), weeks: findingWeeks(D.N, S.weeks, f), ev: findingEvidence(D.N, S.weeks, f, title, 3) };
    r.ans = f.kind === "rep" ? "“" + esc(f.val) + "”" : CZ_D[f.d] + ": " + (f.kind === "fill" ? "yanıtlı" : "boş");
    r.did = f.kind === "rep" ? esc(anLow(anDim(f.d))) + " “" + esc(f.val) + "”" : "bu soru " + (f.kind === "fill" ? "yanıtlı" : "boş");
    r.aria = r.say + ". %" + r.pct + ", öteki kurumlar %" + r.oth; return r;
  });
  var W = S.weeks.length;
  /* opens on the clearest finding that rests on ten or more events and has an example */
  var best = rows.filter(function (r) { return r.k >= 10 && r.ev.length; }).sort(function (a, b) { return b.z - a.z; })[0], first = best ? best.i : 0;
  var px = function (xa, xb, p) { return xa + (xb - xa) * p / 100; };
  var who = function (s) { return "<strong>" + srcA(s) + "</strong>"; };
  var noEv = { up: "", m2: "", lo: "<p>Bu bulgu için yan yana gösterilebilecek uygun bir başlık çifti yok; sayılar yine de geçerli.</p>" };
  return { rows: rows, first: first, open: 0, LY: 78, Y2: 106, pick: "Bir bulgu seçin",
    key: czLineKey([czDot("left") + "sol", czDot("right") + "sağ", czDot("mid") + "merkez", czDot("none") + "yerleşimsiz", '<i class="key-l"></i>her çizgi bir bulgu', '<i class="key-t"></i>aynı olaylarda öteki kurumlar',
      '<i class="key-b"><i></i></i>soru boş', '<i class="key-l d"></i>veri olmayan hafta']),
    say: function (r) { return r.say; },
    count: function (r) {
      return "<b>" + r.n + " olaydan " + r.k + "</b> tanesinde " + r.did + " (%" + r.pct + "). Aynı olaylarda öteki kurumların oranı <b>%" + r.oth + "</b>." + (r.k < 10 ? ' <span class="cz-sm">Örnek küçük, temkinli okuyun.</span>' : "");
    },
    stages: [
      { n: "Başlık", s: "gerçek bir örnek", key: function (r) { return r.i; }, lb: function (r) { return esc(r.ev.length ? r.ev[0].hl : "örnek başlık yok"); }, no: function (r) { return !r.ev.length; },
        dt: function (r, op, ph, k) {
          var e = r.ev[k], m = r.ev.length; if (!e) return op ? noEv : { up: "", m2: "", lo: "Örnek başlık yok" };
          return op ? { up: czP("se", esc(e.hl)), md: who(r.s) + " (" + V7_BL[r.side] + ")", m2: czP("se", esc(e.vs.hl)),
              lo: who(e.vs.s) + " (" + V7_BL[bloc(e.vs.s)] + '), ' + nameA(D.N[e.key].ev && "#/olay?e=" + D.N[e.key].ev, "aynı olay") + '<div class="pg"><span>' + esc(e.week) + ' <span class="cz-yz">' + (e.ai ? "YZ kodladı" : "elle kodlandı") + "</span></span>" +
                (m > 1 ? '<button type="button" class="cz-go" data-k="-1" aria-label="Önceki örnek">←</button><span>' + (k + 1) + "/" + m + '</span><button type="button" class="cz-go" data-k="1" aria-label="Sonraki örnek">→</button>' : "") + "</div>" } :
            { up: '<span class="cl">' + esc(e.hl) + "</span>", m2: '<span class="cl">' + esc(e.vs.hl) + "</span>", lo: esc(srcName(e.vs.s)) + ", aynı olay" };
        } },
      { n: "Yanıt", s: "nasıl kodlandı", key: function (r) { return r.g; }, lb: function (r) { return r.ans; }, no: function (r) { return r.kind === "skip"; },
        em: function (r) { return rows.filter(function (x) { return x.g === r.g; }).map(function (x) { return x.name; }).join(", "); },
        gaps: function (r, xa, xb) { return r.kind === "skip" ? [[xb - 15, xb - 3]] : []; },
        make: function (g) { g.append("circle").attr("class", function (r) { return "bd" + (r.kind === "skip" ? " no" : ""); }); },
        draw: function (g, r, xa, xb, y, c) { g.select(".bd").attr("cx", c.thin ? (xa + xb) / 2 : xb - 9).attr("cy", y).attr("r", c.on && c.op ? 4.5 : 3); },
        dt: function (r, op, ph, k) {
          var e = r.ev[k], same = rows.filter(function (x) { return x.g === r.g; }).length;
          var meet = who(r.s) + ". " + (same > 1 ? "Burada " + same + " bulgu buluşuyor: " : "Burada tek bulgu var: ") + r.ans + ".";
          if (!e) return op ? { up: czP("", CZ_Q[r.d]) + czP("bg h2", r.ans), md: meet, m2: "", lo: noEv.lo } : { up: '<span class="se">' + r.ans + "</span>", m2: "", lo: "" };
          var few = e.top.length > 3 ? 2 : 3, rest = d3.sum(e.top.slice(few), function (x) { return x[1]; });
          var bars = e.top.slice(0, few).map(function (x) { return [x[0] || CZ_NONE, x[1]]; }).concat(rest ? [["başka yanıtlar", rest]] : []);
          return op ? { up: czP("", CZ_Q[r.d]) + czP("bg h2", czVal(e.val)), md: meet, m2: czP("se", czVal(e.vs.val)),
              lo: who(e.vs.s) + ". Aynı olayda öteki " + e.others + ' kurum:<div class="ots">' + bars.map(function (x) {
                return '<div class="ot"><span>' + esc(x[0]) + '</span><b role="img" aria-label="' + x[1] + ' kurum">' + new Array(x[1] + 1).join("<i></i>") + "</b></div>";
              }).join("") + "</div>" } :
            { up: '<span class="se">' + czVal(e.val) + "</span>", m2: '<span class="se">' + czVal(e.vs.val) + "</span>", lo: esc(srcName(e.vs.s)) };
        } },
      { n: "Sezon farkı", ns: "Fark", s: "ötekilerle arası", key: function (r) { return r.i; },
        make: function (g) {
          g.append("path").attr("class", "br"); g.append("path").attr("class", "tk"); g.append("circle").attr("class", function (r) { return "nd " + r.side; });
          g.append("text").attr("class", "oc"); g.append("text").attr("class", "pc").text(function (r) { return "%" + r.pct; });
        },
        draw: function (g, r, xa, xb, y, c) {
          var a = c.thin ? (xa + xb) / 2 : px(xa, xb, r.pct), b = px(xa, xb, r.oth), h = c.on ? 9 : 5;
          g.select(".br").attr("d", c.thin ? null : "M" + b + "," + y + "H" + a); g.select(".tk").attr("d", c.thin ? null : "M" + b + "," + (y - h) + "V" + (y + h)); czNode(g, a, y, c.on);
          var flip = !c.thin && a + (c.on ? 50 : 28) > xb + 16, lead = c.on && r.oth < (c.op ? 16 : 40); /* labels turn inwards near the panel's edge */
          g.select(".pc").attr("x", c.thin ? a : flip ? xb + 8 : a - 4).attr("text-anchor", c.thin ? "middle" : flip ? "end" : "start").attr("y", y - (c.on ? 13 : 7));
          g.select(".oc").text((c.on && c.op ? "ötekiler %" : "%") + r.oth).attr("text-anchor", lead ? "start" : "end").attr("x", lead ? b - 4 : Math.max(b + 4, xa + 4)).attr("y", c.on ? y + 24 : y - 7)
            .style("display", c.thin || (!c.on && (!c.op || r.oth > 70)) ? "none" : null);
        },
        dt: function (r, op) {
          return op ? { up: '<div class="sp46"></div>', lo: '<div class="sp24"></div><div class="wf">' + d3.range(r.n).map(function (i) { return i < r.k ? '<i class="y"></i>' : "<i></i>"; }).join("") + "</div><p>Her nokta bir olay: <strong>" + r.k + "</strong> dolu, " + (r.n - r.k) +
              " soluk. Ötekilerin oranı geçerli olsaydı " + (r.exp < 1 ? "<strong>1</strong> olaydan az" : "yaklaşık <strong>" + Math.round(r.exp) + "</strong>") + " olurdu.</p>" } :
            { up: "", lo: '<div class="sp24"></div>' + r.n + " olayda " + r.k };
        } },
      { n: "Haftalar", s: "ne kadar sürekli", key: function (r) { return r.i; }, dash: true,
        gaps: function (r, xa, xb) { return r.weeks.map(function (w, i) { return w[2] ? null : [xa + (xb - xa) * i / W, xa + (xb - xa) * (i + 1) / W]; }).filter(Boolean); },
        make: function (g) { g.append("path").attr("class", "av"); g.selectAll("rect").data(function (r) { return r.weeks; }).join("rect").attr("class", "ba"); },
        draw: function (g, r, xa, xb, y, c) {
          var w = (xb - xa) / W, h = c.thin ? 0 : c.on ? (c.op ? 66 : 48) : c.op ? 18 : 15, b = Math.max(1, w * .62), hh = function (d) { return d[2] ? h * d[1] / d[2] : 0; };
          g.selectAll("rect").attr("x", function (d, i) { return xa + w * i + (w - b) / 2; }).attr("width", b).attr("y", function (d) { return y - hh(d); }).attr("height", hh);
          g.select(".av").attr("d", c.thin || !c.on ? null : "M" + xa + "," + (y - h * r.oth / 100) + "H" + xb);
        },
        dt: function (r, op, ph) {
          var on = r.weeks.filter(function (w) { return w[2]; }), hit = on.filter(function (w) { return w[1]; }).length, seen = on.length + " haftanın <strong>" + hit + "</strong> tanesinde görüldü";
          if (!op) return { up: "", lo: seen };
          /* shortcut: over 20 weeks the numbers no longer fit under the bars and are left out; group by month when the season gets there */
          var nums = W > 20 ? "" : r.weeks.map(function (w) { return w[2] ? "<span>" + w[1] + "</span>" : "<i></i>"; }).join("") + r.weeks.map(function (w) { return "<i>" + (w[2] || "") + "</i>"; }).join("");
          return { up: '<div class="sp66"></div>', lo: (ph ? "<p>Hafta hafta, görülen / olay: " + on.map(function (w) { return "<strong>" + w[1] + "</strong>/" + w[2]; }).join(", ") + "</p>" :
              '<div class="wk" style="--n:' + W + '">' + nums + czMonths(r.weeks).map(function (m) { return '<b class="m" style="grid-column:span ' + m[1] + '">' + esc(m[0]) + "</b>"; }).join("") + "</div>") +
            "<p>" + (ph || !nums ? "" : "Üstte görülen, altta olay sayısı. ") + "Verisi olan " + seen + ". Kesik yatay çizgi: ötekilerin sezon oranı.</p>" };
        } }
    ] };
}

/* ---------------------------------------------------------------- the component
   A choice has two parts: a row (r) and an open stage (o); k is which example is shown. target() works out where everything sits for a choice,
   render() draws one such state, go() moves between two of them. */
function czMount(root) {
  var boxes = (root || document).querySelectorAll(".cz:not([data-done])"); if (!boxes.length) return;
  d3Load(function () {
    [].forEach.call(boxes, function (el) {
      if (!el.isConnected || el.hasAttribute("data-done")) return;
      el.setAttribute("data-done", "1");
      try { czBuild(el, el.getAttribute("data-cz") === "ornek" ? czExample() : czFindings()); }
      catch (e) { console.warn("cizgi:", e); el.innerHTML = '<p class="ai-fail">Grafik çizilemedi; aynı veri “Tabloyu göster” altında.</p>'; }
    });
  });
}
function czBuild(el, P) {
  var N = P.rows.length, ST = P.stages, K = ST.length, id = "cz-" + el.getAttribute("data-cz");
  el.innerHTML = '<div class="cz-key">' + P.key + '</div><div class="cz-cap" aria-live="polite"><p class="cz-say"></p><p class="cz-count"></p></div><div class="st"><div class="gh" aria-hidden="true"><b>' + P.pick + "</b>ya da bir aşama açın</div>" +
    ST.map(function (s, i) {
      return '<div class="col" id="' + id + i + '">' + P.rows.map(function (r) { return '<div class="lb" data-r="' + r.i + '"><span></span><em></em></div>'; }).join("") + '<div class="dt"></div></div>';
    }).join("") + '<svg aria-hidden="true"></svg>' +
    ST.map(function (s, i) { return '<button type="button" class="hd" aria-controls="' + id + i + '"><b></b><span>' + s.s + "</span><i></i></button>"; }).join("") +
    '<div role="radiogroup" aria-label="' + P.pick + '">' + P.rows.map(function (r) {
      return '<button type="button" class="nm" role="radio" aria-label="' + esc(r.aria) + '">' + czDot(r.side) + "<span><b>" + esc(r.name) + "</b><small>" + esc(r.sub) + "</small></span></button>";
    }).join("") + "</div></div>";
  var st = el.querySelector(".st"), all = function (q, p) { return [].slice.call((p || st).querySelectorAll(q)); };
  var cols = all(".col"), hds = all(".hd"), nms = all(".nm"), lbs = cols.map(function (c) { return all(".lb", c); }), dts = cols.map(function (c) { return c.querySelector(".dt"); });
  var cap = el.querySelector(".cz-cap"), say = el.querySelector(".cz-say"), cnt = el.querySelector(".cz-count"), svg = d3.select(st).select("svg");
  var rows = svg.selectAll(".rw").data(P.rows).join("g").attr("class", "rw").style("--c", function (r) { return AN_SC[r.side]; });
  rows.append("path").attr("class", "ln"); rows.append("path").attr("class", "dd");
  var gs = ST.map(function (s, i) { var g = rows.append("g").attr("class", "s" + i); if (s.make) s.make(g); return g; });
  var hub = ST[0].all ? svg.append("circle").attr("class", "hub").attr("r", 6) : null, th = P.Y2 ? svg.insert("path", ":first-child").attr("class", "th") : null;
  var s = { r: P.first, o: P.open, k: 0 }, cur = null, geo = {}, W = 0, tm;

  var railW = function () { return geo.ph ? 32 : W < 1000 ? 130 : 160; }, nameW = function () { return geo.ph ? 0 : 228; }, gap = function () { return geo.ph ? 4 : 8; };
  var openW = function () { return W - nameW() - (K - 1) * (railW() + gap()); }, isOpen = function (w) { return w > railW() + 40; };
  function geom() {
    var ph = W < CZ_PH, g = geo = { ph: ph, HH: ph ? 52 : CZ_HEAD, p: ph ? 48 : (N > 12 ? 29 : 35) - (W < 1000 ? 2 : 0) };
    st.classList.toggle("ph", ph);
    /* one height for every choice, so the page does not jump: measure them all. .ms and .op give each text the look it has when open. */
    var w = openW(), m = 0;
    st.classList.add("ms"); cols.forEach(function (c) { c.classList.add("op"); });
    var ms = [];  /* write every text into a copy, then read them all: one layout in total, not one per text */
    P.rows.forEach(function (r) {
      ST.forEach(function (t, o) { if (ph || !t.all) for (var k = 0; k < (P.Y2 && o < 2 ? Math.max(1, r.ev.length) : 1); k++) ms.push([o, put(o, r, true, k, w, dts[o].parentNode.appendChild(dts[o].cloneNode(false)))]); });
    });
    ms.map(function (x) { return x.concat(heights(x[1])); }).forEach(function (x) { m = Math.max(m, place(x[0], x[1], true, x[2]).B); x[1].remove(); });
    st.classList.remove("ms");
    g.B = Math.ceil(m) + 8; if (!ph) g.B = Math.max(g.B, CZ_H - 8 - (N - 1) * g.p);
    g.H = g.B + (N - 1) * g.p + (ph ? 6 : 8);
    st.style.height = g.HH + (ph ? 6 : 0) + g.H + "px";
  }
  /* where the lines enter and leave a stage of width w at x */
  function runs(i, x, w) {
    var op = isOpen(w), a = geo.ph ? (op ? 14 : 5) : op ? 22 : 18;
    if (!ST[i].all) return [x + a, x + w - a];
    if (geo.ph) return op ? [x + w - 16, x + w - 16] : [x + w / 2, x + w / 2];
    return op ? [x + 64, x + w - 104] : [x + 30, x + w - 58];
  }
  /* writes a stage's text around its line(s) and returns where they cross it */
  function put(i, r, op, k, w, d) {
    var h = ST[i].dt(r, op, geo.ph, k), one = ST[i].all, wide = one && !geo.ph, x = runs(i, 0, w);
    d.innerHTML = ["up", "md", "m2", "lo"].filter(function (q) { return h[q] != null; }).map(function (q) { return '<div class="' + q + '">' + h[q] + "</div>"; }).join("");
    d.style.width = (wide ? (op ? w - 132 : w - 66) : one ? w - 80 : x[1] - x[0]) + "px"; d.style.left = (wide ? (op ? 46 : 18) : geo.ph ? 14 : x[0]) - 1 + "px";
    return d;
  }
  function heights(d) { var ht = { md: 0, m2: 0 }; [].forEach.call(d.children, function (c) { ht[c.className] = c.offsetHeight; }); return ht; }
  function place(i, d, op, ht, mn) {
    var wide = ST[i].all && !geo.ph, q = {}; [].forEach.call(d.children, function (c) { q[c.className] = c; });
    var LY = wide ? geo.H / 2 : P.LY, Y2 = P.Y2 ? LY + Math.max(P.Y2, op && q.m2 ? ht.md + ht.m2 + 20 : 0, mn || 0) : 0;
    if (geo.ph) { LY = 26 + ht.up + 9; Y2 = LY + (q.m2 ? 6 + ht.md + 12 + ht.m2 + 7 : 0); }
    var lt = (q.m2 ? Y2 : LY) + (wide ? 14 : 8);
    q.up.style.top = LY - 9 - ht.up + "px"; q.lo.style.top = lt + "px"; if (q.md) q.md.style.top = LY + 7 + "px"; if (q.m2) q.m2.style.top = Y2 - 8 - ht.m2 + "px";
    return { LY: LY, Y2: Y2, B: lt + ht.lo + 6 };
  }
  function fill(i, r, op, k, w, mn) { var d = put(i, r, op, k, w, dts[i]); return place(i, d, op, heights(d), mn); }
  function target() {
    var ph = geo.ph, p = geo.p, c = s.r, sel = P.rows[c], x = nameW(), m = { cx: [], cw: [] };
    ST.forEach(function (t, i) { var w = i === s.o ? openW() : railW(); m.cx.push(x); m.cw.push(w); x += w + gap(); });
    var f = ST.map(function (t, i) { return fill(i, sel, i === s.o, s.k, m.cw[i]); });
    if (P.Y2 && !ph) { /* the second line runs level through the first two stages */
      var mn = Math.max(f[0].Y2, f[1].Y2) - P.LY; f = f.map(function (q, i) { return i < 2 && q.Y2 - P.LY < mn ? fill(i, sel, i === s.o, s.k, m.cw[i], mn) : q; });
    }
    var LY = ph ? f[s.o].LY : P.LY, off = ph ? p - 6 : p / 2 + 8, pt = ph ? 6 : 0;
    var after = function (r) { return c * p + geo.B + (r - c - 1) * p; };
    m.by = c * p + pt; m.y2 = m.by + f[ph ? s.o : 0].Y2;
    var y = P.rows.map(function (_, r) { return pt + (r < c ? r * p + off : r === c ? c * p + LY : after(r) + off); });
    m.y = ST.map(function (t, i) {
      if (t.all) return y.map(function () { return ph ? y[c] : geo.H / 2; });
      var kf = ph && i === s.o ? function (r) { return r.i; } : t.key, g = d3.group(P.rows, kf);
      return P.rows.map(function (r) { var G = g.get(kf(r)); return G.indexOf(sel) >= 0 ? y[c] : d3.mean(G, function (v) { return y[v.i]; }); });
    });
    m.ny = P.rows.map(function (_, r) { return ph ? pt + (r <= c ? r * p : after(r)) : (r + .5) * geo.H / N; });
    m.hx = ph ? ST.map(function (_, i) { return i * (W + 4) / K; }) : m.cx.slice(); m.hw = ph ? ST.map(function () { return (W - 4 * (K - 1)) / K; }) : m.cw.slice(); m.nx = ph ? m.cx[s.o] + 14 : 0;
    return m;
  }
  function curve(x0, y0, x1, y1) { var q = (x0 + x1) / 2; return "C" + q + "," + y0 + " " + q + "," + y1 + " " + x1 + "," + y1; }
  function render(v) {
    cur = v;
    var ph = geo.ph, top = geo.HH + (ph ? 6 : 0), cy = ph ? 0 : top, sel = P.rows[s.r];
    cols.forEach(function (c, i) {
      c.style.transform = "translate(" + v.cx[i] + "px," + (ph ? top : 0) + "px)"; c.style.width = v.cw[i] + "px";
      hds[i].style.transform = "translateX(" + v.hx[i] + "px)"; hds[i].style.width = v.hw[i] + "px";
      var xa = runs(i, 0, v.cw[i])[0];
      lbs[i].forEach(function (l, r) { l.style.transform = "translate(" + xa + "px," + (cy + v.y[i][r] - 22) + "px)"; });
      dts[i].style.transform = "translateY(" + (cy + (ST[i].all && !ph ? 0 : v.by)) + "px)";
    });
    nms.forEach(function (n, r) { n.style.transform = "translate(" + v.nx + "px," + (top + v.ny[r] - (ph ? 0 : 22)) + "px)"; });
    rows.each(function (r) {
      var on = r.i === s.r, x0 = ph ? 0 : 190, y0 = top + v.ny[r.i], d = "", dd = "", me = d3.select(this);
      ST.forEach(function (t, i) {
        var x = runs(i, v.cx[i], v.cw[i]), xa = x[0], xb = x[1], y = top + v.y[i][r.i], c = { on: on, op: isOpen(v.cw[i]), thin: v.cw[i] < 60, sel: sel };
        if (i || !ph) d += (i ? "" : "M" + x0 + "," + y0) + curve(x0, y0, xa, y);
        else if (t.all && c.op) { var ty = on ? y : y0 + geo.p - 6, bx = v.cx[0] + v.cw[0] - 70; d = "M" + (v.cx[0] + 14) + "," + ty + "H" + bx + curve(bx, ty, xa, y); }
        else d = "M" + xa + "," + y;
        (t.gaps && !c.thin ? t.gaps(r, xa, xb) : []).forEach(function (g) { d += "H" + g[0] + "M" + g[1] + "," + y; if (t.dash) dd += "M" + (g[0] + 2) + "," + y + "H" + (g[1] - 1); });
        d += "H" + xb; x0 = xb; y0 = y;
        if (t.draw) t.draw(me.select(".s" + i), r, xa, xb, y, c);
      });
      me.select(".ln").attr("d", d); me.select(".dd").attr("d", dd);
    });
    var a = runs(0, v.cx[0], v.cw[0]);
    if (hub) hub.attr("cx", ph || s.o === 0 ? a[0] : (a[0] + a[1]) / 2).attr("cy", top + v.y[0][s.r]);
    if (th) th.attr("d", !sel.ev.length || (ph && s.o > 1) ? null : "M" + a[0] + "," + (top + v.y2) + "H" + runs(1, v.cx[1], v.cw[1])[1]);
  }
  function classes() {
    var sel = P.rows[s.r];
    ST.forEach(function (t, i) {
      var o = i === s.o, ph = geo.ph, x = runs(i, 0, o ? openW() : railW()), kf = ph && o ? function (z) { return z.i; } : t.key, seen = {};
      cols[i].classList.toggle("op", o); hds[i].setAttribute("aria-expanded", o); hds[i].firstChild.textContent = (i + 1) + " " + (ph && t.ns || t.n); gs[i].classed("op", o);
      lbs[i].forEach(function (l, j) {
        var q = P.rows[j], k = kf(q), h = t.lb ? t.lb(q, o, ph) : "", no = !!t.no && t.no(q), hide = !h || k === kf(sel) || seen[k] || (ph && !o && !/^\d$/.test(h));
        seen[k] = true; l.classList.toggle("off", !!hide); l.classList.toggle("no", no); if (hide) return;
        l.firstChild.innerHTML = h; l.title = l.firstChild.textContent; l.lastChild.textContent = !i || t.all ? "" : t.em ? t.em(q) : no ? "" : q.name; l.style.width = x[1] - x[0] + (o || ph ? 0 : 17) + "px";
      });
    });
    rows.classed("on", function (q) { return q === sel; }).filter(function (q) { return q === sel; }).raise();
    if (hub) hub.classed("op", s.o === 0).raise();
    nms.forEach(function (n, i) { n.setAttribute("aria-checked", i === s.r); n.tabIndex = i === s.r ? 0 : -1; n.style.width = (geo.ph ? openW() - 28 : 190) + "px"; });
    if (th && sel.ev.length) th.style("--c", AN_SC[bloc(sel.ev[s.k].vs.s)]);
    if (say.textContent !== P.say(sel)) { say.textContent = P.say(sel); cnt.innerHTML = P.count(sel); }
  }
  /* keep: on a phone the chosen row moves as texts above it close; scroll along so it stays under the finger */
  function go(anim, keep) {
    classes(); /* before target(): it measures text whose visibility these classes decide */
    var m = target(), from = cur, py = from ? from.ny[s.r] : 0;
    var follow = function (v) { if (keep && geo.ph && from) { scrollBy({ top: v.ny[s.r] - py, behavior: "instant" }); py = v.ny[s.r]; } };
    d3.select(st).interrupt();
    if (!anim || !from || matchMedia("(prefers-reduced-motion: reduce)").matches) { render(m); follow(m); return; }
    var ip = d3.interpolate(from, m);
    d3.select(st).transition().duration(420).ease(d3.easeCubicOut).tween("k", function () { return function (t) { var v = ip(t); render(v); follow(v); }; });
  }
  function set(q) {
    clearTimeout(tm);
    var n = { r: q.r != null ? q.r : s.r, o: q.o != null ? q.o : s.o, k: q.k != null ? q.k : q.r != null && q.r !== s.r ? 0 : s.k }, moved = n.r !== s.r;
    if (!moved && n.o === s.o && n.k === s.k) return;
    s = n; dts.forEach(function (d) { d.style.animation = "none"; d.offsetWidth; d.style.animation = ""; }); /* replays the text fade */
    go(true, moved);
  }
  /* a click acts at once; resting the mouse for a moment does the same */
  function rest(e, q) { if (e.pointerType !== "mouse") return; clearTimeout(tm); tm = setTimeout(function () { set(q); }, 170); }
  function leave() { clearTimeout(tm); }
  function glow(i) { rows.classed("hv", function (q) { return q.i === i; }); lbs.forEach(function (a) { a.forEach(function (l, j) { l.classList.toggle("hv", j === i); }); }); }
  nms.forEach(function (n, i) {
    n.onclick = function () { set({ r: i }); };
    n.onpointermove = function (e) { if (i !== s.r) rest(e, { r: i }); if (e.pointerType === "mouse") glow(i); };
    n.onpointerleave = function () { leave(); glow(-1); };
    n.onkeydown = function (e) {
      var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], j = e.key === "Home" ? 0 : e.key === "End" ? N - 1 : d ? (s.r + d + N) % N : -1;
      if (j < 0) return; e.preventDefault(); set({ r: j }); nms[j].focus({ preventScroll: !geo.ph });
    };
  });
  hds.forEach(function (h, i) {
    h.onclick = function () { set({ o: i }); }; h.onpointermove = function (e) { if (i !== s.o) rest(e, { o: i }); }; h.onpointerleave = leave;
    h.onkeydown = function (e) { var d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); var j = Math.max(0, Math.min(K - 1, i + d)); set({ o: j }); hds[j].focus(); };
  });
  cols.forEach(function (c, i) {
    c.onclick = function (e) {
      var b = e.target.closest("[data-k]"), l = e.target.closest(".lb"), m = P.Y2 ? P.rows[s.r].ev.length : 0;
      if (b) { var dir = b.getAttribute("data-k"); set({ k: (s.k + +dir + m) % m }); c.querySelector('[data-k="' + dir + '"]').focus({ preventScroll: true }); }
      else if (i !== s.o) set({ o: i });
      else if (l && !l.classList.contains("off")) set({ r: +l.getAttribute("data-r") });
    };
    c.onpointermove = function (e) { if (e.pointerType === "mouse") { var l = i === s.o && e.target.closest(".lb"); glow(l ? +l.getAttribute("data-r") : -1); } };
    c.onpointerleave = function () { glow(-1); };
  });
  function size() {
    var w = st.clientWidth; if (!w || w === W) return;
    W = w; geom();
    cols.forEach(function (c) { c.style.height = geo.H + (geo.ph ? 0 : CZ_HEAD) + "px"; });
    cap.style.minHeight = "";
    if (W < 860) { /* reserve the caption's tallest text, so choosing a row does not move the stage; offsetHeight rounds, and ignores the intro zoom */
      var m = 0; P.rows.forEach(function (r) { say.textContent = P.say(r); cnt.innerHTML = P.count(r); m = Math.max(m, cap.offsetHeight + 1); }); cap.style.minHeight = m + "px"; say.textContent = "";
    }
    cur = null; go(false);
  }
  new ResizeObserver(size).observe(st); size();
  if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(function () { W = 0; size(); });
}
