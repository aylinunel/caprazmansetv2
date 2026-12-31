/* v7 Anlatı haritası: the worked example (#/anlati?t=nasil, "one knot, many threads": a guided read in three steps) and the key findings
   (#/anlati?t=sezon, "gap ruler": every finding on one 0–100% axis beside a panel that reads the chosen one). czBox() leaves a placeholder and a
   table twin; czMount() draws once D3 is there.
   The dark reading panel is adapted from:
   From Uiverse.io by gharsh11032000 - https://uiverse.io/gharsh11032000/happy-hound-90
   MIT License, Copyright (c) gharsh11032000 (Harsh Gupta) */
var CZ_Q = { frame: "Bu ne tür bir hikâye?", hero: "Merkezde kim var?", blame: "Kim sorumlu?", cause: "Neden oldu?", cons: "Hangi sonuç önde?",
  aff: "Kim etkilendi?", sol: "Ne yapılmalı?", moral: "Hangi değer önde?", start: "Hikâye nerede başlıyor?" };
var CZ_D = { frame: "Çerçeve", hero: "Aktör", blame: "Sorumlu", cause: "Neden", cons: "Sonuç", aff: "Etkilenen", sol: "Çözüm", moral: "Değer", start: "Başlangıç" };
var CZ_FILL = { frame: "olayın ne tür bir hikâye olduğunu daha sık belli ediyor", hero: "başlığın merkezine daha sık bir aktör koyuyor",
  blame: "başlıkta daha sık bir sorumlu gösteriyor", cause: "olayın nedenini daha sık söylüyor", cons: "olayın sonucunu daha sık söylüyor",
  aff: "olaydan kimin etkilendiğini daha sık söylüyor", sol: "ne yapılması gerektiğini daha sık söylüyor",
  moral: "olayı daha sık bir değer üzerinden tartıyor", start: "hikâyenin nerede başladığını daha sık söylüyor" };
var CZ_SKIP = { frame: "olayın ne tür bir hikâye olduğunu", hero: "başlığın merkezinde kimin olduğunu", blame: "kimin sorumlu olduğunu", cause: "olayın nedenini",
  cons: "olayın sonucunu", aff: "olaydan kimin etkilendiğini", sol: "ne yapılması gerektiğini", moral: "olayın hangi değer üzerinden tartıldığını", start: "hikâyenin nerede başladığını" };
var CZ_MAX = 14; /* findings shown: each needs a 48px row */
var CZ_NONE = "başlıkta yok";
var CZ_SIDE = { left: "sola yerleşik", mid: "merkeze yerleşik", right: "sağa yerleşik", none: "yerleşimi yok" };
var CZ_SHORT = { left: "sol", mid: "merkez", right: "sağ", none: "yerleşimi yok" };
var CZ_NUM = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on", "on bir", "on iki"];

function czNum(n) { return CZ_NUM[n] || String(n); }
function czCap(s) { return s.charAt(0).toLocaleUpperCase("tr") + s.slice(1); }
function czVal(v) { return v ? esc(v) : "<em>" + CZ_NONE + "</em>"; }
function czP(cls, html) { return "<p" + (cls ? ' class="' + cls + '"' : "") + ">" + html + "</p>"; }
function czText(s) { return esc(String(s || "").replace(/ — /g, ": ")); }
function czStill() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
function czBtn(cls, attrs, html) { return '<button type="button" class="' + cls + '" ' + attrs + ">" + html + "</button>"; }
function czBox(kind, table) {
  return '<div class="cz" data-cz="' + kind + '"><p class="ai-wait">Grafik çiziliyor…</p></div><details class="v7-tbl cz-tbl"><summary>Tabloyu göster</summary>' + table + "</details>";
}

/* ---------------------------------------------------------------- worked example: what is agreed, what is asked, what comes out */
var CZ_EX = { key: "girne", thing: "gemi" };
function czExampleData() {
  var key = D.N[CZ_EX.key] ? CZ_EX.key : Object.keys(D.N)[0], n = D.N[key];
  return n && (n.rows || []).length > 1 ? { key: key, n: n, thing: key === CZ_EX.key ? CZ_EX.thing : "olay" } : null;
}
function czRows(n) {
  return orderOutlets(n.rows, v7Lean).map(function (o) {
    var r = { s: o.s, name: srcName(o.s), side: bloc(o.s) };
    NORD.forEach(function (d) { r[d] = anVal(o, d); });
    r.got = NORD.filter(function (d) { return r[d]; }).length;
    return r;
  });
}
function czDistinct(rows, d) { return rows.map(function (r) { return r[d]; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }); }
function czExampleTitle(E, rows) {
  return "Aynı " + E.thing + ", " + czNum(NORD.length) + " soru, " + czNum(czDistinct(rows, "frame").length) + " hikâye";
}
function anExample() {
  var E = czExampleData(); if (!E) return "";
  var rows = czRows(E.n), hand = E.n.status !== "agent_coded";
  return '<div class="an-ex" id="an-ornek"><p class="an-kick">Bir örnek · ' + (hand ? "elle" : "yapay zekâ ile") + ' kodlandı</p><h3 class="cz-h">' + esc(czExampleTitle(E, rows)) + "</h3>" +
    (E.n.q && E.n.q.happened ? czP("cz-lede", czText(E.n.q.happened)) : "") +
    czBox("ornek", vzTable(["Kurum", "Yerleşim"].concat(NORD.map(anDim)), rows.map(function (r) {
      return [r.name, SIDE[r.side]].concat(NORD.map(function (d) { return r[d] || CZ_NONE; }));
    }))) +
    czP("cz-foot", "Dolu nokta: başlık soruyu yanıtlıyor. Boş halka: yanıt başlıkta yok. " +
      (E.n.rows.some(function (r) { return r.hl; }) ? "" : "Bu örnekte başlık metinleri yer almıyor; gördükleriniz " + (hand ? "elle" : "yapay zekâ ile") + " kodlanmış yanıtlardır. ") + "Yerleşim iyi ya da kötü demek değildir.") +
    (E.n.ev && EV[E.n.ev] ? '<p><a class="lnk" href="#/olay?e=' + encodeURIComponent(E.n.ev) + '">Olayın bütün başlıkları →</a></p>' : "") + "</div>";
}

function czExample(el) {
  var E = czExampleData(), q = E.n.q || {}, rows = czRows(E.n), N = rows.length, Q = NORD.length;
  var frames = czDistinct(rows, "frame").length, sols = czDistinct(rows, "sol"), noSol = rows.filter(function (r) { return !r.sol; }).length;
  var full = rows.filter(function (r) { return r.got === Q; }).length, min = d3.min(rows, function (r) { return r.got; });
  var least = rows.filter(function (r) { return r.got === min; }).map(function (r) { return r.name; });
  var lab = function (t) { return '<span class="cz-lab">' + t + "</span>"; };
  var STEPS = [
    { tab: "1 Olgu", h: "Olguda herkes birleşiyor", go: czCap(czNum(Q)) + " soruyu sor",
      p: (q.agree ? czP("big", czText(q.agree)) : "") + czP("soft", "Yine de " + czNum(N) + " başlık, olayı " + czNum(frames) + " ayrı hikâye olarak çerçeveliyor.") },
    { tab: "2 Sorular", h: "Her başlığa aynı " + czNum(Q) + " soru", go: "Hikâyelere geç",
      p: czP("big", full + " başlık hepsini yanıtlıyor. En az yanıt: " + esc(least.join(", ")) + " (" + min + "/" + Q + ").") },
    { tab: "3 Hikâyeler", h: "Hikâye değişince istenen de değişiyor", go: "Baştan oku",
      p: (q.differ ? czP("", lab("Ayrışan ne?") + czText(q.differ)) : "") + (q.care ? czP("", lab("Neden önemli?") + czText(q.care)) : "") +
        czP("soft", N + " başlığın " + noSol + " tanesi hiçbir çözüm göstermiyor.") }
  ];
  var qnav = '<div class="cz-qnav">' + czBtn("cz-arrow", 'data-d="-1" aria-label="Önceki soru"', "←") + "<b></b>" + czBtn("cz-arrow", 'data-d="1" aria-label="Sonraki soru"', "→") + "</div>";
  /* the fact card shows the figures of the shared account when it has them */
  var num = function (re, unit, label) { var m = String(q.happened || "").match(re); return m ? "<div><b>" + m[1] + unit + "</b><span>" + label + "</span></div>" : ""; };
  var facts = num(/(\d+) kişi öldü/, "", "kişi öldü") + num(/(\d+) kişi kayboldu/, "", "kişi kayıp") + num(/(\d+) metre/, " m", "derinlikte enkaz");

  el.innerHTML = '<div class="cz1" data-step="1"><div class="cz-ink"><div class="cz-steps" role="group" aria-label="Okuma adımları">' +
    STEPS.map(function (s, i) { return czBtn("", 'data-go="' + (i + 1) + '"', s.tab); }).join("") +
    '</div><div class="cz-tell" aria-live="polite"></div><div class="cz-qbox">' + qnav + '<div class="cz-qsay" aria-live="polite"></div></div>' +
    '<p class="cz-hint">Bir kurum seçin, ' + czNum(Q) + ' yanıtını birlikte görün.</p><div class="cz-nav"></div><div class="cz-sheet" role="region" hidden></div></div>' +
    '<div class="cz-stage">' + qnav + '<div class="cz-head"><span class="c1">Kurum</span><span class="hq" role="group" aria-label="' + czCap(czNum(Q)) + ' soru">' +
    NORD.map(function (d, i) { return czBtn("", 'data-q="' + i + '"', CZ_D[d]); }).join("") +
    '</span><span class="c2">Yanıt</span><span class="c3">Anlatılan hikâye</span><span class="c4">İstenen çözüm</span></div>' +
    '<div class="cz-plot"><svg aria-hidden="true"></svg><ol class="cz-rows"></ol>' +
    (facts ? '<div class="cz-fact"><p>Ayrışmayan olgular</p>' + facts + "</div>" : '<div class="cz-fact"><p>Ayrışmayan olgular</p></div>') +
    '<ul class="cz-sols" aria-label="Başlıkların gösterdiği çözümler">' + sols.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") +
    '<li class="nil"><em>Çözüm başlıkta yok: ' + noSol + "\u00a0kurum</em></li></ul></div></div></div>";

  var R = el.firstChild, $ = function (s) { return R.querySelector(s); }, $$ = function (s) { return [].slice.call(R.querySelectorAll(s)); };
  var row = d3.select(R).select(".cz-rows").selectAll("li").data(rows).join("li").append("button")
    .attr("type", "button").attr("class", function (r) { return "cz-row t-" + r.side; }).attr("aria-pressed", "false")
    .attr("aria-label", function (r) { return r.name + ", " + CZ_SIDE[r.side] + ", yanıtlanan soru " + r.got + "/" + Q + ". Bütün yanıtlarını aç."; })
    .html(function (r) {
      return '<span class="nm"><span class="cz-pip"></span><span><b>' + esc(r.name) + "</b><small>" + CZ_SHORT[r.side] + '<span class="n"> · ' + r.got + "/" + Q + "</span></small></span></span>" +
        '<span class="dots">' + NORD.map(function (d) { return '<i class="' + (r[d] ? "" : "no") + '"></i>'; }).join("") + '</span><span class="ans"></span><span class="frm">' + czVal(r.frame) + "</span>";
    });
  var btns = row.nodes(), sol = $$(".cz-sols li"), solAt = function (r) { return r.sol ? sols.indexOf(r.sol) : sols.length; };
  var path = d3.select(R).select("svg").selectAll("path").data(rows).join("path").attr("class", function (r) { return "t-" + r.side; });
  var link = d3.linkHorizontal(), step = 1, qi = 0, sel = -1, W = 0;

  /* where each thread starts and ends in this step, measured from the text it joins */
  function ends() {
    var b = $(".cz-plot").getBoundingClientRect(), box = function (e) { var r = e.getBoundingClientRect(); return { l: r.left - b.left, r: r.right - b.left, y: r.top - b.top + r.height / 2 }; };
    var f = box($(".cz-fact")), thin = b.width < 500;
    return rows.map(function (r, i) {
      var x0, y0, x1, y1;
      if (step === 2) { var d = box(btns[i].querySelector(".dots")); x0 = d.l + 18; x1 = d.r - 18; y0 = y1 = d.y; }
      else if (step === 1) { x0 = box(btns[i].querySelector(".nm")).r; y0 = box(btns[i]).y; x1 = f.l; y1 = f.y; }
      else { var t = document.createRange(); t.selectNodeContents(btns[i].querySelector(".frm")); var s = box(sol[solAt(r)]);
        x0 = t.getBoundingClientRect().right - b.left + 8; y0 = box(btns[i].querySelector(".frm")).y; x1 = s.l; y1 = s.y; }
      if (thin && step === 2) { x0 = x1 = 0; } /* on a phone the dots sit on their own line and need no thread */
      return { source: [x0, y0], target: [x1, y1] };
    });
  }
  function threads(anim) {
    var e = ends(), t = path.interrupt();
    (anim && !czStill() ? t.transition().duration(650).ease(d3.easeCubicOut) : t).attr("d", function (r, i) { return link(e[i]); });
  }
  function ask(i) {
    qi = (i + Q) % Q;
    var d = NORD[qi], yes = rows.filter(function (r) { return r[d]; }).length;
    $$(".hq button").forEach(function (b, j) { b.setAttribute("aria-pressed", j === qi); });
    row.each(function (r) {
      d3.select(this).selectAll(".dots i").classed("cur", function (x, k) { return k === qi; });
      this.querySelector(".ans").innerHTML = czVal(r[d]);
    });
    $$(".cz-qnav b").forEach(function (b) { b.textContent = anDim(d); });
    $(".cz-qsay").innerHTML = czP("", CZ_Q[d]) + czP("soft", "Soru " + (qi + 1) + "/" + Q + ". " + yes + "/" + N + " başlık yanıtlıyor, " + czDistinct(rows, d).length + " ayrı yanıt var.");
  }
  function lit(i) {
    path.classed("on", function (r, j) { return j === i; }).filter(function (r, j) { return j === i; }).raise();
    sol.forEach(function (l, j) { l.classList.toggle("on", i >= 0 && j === solAt(rows[i])); });
    $(".cz-ink").className = "cz-ink" + (i >= 0 ? " lit t-" + rows[i].side : "");
  }
  function show(n, anim) {
    step = n; R.setAttribute("data-step", n); close(true);
    var s = STEPS[n - 1];
    $$(".cz-steps button").forEach(function (b, i) { if (i === n - 1) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
    $(".cz-tell").innerHTML = '<div class="' + (anim ? "cz-in" : "") + '"><h4>' + s.h + "</h4>" + s.p + "</div>";
    /* the point of the example is one press away from the first step */
    $(".cz-nav").innerHTML = czBtn("cz-solid", 'data-go="' + (n % 3 + 1) + '"', s.go) +
      (n === 1 ? czBtn("cz-plain", 'data-go="3"', "Sonucu gör") : czBtn("cz-plain", 'data-go="' + (n - 1) + '"', "Geri"));
    threads(anim);
  }
  function open(i) {
    sel = i; var r = rows[i], s = $(".cz-sheet");
    btns.forEach(function (b, j) { b.setAttribute("aria-pressed", j === i); });
    lit(i);
    s.innerHTML = '<p class="who"><span class="cz-pip"></span>' + CZ_SIDE[r.side] + " · " + r.got + "/" + Q + ' yanıt</p><h4 tabindex="-1">' + esc(r.name) + "</h4><dl>" +
      NORD.map(function (d) { return "<div><dt>" + anDim(d) + "</dt><dd>" + czVal(r[d]) + "</dd></div>"; }).join("") + "</dl>" + czBtn("cz-solid", "data-x", "Anlatıma dön");
    s.setAttribute("aria-label", r.name + ": yanıtlar"); s.hidden = false; R.classList.add("sheet");
    s.classList.remove("cz-in"); void s.offsetWidth; s.classList.add("cz-in");
    s.querySelector("h4").focus({ preventScroll: true });
  }
  function close(quiet) {
    var was = sel; sel = -1; $(".cz-sheet").hidden = true; R.classList.remove("sheet"); lit(-1);
    btns.forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
    if (!quiet && was >= 0) btns[was].focus({ preventScroll: true });
  }
  R.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    if (b.dataset.go) { var nav = b.closest(".cz-nav"); show(+b.dataset.go, true); if (nav) $(".cz-nav .cz-solid").focus({ preventScroll: true }); }
    else if (b.dataset.q) ask(+b.dataset.q);
    else if (b.dataset.d) ask(qi + +b.dataset.d);
    else if (b.classList.contains("cz-row")) { var i = btns.indexOf(b); if (sel === i) close(); else open(i); }
    else if (b.hasAttribute("data-x")) close();
  });
  R.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && sel >= 0) close(); });
  btns.forEach(function (b, i) {
    b.addEventListener("pointerenter", function () { lit(i); }); b.addEventListener("focus", function () { lit(i); });
    b.addEventListener("pointerleave", function () { lit(sel); }); b.addEventListener("blur", function () { lit(sel); });
  });
  ask(0); show(1, false);
  new ResizeObserver(function () { var w = $(".cz-plot").clientWidth + "x" + $(".cz-plot").clientHeight; if (w !== W) { W = w; threads(false); } }).observe($(".cz-plot"));
  if (document.fonts) document.fonts.ready.then(function () { threads(false); });
}

/* ---------------------------------------------------------------- key findings: all of them on one ruler, the chosen one read aloud */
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
function czFindings(el) {
  var S = anSeasonData(), F = S.find.slice(0, CZ_MAX), x = d3.scaleLinear([0, 100], [0, 100]), W = S.weeks.length;
  var title = function (k) { var t = narrName(k); return /^w\d+-s\d+$/i.test(t) ? "" : t; };
  var rows = F.map(function (f, i) {
    var c = czCounts(f), r = { i: i, f: f, s: f.s, name: srcName(f.s), side: bloc(f.s), n: f.n, k: c.k, pct: Math.round(100 * c.k / f.n), oth: Math.round(100 * c.e / f.n), say: czSay(f) };
    r.weeks = findingWeeks(D.N, S.weeks, f); r.ev = findingEvidence(D.N, S.weeks, f, title, 3);
    return r;
  });
  var KINDS = [["rep", "Tekrarlıyor", "aynı seçimi daha sık yapıyor"], ["fill", "Dolduruyor", "soruyu daha sık yanıtlıyor"], ["skip", "Atlıyor", "soruyu daha sık boş bırakıyor"]];
  var dot = function (s) { return '<i class="s t-' + s + '"></i>'; };
  el.innerHTML = '<div class="cz-key"><span><i class="o"></i>Aynı olaylarda öteki kurumlar</span>' +
    ["left", "mid", "right", "none"].filter(function (s) { return rows.some(function (r) { return r.side === s; }); }).map(function (s) { return "<span>" + dot(s) + "kurum, " + CZ_SIDE[s] + "</span>"; }).join("") +
    '</div><div class="cz2"><div class="cz-chart"><div class="cz-axis"><span>Kurum ve ayrıştığı yer</span><div aria-hidden="true">' +
    x.ticks(4).map(function (v) { return '<span style="left:' + x(v) + '%">%' + v + "</span>"; }).join("") + "</div><span>Fark</span></div></div>" +
    '<div class="cz-ink"></div></div>';
  var R = el.querySelector(".cz2"), chart = R.querySelector(".cz-chart"), ink = R.querySelector(".cz-ink");
  var grp = d3.select(chart).selectAll(".cz-grp").data(KINDS.filter(function (k) { return rows.some(function (r) { return r.f.kind === k[0]; }); })).join("div").attr("class", "cz-grp");
  grp.append("h4").html(function (k) { return k[1] + "<span>" + k[2] + "</span>"; });
  var btn = grp.append("ul").selectAll("li").data(function (k) { return rows.filter(function (r) { return r.f.kind === k[0]; }); }).join("li").append("button")
    .attr("type", "button").attr("class", function (r) { return "cz-fr t-" + r.side; }).attr("data-i", function (r) { return r.i; })
    .attr("aria-label", function (r) { return r.say + ", " + CZ_SIDE[r.side] + ". Kurum yüzde " + r.pct + ", öteki kurumlar yüzde " + r.oth + ", " + r.k + "/" + r.n + " olay."; })
    .html(function (r) {
      return '<span class="lb"><b>' + esc(r.name) + "</b>" + (r.f.val ? "“" + esc(r.f.val) + "”" : anDim(r.f.d)) + '</span><span class="tr"><span class="seg"></span><span class="o"></span><span class="s"></span><span class="v a">' +
        r.oth + '</span><span class="v b">' + r.pct + '</span></span><span class="gap">+' + (r.pct - r.oth) + "<small>puan</small></span>";
    });
  btn.select(".seg").style("left", function (r) { return x(Math.min(r.oth, r.pct)) + "%"; }).style("width", function (r) { return x(Math.abs(r.pct - r.oth)) + "%"; });
  btn.selectAll(".o,.v.a").style("left", function () { return x(this.closest(".cz-fr").__data__.oth) + "%"; });
  btn.selectAll(".s,.v.b").style("left", function () { return x(this.closest(".cz-fr").__data__.pct) + "%"; });
  chart.insertAdjacentHTML("beforeend", czP("cz-foot", "Eksen, kurumun verdiği olayların yüzdesidir. “Atlıyor” grubunda yüzde, sorunun başlıkta boş kaldığı olayların payıdır. Her grupta istatistiksel olarak en belirgin fark üsttedir; en uzun çizgi olmayabilir. YZ: bu olay yapay zekâ ile kodlandı."));

  /* opens on the clearest finding that rests on ten or more events and has an example */
  var best = rows.filter(function (r) { return r.k >= 10 && r.ev.length; })[0], sel = best ? best.i : 0, ei = 0;
  function example(anim) {
    var r = rows[sel], e = r.ev[ei], box = ink.querySelector(".evs");
    if (!e) { box.innerHTML = czP("soft", "Bu bulgu için yan yana gösterilebilecek uygun bir başlık çifti yok; sayılar yine de geçerli."); return; }
    var n = D.N[e.key], same = Math.round(e.same * e.others), d = r.f.d;
    var one = function (cls, s, hl, v) { return '<div class="' + cls + '"><span class="soft">' + esc(srcName(s)) + " · " + CZ_SIDE[bloc(s)] + '</span><p class="hl">' + esc(hl) + '</p><p><span class="soft">' + anDim(d) + ":</span> " + czVal(v) + "</p></div>"; };
    var rest = r.f.kind === "skip" ? (same ? same + " tanesi soruyu boş bıraktı." : "hiçbiri soruyu boş bırakmadı.") :
      r.f.kind === "fill" ? (same ? same + " tanesi soruyu yanıtladı." : "hiçbiri soruyu yanıtlamadı.") : (same ? same + " tanesi aynı yanıtı verdi." : "hiçbiri aynı yanıtı vermedi.");
    box.innerHTML = '<div class="' + (anim ? "cz-in" : "") + '">' + czP("soft", nameA(n.ev && "#/olay?e=" + encodeURIComponent(n.ev), narrName(e.key)) + " · " + esc(e.week) + " · " + (e.ai ? "YZ kodladı" : "elle kodlandı")) +
      '<div class="ev">' + one("me", r.s, e.hl, e.val) + one("", e.vs.s, e.vs.hl, e.vs.val) + "</div>" + czP("soft", "Bu olayı veren öteki " + e.others + " kurumdan " + rest) + "</div>";
    var c = ink.querySelector(".cz-count"); if (c) c.textContent = (ei + 1) + "/" + r.ev.length;
  }
  function week(i) {
    var r = rows[sel], w = r.weeks[i], t = w[0] + ": " + (w[2] ? w[1] + "/" + w[2] + " olay" : "veri yok");
    d3.select(ink).selectAll(".cz-wk i").classed("at", function (d, j) { return j === i; });
    ink.querySelector(".rd").textContent = t; ink.querySelector("input").setAttribute("aria-valuetext", t);
  }
  function render(anim) {
    var r = rows[sel], has = r.weeks.filter(function (w) { return w[2]; }).length, h = d3.scaleLinear([0, d3.max(r.weeks, function (w) { return w[2]; }) || 1], [0, 100]);
    ei = 0;
    btn.attr("aria-pressed", function (q) { return q.i === sel; });
    ink.className = "cz-ink lit t-" + r.side;
    ink.innerHTML = '<div class="' + (anim ? "cz-in" : "") + '"><p class="who"><span class="cz-pip"></span>' + CZ_SIDE[r.side] + '</p><h4 aria-live="polite">' + esc(r.say) + '.</h4><div class="two"><div><b>%' + r.pct + "</b><span>" + esc(r.name) +
      '</span><span class="soft">' + r.k + "/" + r.n + ' olay</span></div><div><b>%' + r.oth + '</b><span>öteki kurumlar</span><span class="soft">aynı olaylarda</span></div></div>' +
      (r.k < 10 || r.n < 40 ? czP("soft", "Yalnızca " + r.n + " olaya dayanıyor, temkinli okuyun.") : "") +
      '<div class="sec"><h5>Hafta hafta <span class="rd">' + has + "/" + W + ' haftada veri var</span></h5><div class="cz-wk" style="--n:' + W + '"></div><p class="soft">Sütun: kurumun o haftaki olayları. Dolu kısım: bulgunun görüldüğü olaylar.' + (has < W ? " Kısa çizgi: veri yok." : "") + "</p></div>" +
      '<div class="sec"><h5>Başlıklarda nasıl görünüyor?</h5><div class="evs" aria-live="polite"></div></div></div>' +
      (r.ev.length > 1 ? '<div class="more">' + czBtn("cz-solid", "data-next", "Başka bir olay göster") + '<span class="soft cz-count"></span></div>' : "");
    var wk = d3.select(ink).select(".cz-wk");
    var col = wk.selectAll("i").data(r.weeks).join("i").attr("class", function (w) { return w[2] ? null : "nd"; }).style("height", function (w) { return w[2] ? h(w[2]) + "%" : null; });
    col.filter(function (w) { return w[2]; }).append("u").style("height", function (w) { return 100 * w[1] / w[2] + "%"; });
    wk.append("input").attr("type", "range").attr("min", 0).attr("max", W - 1).attr("value", W - 1).attr("aria-label", "Hafta seç");
    example(false);
  }
  /* beside the ruler on a wide screen, under the chosen row on a narrow one */
  var narrow = null;
  function place() {
    var on = chart.querySelector('[aria-pressed="true"]');
    if (narrow && on) on.parentNode.appendChild(ink); else R.appendChild(ink);
  }
  R.addEventListener("click", function (ev) {
    var row = ev.target.closest(".cz-fr");
    if (row) { var y = row.getBoundingClientRect().top; sel = +row.getAttribute("data-i"); render(true); place(); if (narrow) scrollBy({ top: row.getBoundingClientRect().top - y, behavior: "instant" }); }
    else if (ev.target.closest("[data-next]")) { ei = (ei + 1) % rows[sel].ev.length; example(true); }
  });
  ink.addEventListener("input", function (ev) { week(+ev.target.value); });
  ink.addEventListener("focusin", function (ev) { if (ev.target.type === "range") week(+ev.target.value); });
  ink.addEventListener("pointermove", function (ev) {
    if (ev.target.type !== "range" || ev.pointerType !== "mouse") return;
    var b = ev.target.getBoundingClientRect(); week(Math.max(0, Math.min(W - 1, Math.floor((ev.clientX - b.left) / b.width * W))));
  });
  chart.addEventListener("keydown", function (ev) {
    var d = { ArrowDown: 1, ArrowUp: -1 }[ev.key], all = btn.nodes(), i = all.indexOf(ev.target);
    if (d && i >= 0 && all[i + d]) { ev.preventDefault(); all[i + d].focus(); }
  });
  render(false);
  new ResizeObserver(function () { var is = el.clientWidth < 960; if (is !== narrow) { narrow = is; place(); } }).observe(el);
}

function czMount(root) {
  var boxes = (root || document).querySelectorAll(".cz:not([data-done])"); if (!boxes.length) return;
  d3Load(function () {
    [].forEach.call(boxes, function (el) {
      if (!el.isConnected || el.hasAttribute("data-done")) return;
      el.setAttribute("data-done", "1");
      try { (el.getAttribute("data-cz") === "ornek" ? czExample : czFindings)(el); }
      catch (e) { console.warn("cizgi:", e); el.innerHTML = '<p class="ai-fail">Grafik çizilemedi; aynı veri “Tabloyu göster” altında.</p>'; }
    });
  });
}
