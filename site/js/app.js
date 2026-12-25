/* =====================================================================
   Yanlılık Haritası — front end
   Single file, no framework. Data arrives as window.DATA (see scripts/bundle.mjs).
   ===================================================================== */
(function () {
"use strict";
var D = window.DATA;
var $ = function (s, r) { return (r || document).querySelector(s); };
var el = function (t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); };
var pct = function (n, d) { return d ? Math.round(100 * n / d) : 0; };

/* ---------------------------------------------------------------- index */
var SRC = {}; D.S.forEach(function (s) { SRC[s.s] = s; });
/*@@STAGE@@*/
window.CM_ART = ART;
var BIA = {}; D.B.forEach(function (b) { BIA[b.k] = b; });
var FRM = {}; D.F.forEach(function (f) { FRM[f.k] = f; });
var REG = D.R.map(function (r) { return { s: r[0], n: r[1], u: r[2], v: r[3], lab: r[4] }; });

/* Political headlines grouped by outlet once: per-outlet filters inside per-outlet loops were the slowest part of Bulgular. */
var POLBY = null;
function polOf(s) {
  if (!POLBY) { POLBY = {}; D.A.forEach(function (a) { if (a.p) (POLBY[a.s] = POLBY[a.s] || []).push(a); }); }
  return POLBY[s] || [];
}
var DAYS = Object.keys(D.meta.perDay).sort();
var WIN = (function () {
  var M = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  var f = function (d) { return +d.slice(8, 10) + " " + M[+d.slice(5, 7) - 1]; }, a = DAYS[0], b = DAYS[DAYS.length - 1];
  var v3 = D.meta.v3, st = v3 && v3.storedEnd;
  return { range: f(a) + " – " + f(b) + " " + b.slice(0, 4), days: DAYS.length, half: Math.ceil(DAYS.length / 2),
    stored: st ? " (" + f(a) + " – " + f(st) + " verisi)" : "" };
})();
/* Per outlet: headlines (all, per day) and its political headlines' load (sum, mean, standard deviation, how many at 25 or more). */
var STAT = wholeTotal("STAT", function () {
  var o = {};
  D.A.forEach(function (a) {
    var s = o[a.s] || (o[a.s] = { n: 0, pol: 0, sum: 0, hot: 0, days: {} }), d = a.d.slice(0, 10);
    s.n++; s.days[d] = (s.days[d] || 0) + 1;
    if (a.p) { s.pol++; s.sum += a.v; if (a.v >= 25) s.hot++; }
  });
  Object.keys(o).forEach(function (k) {
    var s = o[k], m = s.pol ? s.sum / s.pol : 0; s.mean = s.pol ? m : null;
    s.sd = Math.sqrt(polOf(k).reduce(function (t, a) { return t + (a.v - m) * (a.v - m); }, 0) / Math.max(1, s.pol - 1));
  });
  return o;
});
var LIVE = Object.keys(STAT).sort();

/* BANDS, bandOf and the headline rules: shared/analysis/rules.cjs, inlined here at build time
   (one scorer for the analyser and the pipeline, ADR-0002). */
/*@@RULES@@*/
var SECT = { gundem: "Gündem", dunya: "Dünya", ekonomi: "Ekonomi", siyaset: "Siyaset", yorum: "Yorum",
  egitim: "Eğitim", teknoloji: "Teknoloji", saglik: "Sağlık", kultur: "Kültür", medya: "Medya",
  cevre: "Çevre", spor: "Spor", magazin: "Magazin", yasam: "Yaşam", ilan: "İlan", diger: "Diğer" };

/* Cluster labels are the shared tokens, which arrive lowercased by the matcher.
   Presented raw they read as debug output, so they are re-cased for display —
   Turkish-aware, because "iran" must become "İran" and not "Iran". */
function tcase(w) { return w.charAt(0).toLocaleUpperCase("tr") + w.slice(1); }
function evTitle(e, n) { return e.c.slice(0, n || 4).map(tcase).join(" "); }
function clip(s, n) { return s.length > n ? s.slice(0, n - 1) + "…" : s; }

var MON = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
var fmtD = function (iso) { var d = new Date(iso + ":00Z"); return d.getUTCDate() + " " + MON[d.getUTCMonth()]; };
var fmtDT = function (iso) { var d = new Date(iso + ":00Z");
  return d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };


/* ============================================================== tooltip */
var TIP = null, TIPPIN = null; /* TIPPIN: element whose tooltip a tap pinned; only tipOff(true) or a new pin changes it */
function tipOn(e, html, pin) {
  if (TIPPIN && !pin) return;
  if (pin) TIPPIN = pin;
  TIP = TIP || $("#tip"); TIP.innerHTML = html; TIP.classList.add("on");
  var w = TIP.offsetWidth, h = TIP.offsetHeight;
  var x = Math.min(Math.max(8, e.clientX + 14), innerWidth - w - 8);
  var y = e.clientY - h - 12; if (y < 8) y = e.clientY + 18;
  TIP.style.left = x + "px"; TIP.style.top = y + "px";
}
function tipOff(force) { if (TIPPIN && !force) return; TIPPIN = null; if (TIP) TIP.classList.remove("on"); }
function bindTip(node, html) {
  node.addEventListener("pointerenter", function (e) { tipOn(e, html); });
  node.addEventListener("pointermove", function (e) { tipOn(e, html); });
  node.addEventListener("pointerleave", tipOff);
}

/* =============================================================== charts */
var NS = "http://www.w3.org/2000/svg";
function svg(w, h) { var s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 " + w + " " + h); s.setAttribute("width", "100%");
  s.setAttribute("role", "img"); return s; }
function mk(n, at) { var e = document.createElementNS(NS, n);
  for (var k in at) e.setAttribute(k, at[k]); return e; }
/* An svg link to draw a label into; without an address, a plain group. */
function mkA(s, h) { return s.appendChild(h ? mk("a", { "class": "lnk", href: h }) : mk("g", {})); }

/* Sequential ramp for intensity: one hue, light to dark, four steps. */
function seq(v) { return v >= 65 ? "var(--seq4)" : v >= 45 ? "var(--seq3)" : v >= 25 ? "var(--seq2)" : "var(--seq1)"; }
/* Diverging scale for placement: two poles, neutral midpoint. No placement on record is not the midpoint: it has its own
   colour, and styles.css draws its dots hollow and its lines dashed where the mark allows. */
function lean(v) { return v == null ? "var(--none)" : v < 45 ? "var(--left)" : v > 55 ? "var(--right)" : "var(--mid)"; }

/* ===================================================== figure primitives ==
   Adapted from the diagram-design grammar. Four rules carry most of the look:
   every coordinate sits on a 4px grid; mono/tracked/uppercase for axis and tag
   text, sans for names, italic serif for editorial asides; the accent colour
   marks one or two focal marks and nothing else; and overlapping marks get a
   paper-coloured underlay so no mark is ever read through another. */
var G4 = function (n) { return Math.round(n / 4) * 4; };

/* Text roles. `eb` = the tracked mono tag used for axis and scale labels,
   `nm` = a human-readable name, `val` = a number, `note` = an aside. */
function tx(s, x, y, str, o) {
  o = o || {};
  var role = o.role || "nm";
  var at = { x: x, y: y, fill: o.fill || (role === "val" ? "var(--ink2)" : role === "eb" ? "var(--muted)" : "var(--ink2)"),
    "font-size": o.size || 13,
    "text-anchor": o.anchor || "start" };
  if (role === "eb" || role === "val") { at["font-family"] = "var(--ff-m)"; }
  if (role === "eb") { at["letter-spacing"] = ".14em"; }
  if (role === "note") { at["font-family"] = "var(--ff-d)"; at["font-style"] = "italic"; }
  if (o.weight) at["font-weight"] = o.weight;
  if (o.opacity != null) at.opacity = o.opacity;
  if (o.rotate) at.transform = "rotate(" + o.rotate + " " + x + " " + y + ")";
  /* A halo of the surface colour keeps a label readable where it crosses a
     rule or another mark — the alternative is text sitting under a line. */
  if (o.halo) { at.stroke = "var(--surface)"; at["stroke-width"] = o.halo; at["paint-order"] = "stroke fill"; }
  var e = mk("text", at);
  e.textContent = role === "eb" && o.keepCase !== 1 ? String(str).toLocaleUpperCase("tr") : str;
  s.appendChild(e);
  return e;
}

/** A data point: paper underlay, translucent fill, full-strength stroke. */
function dotMark(s, x, y, r, color, o) {
  o = o || {};
  var g = mk("g", {});
  g.appendChild(mk("circle", { cx: x, cy: y, r: r, fill: "var(--surface)" }));
  g.appendChild(mk("circle", { cx: x, cy: y, r: r, fill: color,
    "fill-opacity": o.opacity == null ? .22 : o.opacity,
    stroke: color, "stroke-width": o.focal ? 1.2 : 1 }));
  s.appendChild(g);
  return g;
}

/** Hairline rule — the recessive furniture every plot is built on. */
function rule(s, x1, x2, y, strong) {
  s.appendChild(mk("line", { x1: x1, x2: x2, y1: y, y2: y,
    stroke: strong ? "var(--line2)" : "var(--line)", "stroke-width": strong ? 1 : .8 }));
}
function vrule(s, x, y1, y2, strong) {
  s.appendChild(mk("line", { x1: x, x2: x, y1: y1, y2: y2,
    stroke: strong ? "var(--line2)" : "var(--line)", "stroke-width": strong ? 1 : .8 }));
}

/** Editorial callout: italic serif text, dashed Bézier leader, landing dot.
    Reserved for the one or two things a reader should look at first — more
    than two and it stops being signal and becomes commentary. */


/** Legend strip, in HTML below the figure — never floating in the plot. */
function legendHTML(items, label) {
  return '<div class="fig-legend"><span class="lb">' + (label || "Açıklama") + "</span>" +
    items.map(function (it) {
      var m = it.line ? '<em class="ln" style="background:' + it.c + '"></em>' :
        it.dash ? '<em class="dash"></em>' :
        '<em style="background:' + (it.c || "var(--muted)") + (it.ring ? ";box-shadow:inset 0 0 0 1px " + it.ring : "") + '"></em>';
      return '<span class="k">' + m + esc(it.t) + "</span>";
    }).join("") + "</div>";
}

/** Sequential scale key. The ramp's two lightest steps sit under 3:1 against
    paper, so the key states the numbers rather than relying on the swatches. */
function scaleHTML(lo, hi, label) {
  return '<span class="fig-scale">' + esc(label || "yoğunluk") + " " + lo +
    '<i><b style="background:var(--seq1)"></b><b style="background:var(--seq2)"></b>' +
    '<b style="background:var(--seq3)"></b><b style="background:var(--seq4)"></b></i>' + hi + "</span>";
}

/** Figure wrapper: eyebrow, body, optional takeaway and legend. */
function fig(id, eyebrow, o) {
  o = o || {};
  return '<figure class="fig">' +
    '<div class="fig-eb"><span>' + esc(eyebrow) + "</span>" +
    (o.right ? '<span class="rt">' + o.right + "</span>" : "") + "</div>" +
    '<div class="fig-body" id="' + id + '"></div>' +
    (o.legend || "") +
    (o.take ? '<div class="fig-take">' + o.take + "</div>" : "") +
    "</figure>";
}

/** Horizontal bar chart. rows:[{label,value,color?,display?,focal?,tip?}]
    opt.ref sets a reference value: bars then read as distance from a baseline
    (above/below the corpus average) rather than as bare magnitudes, which is
    the difference between "this outlet triggers 40 times" and "this outlet
    triggers twice as often as everyone else". */

/* ============================================================= dumbbell ==
   Two values per row joined by a line. Used where the DISTANCE between the two
   numbers is the finding, not either number on its own: an outlet's trust
   among its own readers against everyone else's (the span is polarisation),
   or an outlet's calmest topic against its loudest (the span is how much its
   register moves). Two separate bar charts hide exactly this — the reader has
   to hold one chart in memory while scanning the other. */
function dumbbellChart(rows, opt) {
  opt = opt || {};
  var rh = 24, padL = G4(opt.padL || 128), padR = G4(opt.padR || 96), padT = 32, padB = 32;
  var w = 720, h = G4(padT + rows.length * rh + padB);
  var lo = opt.min != null ? opt.min : 0;
  var hi = opt.max != null ? opt.max : 10;
  var s = svg(w, h), iw = w - padL - padR;
  var X = function (v) { return padL + iw * ((v - lo) / (hi - lo)); };

  (opt.ticks || [lo, (lo + hi) / 2, hi]).forEach(function (v) {
    var x = G4(X(v));
    vrule(s, x, padT - 12, h - padB + 4);
    tx(s, x, h - padB + 20, v, { role: "val", anchor: "middle", fill: "var(--muted)" });
  });
  if (opt.axis) tx(s, padL, 14, opt.axis, { role: "eb" });

  rows.forEach(function (r, i) {
    var y = G4(padT + i * rh) + rh / 2;
    var xa = X(r.a.v), xb = X(r.b.v);
    var g = mkA(s, r.href);
    tx(g, padL - 12, y + 4, clip(r.label, Math.floor((padL - 20) / 6.1)),
      { anchor: "end", weight: r.focal ? 600 : 400,
        fill: r.focal ? "var(--ink)" : "var(--ink2)" });
    /* The connector is the measurement: it carries the accent when the span is
       the one the surrounding text is talking about. */
    g.appendChild(mk("line", { x1: xa, x2: xb, y1: y, y2: y,
      stroke: r.focal ? "var(--hot)" : "var(--line2)",
      "stroke-width": r.focal ? 2.5 : 2, "stroke-linecap": "round" }));
    dotMark(g, xa, y, 5, r.a.c || "var(--muted)", { opacity: .3 });
    dotMark(g, xb, y, 5, r.b.c || "var(--ink)", { opacity: .3, focal: r.focal });
    /* The span, printed. A reader should not have to measure pixels to get the
       number the row exists to report. */
    tx(g, w - padR + 12, y + 4, r.gapLabel != null ? r.gapLabel :
      (r.b.v - r.a.v > 0 ? "+" : "") + dec(r.b.v - r.a.v),
      { role: "val", fill: r.focal ? "var(--hot)" : "var(--ink2)", weight: r.focal ? 600 : 400 });
    if (r.tip) bindTip(g, r.tip);
  });
  return s;
}

/** Diverging bar: values read as distance from a centre, in two directions.
    A zero-anchored bar chart cannot show "below average" at all — everything
    grows the same way and the sign disappears into the label. */

/** Outlet placement strip: diverging 0-100 with每 outlet marked. */


/** Coverage matrix: outlet × day, sequential fill. */
function matrixChart(srcs) {
  var cw = 44, ch = 19, padL = 112, padT = 30;
  var w = padL + DAYS.length * cw + 20, h = padT + srcs.length * ch + 14;
  var s = svg(w, h);
  var max = 0; srcs.forEach(function (k) { DAYS.forEach(function (d) { max = Math.max(max, STAT[k].days[d] || 0); }); });
  DAYS.forEach(function (d, j) {
    var t = mk("text", { x: padL + j * cw + cw / 2, y: padT - 10, "text-anchor": "middle",
      fill: "var(--muted)", "font-size": 13, "font-family": "var(--ff-m)" });
    t.textContent = d.slice(8); s.appendChild(t);
  });
  srcs.forEach(function (k, i) {
    var y = padT + i * ch;
    var lb = mk("text", { x: padL - 9, y: y + ch / 2 + 3.5, "text-anchor": "end", fill: "var(--ink2)", "font-size": 13 });
    lb.textContent = srcName(k); mkA(s, srcHref(k)).appendChild(lb);
    DAYS.forEach(function (d, j) {
      var n = STAT[k].days[d] || 0;
      var g = mk("rect", { x: padL + j * cw + 1, y: y + 1, width: cw - 3, height: ch - 3, rx: 2,
        fill: n === 0 ? "var(--sunk)" : seq(Math.min(100, 18 + 82 * (n / max))),
        stroke: "var(--line)", "stroke-width": .8 });
      bindTip(g, "<span class='k'>" + esc(srcName(k)) + " · " + fmtD(d + "T00:00") + "</span>" +
        (n === 0 ? "Bu gün için akışta kayıt yok" : n + " haber"));
      s.appendChild(g);
    });
  });
  return s;
}

function spreadEvents() { return D.E.slice().sort(function (x, y) { return y.p - x.p; }).slice(0, 26); }
/** Event spread: one row per event, min→max intensity range. */
function spreadChart(evs) {
  var padL = 172, padR = 42, padT = 26, rh = 19;
  var w = 700, h = padT + evs.length * rh + 26; var iw = w - padL - padR;
  var s = svg(w, h);
  s.setAttribute("aria-label", "Olay başına en düşük ve en yüksek yoğunluk");
  [0, 25, 50, 75, 100].forEach(function (v) {
    var x = padL + iw * v / 100;
    s.appendChild(mk("line", { x1: x, x2: x, y1: padT - 6, y2: h - 22, stroke: "var(--line)", "stroke-width": 1 }));
    var t = mk("text", { x: x, y: h - 8, "text-anchor": "middle", fill: "var(--muted)",
      "font-size": 13, "font-family": "var(--ff-m)" }); t.textContent = v; s.appendChild(t);
  });
  evs.forEach(function (e, i) {
    var arts = e.a.map(function (id) { return ART[id]; });
    var vs = arts.map(function (a) { return a.v; });
    var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
    var y = padT + i * rh + rh / 2;
    var g = mkA(s, "#/olay?e=" + e.i);
    var lb = mk("text", { x: padL - 9, y: y + 3.5, "text-anchor": "end", fill: "var(--ink2)", "font-size": 13 });
    lb.textContent = clip(storyLabel(e), 25); g.appendChild(lb);
    g.appendChild(mk("line", { x1: padL + iw * lo / 100, x2: padL + iw * hi / 100, y1: y, y2: y,
      stroke: "var(--line2)", "stroke-width": 2, "stroke-linecap": "round" }));
    arts.forEach(function (a) {
      var pf = SRC[a.s];
      g.appendChild(mk("circle", { cx: padL + iw * a.v / 100, cy: y, r: 4,
        fill: lean(pf ? pf.lean : null), stroke: "var(--surface)", "stroke-width": 1.5 }));
    });
    bindTip(g, "<span class='k'>" + esc(storyLabel(e)) + "</span>" + e.s.length +
      " kurum · yoğunluk " + lo + "–" + hi + " (aralık " + (hi - lo) + ")");
  });
  return s;
}


/* ================================================================= nav = */
/* Two-level header. SECTIONS are the pills; each section's `tabs` are the second
   level. A section with one view shows no strip, so the strip appearing is
   itself the signal that the section holds more than one thing. Detail pages
   (an event, an outlet) belong to a section and keep its pill lit. */
var SECTIONS = [
  { p: "/", label: "Giriş", fn: pgAnlati },
  { p: "/olaylar", label: "Olaylar", fn: pgEvents, tabs: [
    ["liste", "Tüm olaylar"], ["kor", "Kör noktalar"], ["ilan", "Resmî ilanlar"]] },
  { p: "/benim", label: "Benim", fn: pgMine, tabs: [
    ["akis", "Size özel"], ["denge", "Haber dengem"], ["takip", "Takip ettiklerim"]] },
  { p: "/anlati", label: "Anlatı", fn: pgAnlati },
  { p: "/kurumlar", label: "Kurumlar", fn: pgSources, tabs: [
    ["liste", "Kurumlar"], ["karsilastir", "Karşılaştır"], ["siyaset", "Siyaset"], ["kayit", "Kayıt ve güven"]] },
  { p: "/yontem", label: "Yöntem", fn: pgYontem7 }
];
var DETAIL = { "/olay": { fn: pgOlay7, of: "/olaylar" }, "/kurum": { fn: pgSource, of: "/kurumlar" },
  "/konu": { fn: pgTopic, of: "/olaylar" }, "/ara": { fn: pgSearch, of: "/" } };
var ADMIN = { p: "/yonetim", label: "Yönetim", fn: pgAdmin, tabs: [
  ["panel", "Panel"], ["bilissel", "Bilişsel inceleme (YZ)"], ["inceleme", "İnceleme kuyruğu"], ["ozet", "Özet bildirimleri"], ["saglik", "Akış sağlığı"]] };

function secFor(path) {
  if (path === ADMIN.p) return ADMIN;
  if (DETAIL[path]) path = DETAIL[path].of;
  return SECTIONS.filter(function (s) { return s.p === path; })[0] || null;
}
/* An address with no page, or a story link whose id is not in the data: a normal page that says so, with no nav item lit. */
function missingSec(title, text, links) {
  return { p: null, label: title, fn: function () {
    return '<div class="wrap page"><div class="phead"><h1>' + title + '</h1><p class="lede">' + text + "</p></div>" +
      '<form role="search" onsubmit="location.hash=\'#/ara?q=\'+encodeURIComponent(this.q.value);return false">' +
      '<input type="search" name="q" class="xsearch" placeholder="Olay ya da kurum ara" aria-label="Olay ya da kurum ara" autocomplete="off"></form>' +
      '<p style="margin-top:16px">' + links.map(function (l) { return '<a class="chip" href="' + l[0] + '">' + l[1] + "</a>"; }).join(" ") + "</p></div>";
  } };
}
var NO_PAGE = missingSec("Sayfa bulunamadı", "Bu adreste bir sayfa yok.", [["#/", "Ana sayfaya dön"]]);
var NO_STORY = missingSec("Haber bulunamadı", "Bu bağlantıdaki haber sitedeki veride yok.", [["#/ara", "Haber ara"], ["#/", "Ana sayfaya dön"]]);
function go(h) { location.hash = h; }


function tabOf(sec, q) {
  if (!sec.tabs) return null;
  var t = q.t;
  var tabs = v3tabsOf(sec);
  return tabs.filter(function (x) { return x[0] === t; }).length ? t : tabs[0][0];
}
/* Circle geometry from the original component: a circle wide enough that its
   arc covers the pill when scaled, seated just below the bottom edge. */
function layoutPills() {
  [].forEach.call(document.querySelectorAll(".pill"), function (p) {
    var c = p.querySelector(".hover-circle"); if (!c) return;
    var r = p.getBoundingClientRect(), w = r.width, h = r.height; if (!w || !h) return;
    var R = ((w * w) / 4 + h * h) / (2 * h);
    var Dm = Math.ceil(2 * R) + 2;
    var delta = Math.ceil(R - Math.sqrt(Math.max(0, R * R - (w * w) / 4))) + 1;
    c.style.width = Dm + "px"; c.style.height = Dm + "px"; c.style.bottom = -delta + "px";
    c.style.transformOrigin = "50% " + (Dm - delta) + "px";
  });
}

/* The review/operations area is a separate application, not another public
   section: it never shares the masthead, PillNav or AcidSquares hero. It
   gets its own minimal top bar, its own tab strip, and a standing notice
   that nothing decided here is written back to the corpus or shown to a
   reader — only kept in this browser's storage. */
function adminShell(tab) {
  return '<div class="admtop"><div class="row">' +
    '<span class="mk" aria-hidden="true"></span><b>Çapraz Manşet ' + SITE_VERSION + '</b>' +
    '<span class="badge">Yönetim</span><span class="sp"></span>' +
    '<a class="back" href="#/">← Siteye dön</a>' +
    '<button class="icobtn" id="theme" aria-label="Açık/koyu tema">' +
      '<svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.3">' +
      '<path d="M7.5 1.6a5.9 5.9 0 1 0 5.9 5.9 4.6 4.6 0 0 1-5.9-5.9Z"/></svg></button>' +
    "</div></div>" +
    '<div class="admbar"><div class="wrap"><b>Bu bölüm editör içindir, okur için değil.</b> ' +
    (tab === "bilissel" ? "Bu sekmedeki ret ve düzeltmeler paylaşılan kayda yazılır ve kamu sayfalarındaki YZ sonuçlarını hemen değiştirir; yalnızca site sahibi yazabilir." :
      "Onay, işaretleme ve notlar yalnızca bu tarayıcıda saklanır; veri setine yazılmaz ve kamu görünümünde hiçbir yerde görünmez.") + "</div></div>" +
    '<div class="admtabs"><div class="wrap">' +
    v3adminTabs(ADMIN.tabs).map(function (t) {
      return '<a class="admtab' + (t[0] === tab ? " on" : "") + '" href="#' + ADMIN.p +
        "?t=" + t[0] + '">' + t[1] + "</a>";
    }).join("") + "</div></div>";
}
function adminFoot() {
  return '<div class="admfoot">Yönetim görünümü · durum yalnızca bu tarayıcıda saklanır · ' +
    '<a href="#/">kamu görünümüne dön</a></div>';
}

/* ================================================================ pages */


/* Story label: the least-loaded headline in the cluster. Using the plainest
   account as the name of the story is the same principle the site argues for —
   describe the event, then show what each outlet added to it. */
function storyLabel(e) {
  if (e.t) return e.t;
  var arts = e.a.map(function (i) { return ART[i]; });
  var plain = arts.slice().sort(function (x, y) { return x.v - y.v; })[0];
  return plain ? plain.t : evTitle(e, 4);
}



/* The comparison view. Everything the site is for happens in this function. */

/* One handler for every device chip and every highlighted word on the page.
   Both carry the article id, so the modal shows the exact firing rather than a
   generic definition. */
function wireDevices(root) {
  var hitFor = function (node, key) {
    var host = node.closest ? node.closest("[data-aid]") : null;
    var a = host ? ART[host.getAttribute("data-aid")] : null;
    if (!a) return null;
    var e = a.e.filter(function (x) { return x[0] === key; })[0];
    if (!e) return { article: a };
    return { article: a, terms: String(e[1] || "").split(", ").filter(Boolean),
      level: e[2], why: String(e[3] || "").split(",").filter(Boolean),
      rule: (RULEDEF.filter(function (r) { return r[0] === key; })[0] || [])[1] };
  };
  [].forEach.call(root.querySelectorAll(".devchip"), function (btn) {
    btn.onclick = function () { var k = btn.getAttribute("data-k"); openBias(k, hitFor(btn, k)); };
  });
  [].forEach.call(root.querySelectorAll("mark.hl"), function (mk2) {
    var k = mk2.getAttribute("data-k"), b = REG[k] || BIA[k];
    if (b) bindTip(mk2, "<span class='k'>" + esc(b.en) + "</span>" + esc(b.tr || "") +
      " — tıklayarak kanıtı ve açıklamasını açın");
    mk2.onclick = function () { openBias(k, hitFor(mk2, k)); };
    mk2.onkeydown = function (ev) { if (ev.key === "Enter") openBias(k, hitFor(mk2, k)); };
  });
  [].forEach.call(root.querySelectorAll("[data-bias]"), function (n) {
    n.style.cursor = "pointer";
    n.onclick = function () {
      var k = n.getAttribute("data-bias"); openBias(k, hitFor(n, k)); };
  });
}

/* ================================================== headline highlighting ==
   The core move of the whole site: show the headline and mark the exact words
   that triggered a device. "Bias score 85" is a number to take on trust;
   "Siyonist katilden alçakça tehdit" with `katil` marked is the evidence, and
   the reader can disagree with it. Everything else here is scaffolding for this.

   Turkish note: toLocaleLowerCase("tr") is length-preserving for İ and I (they
   map to i and ı, one char each), so offsets found in the lowered string map
   straight back onto the original. The en-US lowercase of İ is two code points
   and would shift every later offset. */
function hlTitle(a) {
  var t = a.t || "";
  if (!a.e || !a.e.length) return esc(t);
  var low = t.toLocaleLowerCase("tr");
  var spans = [];
  a.e.forEach(function (pair) {
    var key = pair[0];
    String(pair[1] || "").split(", ").forEach(function (term) {
      term = term.trim(); if (!term) return;
      var needle = term.toLocaleLowerCase("tr");
      var from = 0, i;
      while ((i = low.indexOf(needle, from)) >= 0) {
        spans.push({ a: i, b: i + needle.length, k: key });
        from = i + needle.length;
      }
    });
  });
  if (!spans.length) return esc(t);
  spans.sort(function (x, y) { return x.a - y.a || y.b - x.b; });
  var out = "", at = 0;
  spans.forEach(function (sp) {
    if (sp.a < at) return;                 // overlapping match already covered
    out += esc(t.slice(at, sp.a));
    out += '<mark class="hl" data-k="' + esc(sp.k) + '" tabindex="0">' +
      esc(t.slice(sp.a, sp.b)) + "</mark>";
    at = sp.b;
  });
  return out + esc(t.slice(at));
}

/* Small pills naming the devices a headline triggered. */
function devChips(a) {
  if (!a.k || !a.k.length) return "";
  return a.k.map(function (k) {
    var b = BIA[k];
    return '<button class="devchip" data-k="' + esc(k) + '">' +
      esc(b ? b.en : k) + "</button>";
  }).join("");
}

function artRow(a, opt) {
  opt = opt || {};
  var pf = SRC[a.s], b = bandOf(a.v);
  return '<div class="artrow" data-aid="' + a.i + '"><div class="sc" style="color:' +
    (a.v >= 45 ? "var(--hot)" : "var(--ink2)") + '">' + a.v + "</div>" +
    '<div><div class="ttl">' + (artUrl(a) ?
      '<a class="hlnk" href="' + esc(artUrl(a)) + '" target="_blank" rel="noopener">' + hlTitle(a) + "</a>" :
      hlTitle(a)) + "</div>" +
    '<div class="meta"><span class="dot" style="background:' + lean(pf ? pf.lean : null) + '"></span>' +
    (opt.noSrc ? "" : esc(pf ? pf.n : a.s) + "<span>·</span>") + fmtDT(a.d) +
    "<span>·</span>" + esc(b.tr) + "</div>" +
    (a.k.length ? '<div class="devs">' + devChips(a) + "</div>" : "") + "</div>" +
    '<div style="min-width:70px"><div class="bar"><i style="width:' + a.v +
    "%;background:" + seq(a.v) + '"></i></div></div></div>';
}

/** Inline range strip: the event's spread drawn at the size of a table cell.
    "Aralık 42" is the site's central number and it was printed as a bare
    integer — the one column a reader most needs to compare down the page was
    the one with no visual at all. Each dot is one outlet's headline, placed on
    a shared 0-100 scale and coloured by that outlet's register placement, so a
    wide strip with red at one end and blue at the other is legible at a glance. */
function rangeStrip(e) {
  var W = 132, H = 22, pad = 4, iw = W - pad * 2;
  var arts = e.a.map(function (i) { return ART[i]; });
  var vs = arts.map(function (a) { return a.v; });
  var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
  var X = function (v) { return pad + iw * (v / 100); };
  var g = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H +
    '" role="img" aria-label="Yoğunluk aralığı ' + lo + " – " + hi + '">' +
    '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + (H / 2) +
    '" y2="' + (H / 2) + '" stroke="var(--line)" stroke-width="1"/>' +
    '<line x1="' + X(lo).toFixed(1) + '" x2="' + X(hi).toFixed(1) + '" y1="' + (H / 2) +
    '" y2="' + (H / 2) + '" stroke="var(--line2)" stroke-width="3" stroke-linecap="round"/>';
  arts.forEach(function (a) {
    var pf = SRC[a.s];
    g += '<circle cx="' + X(a.v).toFixed(1) + '" cy="' + (H / 2) + '" r="3.4" fill="' +
      lean(pf ? pf.lean : null) + '" stroke="var(--surface)" stroke-width="1.2"/>';
  });
  return g + "</svg>";
}

/* ================================================== reporting spectrum ===
   An event drawn as the thing it actually is: a set of newsrooms placed along
   the political scale, each having written the same occurrence with a
   different amount of loaded language. A ranked list hides the two facts that
   matter — WHERE on the spectrum the coverage sat, and whether the loudest
   headline came from one end of it or from the middle. */
function spectrumCard(e) {
  var arts = e.a.map(function (i) { return ART[i]; });
  var vs = arts.map(function (a) { return a.v; });
  var lo = Math.min.apply(null, vs), hi = Math.max.apply(null, vs);
  var top = arts.slice().sort(function (a, b) { return b.v - a.v; })[0];
  var bot = arts.slice().sort(function (a, b) { return a.v - b.v; })[0];
  var c = evCoverage(e);

  /* Dots are placed by the outlet's register position and sized by how loaded
     its headline was, so a big dot far from the middle and a big dot in the
     middle are equally visible — which is the point, because the corpus says
     loudness does not follow position. */
  var dots = arts.map(function (a) {
    var pf = SRC[a.s];
    if (!pf || pf.lean == null) return "";
    var r = 5 + (a.v / 100) * 12;
    return '<span class="spec-dot" style="left:' + pf.lean + "%;width:" + r.toFixed(1) +
      "px;height:" + r.toFixed(1) + "px;background:" + lean(pf.lean) +
      ";opacity:" + (0.45 + (a.v / 100) * 0.55).toFixed(2) + '" title="' +
      esc((pf.n || a.s) + " · yerleşim " + pf.lean + " · yoğunluk " + a.v) + '"></span>';
  }).join("");

  return '<a class="spec-card" href="#/olay?e=' + e.i + '">' +
    "<h3>" + esc(storyLabel(e)) + "</h3>" +
    '<div class="spec-meta"><span>' + e.s.length + " kurum</span>" +
    "<span>" + fmtD(e.f) + "</span>" +
    (e.k === "event" ? "" : '<span class="tag">doğrulanmamış küme</span>') +
    '<span style="margin-left:auto" class="spec-gap"><b>' + e.p + "</b> puanlık ayrışma</span>" +
    "</div>" +
    '<div class="spec-rail"><span class="spec-axis"></span>' +
    [0, 25, 50, 75, 100].map(function (t) {
      return '<span class="spec-tick" style="left:' + t + '%"></span>'; }).join("") +
    dots + "</div>" +
    '<div class="spec-scale"><span>Sol</span><span>Merkez</span><span>Sağ</span></div>' +
    '<div style="margin-top:12px;display:grid;grid-template-columns:1fr 1fr;gap:12px;' +
    'font-size:var(--fs-s);color:var(--ink2)">' +
    '<div><span class="eyebrow" style="font-size:var(--fs-s)">En yalın</span><div style="margin-top:3px">' +
    esc(srcName(bot.s)) + ' <span class="num" style="color:var(--muted)">' +
    bot.v + "</span></div></div>" +
    '<div><span class="eyebrow" style="font-size:var(--fs-s)">En yüklü</span><div style="margin-top:3px">' +
    esc(srcName(top.s)) + ' <span class="num" style="color:var(--hot)">' +
    top.v + "</span></div></div></div>" +
    (c.left === 0 || c.right === 0 ?
      '<div style="margin-top:10px"><span class="tag b">' +
      (c.left === 0 ? "sol yerleşimli kurum vermedi" : "sağ yerleşimli kurum vermedi") +
      "</span></div>" : "") +
    "</a>";
}

function evTable(list) {
  var h = '<div class="scroller panel"><table><thead><tr><th>Olay</th><th class="r">Kurum</th>' +
    '<th class="r">Haber</th><th class="r">Yoğunluk</th><th>Ayrışma aralığı</th><th>Tarih</th>' +
    "</tr></thead><tbody>";
  list.forEach(function (e) {
    h += '<tr style="cursor:pointer" onclick="location.hash=\'/olay?e=' + e.i + '\'">' +
      "<td>" + evA(e) + "</td>" +
      '<td class="r num">' + e.s.length + "</td><td class=\"r num\">" + e.n + "</td>" +
      '<td class="r num">' + e.m + "</td>" +
      '<td style="white-space:nowrap"><span style="display:inline-flex;align-items:center;gap:8px">' +
      rangeStrip(e) + '<b class="num" style="font-size:var(--fs-s);color:' +
      (e.p >= 30 ? "var(--hot)" : "var(--ink2)") + '">' + e.p + "</b></span></td>" +
      "<td class=\"mono\" style=\"font-size:var(--fs-s);color:var(--muted)\">" + fmtD(e.f) + "</td></tr>";
  });
  return h + "</tbody></table></div>";
}

/* Coverage blocs. An outlet counts to a bloc by its register placement, which is
   supplied data, not our assessment — so a bloc count is "outlets the register
   places on this side", never "the left said X". */
function bloc(slug) { var p = SRC[slug]; if (!p || p.lean == null) return "none"; /* no placement on record: never counted as centre */
  return p.lean < 45 ? "left" : p.lean > 55 ? "right" : "mid"; }
/* The legend entry for outlets without a placement, given only when one of these outlets has none. */
function noneKey(slugs) { return slugs.some(function (s) { return bloc(s) === "none"; }) ? [{ c: "var(--none)", kind: "o", t: "yerleşimsiz" }] : []; }
function evCoverage(e) {
  var c = { left: 0, mid: 0, right: 0, none: 0 };
  e.s.forEach(function (s) { c[bloc(s)]++; });
  c.total = e.s.length - c.none;
  return c;
}
function covBar(c) {
  var t = c.total || 1;
  return '<div class="cov">' +
    (c.left ? '<i style="width:' + (100 * c.left / t) + '%;background:var(--left)"></i>' : "") +
    (c.mid ? '<i style="width:' + (100 * c.mid / t) + '%;background:var(--mid)"></i>' : "") +
    (c.right ? '<i style="width:' + (100 * c.right / t) + '%;background:var(--right)"></i>' : "") +
    "</div><div class=\"covleg\">" +
    '<span><em style="background:var(--left)"></em>Sol ' + orN(c.left) + "</span>" +
    '<span><em style="background:var(--mid)"></em>Merkez ' + orN(c.mid) + "</span>" +
    '<span><em style="background:var(--right)"></em>Sağ ' + orN(c.right) + "</span></div>";
}

/* Which side of the spectrum gave each event: the coverage matrix, shown on the Nasıl çalışır page. */
function kapsamaHTML() {
  var h = '<p>Her olay için, onu veren kurumların kayıt defterindeki siyasi yerleşimlerine göre dağılımı. ' +
    'Bloklar <b>sağlanan yerleşimlerden</b> türetilir; bu sitenin kendi değerlendirmesi değildir. En çok kurumun verdiği 24 olay:</p>';
  var evs = D.E.slice().sort(function (a, b) { return b.s.length - a.s.length; });
  h += '<div class="grid g2">';
  evs.slice(0, 24).forEach(function (e) {
    var c = evCoverage(e);
    h += '<div class="card" style="cursor:pointer" onclick="location.hash=\'/olay?e=' + e.i + '\'">' +
      '<div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline">' +
      "<b>" + evA(e) + "</b>" +
      '<span class="tag">' + e.s.length + " kurum</span></div>" +
      '<div style="margin-top:11px">' + covBar(c) + "</div></div>";
  });
  return h + "</div>";
}
var EVVIEW = "spectrum";
function renderEvents() {
  var k = $("#esort") ? $("#esort").value : "p";
  var q = (($("#esearch") && $("#esearch").value) || "").toLocaleLowerCase("tr");
  var list = D.E.slice().sort(function (a, b) {
    if (k === "p") return b.p - a.p || b.s.length - a.s.length;
    if (k === "s") return b.s.length - a.s.length || b.p - a.p;
    if (k === "m") return b.m - a.m;
    return b.f.localeCompare(a.f);
  }).filter(function (e) {
    if (!q) return true;
    return storyLabel(e).toLocaleLowerCase("tr").indexOf(q) >= 0 ||
      e.s.some(function (sl) {
        return (srcName(sl)).toLocaleLowerCase("tr").indexOf(q) >= 0; });
  });
  var box = $("#elist"); if (!box) return;
  var cnt = $("#ecount");
  if (cnt) cnt.textContent = orN(list.length) + " olay";
  box.innerHTML = EVVIEW === "table" ? evTable(list) :
    '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:14px">' +
    list.map(spectrumCard).join("") + "</div>";
}


/* Kurumlar overview rows, shared by the finding text (render) and the charts (v2After). */
function kuMean() {
  /* Mean load with its 95 % interval: a mean bar hid how sure each number is (small outlets swing). */
  var rows = LIVE.filter(function (k) { return STAT[k].pol >= 20; }).map(function (k) {
    var n = STAT[k].pol, m = STAT[k].mean || 0, se = n > 1 ? 1.96 * STAT[k].sd / Math.sqrt(n) : 0;
    return { k: k, n: n, label: srcName(k), sw: lean(SRC[k] ? SRC[k].lean : null), go: "#/kurum?s=" + k, val: dec(m, 1),
      pts: [{ v: m, lo: Math.max(0, m - se), hi: m + se, c: lean(SRC[k] ? SRC[k].lean : null), big: true, hollow: bloc(k) === "none" }],
      tip: "<span class='k'>" + esc(srcName(k)) + "</span>Ortalama " + dec(m, 1) + " · %95 aralık " + dec(Math.max(0, m - se), 1) + "–" + dec(m + se, 1) + "<br>" + orN(n) + " siyasi haber<br>Tıklayın: kurum sayfası" };
  }).sort(function (x, y) { return y.pts[0].v - x.pts[0].v; });
  var all = 0, n = 0; LIVE.forEach(function (k) { all += STAT[k].sum; n += STAT[k].pol; });
  return { rows: rows, all: all / (n || 1) };
}
function keyCounts() {
  return wholeTotal("keys", function () {
    var kk = {}, kb = { left: {}, mid: {}, right: {} }, nb = { left: 0, mid: 0, right: 0 };
    D.A.forEach(function (x) { var b = bloc(x.s); if (x.p && nb[b] != null) nb[b]++;
      x.k.forEach(function (k) { kk[k] = (kk[k] || 0) + 1; if (x.p && kb[b]) kb[b][k] = (kb[b][k] || 0) + 1; }); });
    return { kk: kk, kb: kb, nb: nb };
  });
}
function kuKeys() {
  /* Each framing structure by bloc: rate per 100 political headlines, so the larger bloc does not win by volume. */
  var C = keyCounts(), kk = C.kk, kb = C.kb, nb = C.nb;
  var bks = ["left", "mid", "right"].filter(function (b) { return nb[b]; }), rate = function (b, k) { return 100 * (kb[b][k] || 0) / nb[b]; };
  var rows = Object.keys(kk).sort(function (x, y) { return kk[y] - kk[x]; }).map(function (k) {
    return { k: k, n: kk[k], label: BIA[k] ? BIA[k].en : k, sub: BIA[k] ? BIA[k].tr : "", span: "pts", val: orN(kk[k]),
      pts: bks.map(function (b) { return { v: rate(b, k), c: "var(--" + b + ")" }; }),
      tip: "<span class='k'>" + esc(BIA[k] ? BIA[k].en : k) + " · " + esc(BIA[k] ? BIA[k].tr : "") + "</span>" + orN(kk[k]) + " başlık<br>" +
        bks.map(function (b) { return SIDE[b] + ": 100 siyasi başlıkta " + dec(rate(b, k), 2); }).join("<br>") + (BIA[k] && BIA[k].df ? "<br>" + esc(BIA[k].df) : "") };
  });
  return { rows: rows, bks: bks, rate: rate };
}
/* The two Kurumlar overview charts as finding blocks (claim, chart, caption, meaning, method, table). */
function kuFindMean() {
  var M = kuMean(), r = M.rows, hi = r[0], lo = r[r.length - 1];
  if (!hi) return findingBlock({ id: "kurum-ortalama", claim: "Yeterli siyasi haberi olan kurum yok.", viz: fig("cmean", "kurum başına ortalama yoğunluk · 0–100") });
  return findingBlock({ id: "kurum-ortalama",
    claim: "Siyasi haberlerde en yüklü dili <b>" + srcA(hi.k) + "</b> (ortalama " + dec(hi.pts[0].v, 1) + "), en sakinini <b>" + srcA(lo.k) + "</b> (" + dec(lo.pts[0].v, 1) + ") kullanıyor; bütün siyasi haberlerin ortalaması " + dec(M.all, 1) + ".",
    viz: fig("cmean", "kurum başına ortalama yoğunluk · 0–100", { right: scaleHTML(0, 100) }),
    read: "Her nokta bir kurum; sağa gittikçe daha yüklü dil. Kurumun adına " + orTap() + ": sayılar; tıklayınca kurum sayfası.",
    means: "Bu sıralama bir kalite sıralaması <b>değildir</b>. Üstteki kurum daha çok yanlış haber yapmıyor; olayı daha çok yeniden çerçeveleyen bir dil kuruyor. " +
      "Düşük değer “yansız” demek değil; “başlık olayı yeniden çerçevelemeden bildiriyor” demektir.",
    how: orHow(["0–100 ölçeği, yalnızca siyasi haberler; en az 20 siyasi haberi olan " + r.length + " kurum.",
      "Noktanın iki yanındaki çizgi %95 güven aralığıdır (ortalama ± 1,96 standart hata); aralıkları örtüşen kurumlar arasındaki fark şansla açıklanabilir."], "dil"),
    table: vzTable(["Kurum", "Siyasi haber", "Ortalama", "%95 aralık"], r.map(function (x) { var p = x.pts[0]; return [x.label, orN(x.n), dec(p.v, 1), dec(p.lo, 1) + " – " + dec(p.hi, 1)]; })) });
}
function kuFindKeys() {
  var K = kuKeys(), r = K.rows, t = r[0];
  if (!t) return findingBlock({ id: "kurum-yapilar", claim: "Bu dönemde saptanan yapı yok.", viz: fig("ckeys", "tüm haberlerde tetiklenme sayısı") });
  var nm = function (x) { return x.sub ? x.sub + " (" + x.label + ")" : x.label; };
  return findingBlock({ id: "kurum-yapilar",
    claim: "Kural tarayıcısının en sık bulduğu yapı <b>" + esc(nm(t)) + "</b>: bu dönemde <b>" + orN(t.n) + "</b> başlıkta." + (r[1] ? " İkinci sırada " + esc(nm(r[1])) + ", " + orN(r[1].n) + " başlıkta." : ""),
    viz: fig("ckeys", "tüm haberlerde tetiklenme sayısı"),
    read: "Her satır bir yapı; renkli noktalar her bloğun 100 siyasi başlığında kaç kez görüldüğü. Uzun çizgi, bloklar arasında fark.",
    means: "Bir yapının sık görülmesi, onun en <b>etkili</b> yapı olduğu anlamına gelmez — yalnızca kuralla saptanması en kolay olanların sık göründüğü anlamına gelir. " +
      "Adlar özgün İngilizceleriyle; Türkçe karşılık ve örnek Nasıl çalışır bölümündedir.",
    how: orHow(["Birim: bu dönemdeki bütün başlıklar (toplam sayı); blok değerleri yalnızca siyasi başlıklar üzerinden, 100 başlık başına.",
      "Ölçek logaritmiktir: her çizgi bir öncekinin 10 katı."], "dil"),
    table: vzTable(["Yapı", "Türkçesi", "Başlık"].concat(K.bks.map(function (b) { return SIDE[b] + " (100 siyasi başlıkta)"; })),
      r.map(function (x) { return [x.label, x.sub || "—", orN(x.n)].concat(K.bks.map(function (b) { return dec(K.rate(b, x.k), 2); })); })) });
}

function pgSources(q) {
  var tab = tabOf(secFor("/kurumlar"), q);
  var h = '<div class="wrap page">';
  var kurumSwitch = function (v) {
    return '<div class="v7-vsw" role="group" aria-label="Görünüm"><a class="chip" href="#/kurumlar?t=liste"' + (v !== "harita" ? ' aria-current="page"' : "") + '>Liste</a>' +
      '<a class="chip" href="#/kurumlar?t=liste&v=harita"' + (v === "harita" ? ' aria-current="page"' : "") + '>Harita</a></div>';
  };
  var phToH2 = function (html) {
    return html.replace(/<div class="phead"><div class="eyebrow">[^<]*<\/div><h1>([^<]*)<\/h1>(<p class="lede">[\s\S]*?<\/p>)?<\/div>/,
      function (m, t, l) { return '<h2 class="v7-subh">' + t + "</h2>" + (l || ""); });
  };
  if (tab === "liste" && q.v === "harita") return h + pgMap(q, kurumSwitch("harita")) + "</div>";
  if (tab === "siyaset") return siMuni(q) ? orBelediye() : pgParti();

  if (tab === "liste") {
    h += '<div class="phead"><div class="eyebrow">Genel bakış</div>' +
      "<h1>Hangi kurum ne kadar yüklü dil kullanıyor</h1>" +
      '<p class="lede">Tekil habere değil dağılıma bakan görünüm. Bir kuruma tıklayarak ' +
      "o kurumun dönem dökümüne geçebilirsiniz.</p></div>" + kurumSwitch("liste");
    h += '<section class="sec v7-pick" style="margin-top:0"><h2>Bir kurum seç</h2>' +
      '<input type="search" class="kp-q" id="kq" data-for="kp-liste" placeholder="Kurum ara…" aria-label="Kurum ara">' +
      outletPicker("kp-liste", function (s) { return "#/kurum?s=" + s; }) + "</section>";
    h += lensRanking();
    h += '<section class="sec"><h2>Kurum başına ortalama yoğunluk</h2>' + kuFindMean() + "</section>";
    h += '<section class="sec"><h2>Hangi yapılar ne sıklıkta tetikleniyor</h2>' + kuFindKeys() + "</section>";
    h += '<section class="sec"><h2>Hangi kurum nerede sesini yükseltiyor</h2>' +
      '<p class="sub">Bölüm başına ortalama yoğunluk. Tek bir kurum ortalaması bunu ' +
      "tamamen gizler: bir yayın ekonomide ölçülü, dünya haberlerinde sert olabilir. " +
      "Boş hücre o bölümde haber olmadığını gösterir.</p>" +
      fig("cheat", "kurum × bölüm · ortalama yoğunluk", {
        right: scaleHTML(0, 30),
        legend: legendHTML([{c:"var(--sunk)",ring:"var(--line)",t:"o bölümde haber yok"}]),
        take: "Satır boyunca renk değişiyorsa, kurum konuya göre dil değiştiriyor demektir." }) +
      "</section>";
    h += '<section class="sec"><h2>Olaylarda ayrışma aralığı</h2>' +
      '<p class="sub">Her satır bir olaydır; nokta, o olayı veren bir kurumun yoğunluğu, ' +
      "rengi kurumun yerleşimi. Uzun çizgi, aynı olayın çok farklı dillerle kurulduğu " +
      "anlamına gelir. Satıra tıklayın.</p>" +
      fig("cspread", "olay başına en düşük–en yüksek yoğunluk", {
        legend: legendHTML([{c:"var(--left)",t:"sola yerleşik"},{c:"var(--mid)",t:"merkez"},{c:"var(--right)",t:"sağa yerleşik"}].concat(noneKey(spreadEvents().reduce(function (l, e) { return l.concat(e.s); }, [])))),
        take: "Uzun çizgi, aynı olguyu bildiren başlıkların çok farklı dillerle kurulduğu " +
          "yerdir — bu sitenin bakmaya değer bulduğu şey tam olarak orada." }) +
      "</section>";
  }

  if (tab === "karsilastir") {
    cmpState(q);
    h += '<div class="phead"><div class="eyebrow">İkili karşılaştırma</div>' +
      "<h1>İki kurumu yan yana koyun</h1>" +
      '<p class="lede">İki kurum seçin: ikisinin de verdiği olaylarda başlıklar yan yana ' +
      "gelsin. Aynı olguyu bildiren iki cümle arasındaki farkı görmenin en doğrudan yolu budur.</p></div>";
    h += '<div class="cmp-pick">' + ["a", "b"].map(function (w) {
      return '<details class="cmp-p v7-dd" id="cmpp-' + w + '"' + (CMP[w] ? "" : " open") + '><summary><h2 class="kp-t">Kurum ' + w.toUpperCase() + ': <b id="cmpn-' + w + '">' + (CMP[w] ? esc(srcName(CMP[w])) : "seçilmedi") + '</b></h2><span class="cmp-ch"></span></summary><div class="cmp-in">' +
        '<input type="search" class="kp-q" data-for="kp-' + w + '" placeholder="Kurum ara…" aria-label="Kurum ' + w.toUpperCase() + ' ara">' + outletPicker("kp-" + w, null, w) + "</div></details>";
    }).join("") + "</div>";
    h += '<p id="cmpsay" class="visually-hidden" role="status"></p><div id="cmpbox"></div>';
  }

  if (tab === "liste") {
    var noData = D.S.filter(function (p) { return LIVE.indexOf(p.s) < 0; });
    h += '<h2 class="v7-subh" id="kurumlistesi">Kim yayınlıyor, nasıl yerleşiyor</h2>' +
      '<p class="lede">Bu dönemdeki akışlarda görünen ' + LIVE.length + ' kurum, siyasi ' +
      'yerleşim sırasına göre. Yerleşim ve sahiplik bilgileri sağlanan kayıt defterinden ' +
      'gelir ve bağımsız olarak doğrulanmamıştır; haftalık sayılar bu sitenin kendi ' +
      "toplamasıdır.</p>";
    h += '<div class="ctl"><input type="search" id="ssearch" placeholder="Kurum ara…" style="min-width:200px">' +
      '<label class="eyebrow" for="ssort">Sırala</label><select id="ssort">' +
      '<option value="lean">Siyasi yerleşim</option><option value="n">Haber sayısı</option>' +
      '<option value="mean">Ortalama yoğunluk</option><option value="days">Gün kapsamı</option></select></div>';
    h += '<div class="scroller panel"><table id="stab"><thead><tr><th>Kurum</th>' +
      '<th>Yerleşim</th><th class="r">0–100</th><th class="r">Haber</th><th class="r">Gün</th>' +
      '<th class="r">Ort. yoğunluk</th><th>Sahiplik</th></tr></thead><tbody></tbody></table></div>';
    h += '<p style="margin-top:12px;font-size:var(--fs-s);color:var(--muted)">Satıra tıklayarak ' +
      "kurumun dönem dökümünü açın.</p>";
    if (noData.length) {
      h += '<div class="note warn" style="margin-top:26px"><b>Kayıt defterinde olup bu dönem ' +
        "veri vermeyen " + noData.length + " kurum:</b> " +
        noData.map(function (p) { return srcA(p.s); }).join(", ") +
        ". Bunlar analiz dışıdır — yayın yapmadıkları anlamına gelmez, yalnızca sendikasyon " +
        "akışlarının bu pencerede kayıt döndürmediği anlamına gelir.</div>";
    }
    h += phToH2(pgRanking5(q));
  }

  if (tab === "kayit") {
    h += '<div class="phead"><div class="eyebrow">Kayıt defteri</div>' +
      "<h1>Kayıtlı " + REG.length + " kurumun tamamı</h1>" +
      '<p class="lede">Kayıt defteri projeye sağlanan veridir. Ziyaretçi rakamları tarih ' +
      "taşımaz ve güncel kabul edilmemelidir; etiketler de bu sitede doğrulanmamıştır. " +
      "Son sütun, kurumun bu dönemdeki toplamaya veri verip vermediğini gösterir.</p></div>";
    h += '<div class="scroller panel"><table><thead><tr><th>Kurum</th><th>Sağlanan etiket</th>' +
      '<th class="r">Ziyaretçi (sağlanan)</th><th class="r">Bu dönem</th><th>Durum</th>' +
      "</tr></thead><tbody>" +
      REG.map(function (r) {
        var live = STAT[r.s];
        return "<tr><td>" + srcA(r.s) + '</td><td style="color:var(--muted)">' + esc(r.lab || "—") + "</td>" +
          '<td class="r mono" style="font-size:var(--fs-s)">' + esc((r.v || "—").replace(/^(\d+)\.(\d+M)$/, "$1,$2")) + "</td>" +
          '<td class="r num">' + (live ? orN(live.n) : '<span style="color:var(--muted)">—</span>') + "</td>" +
          "<td>" + (live ? '<span class="tag g">veri verdi</span>' :
            '<span class="tag">akışta kayıt yok</span>') + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }

  if (tab === "kayit") {
    var withT = D.S.filter(function (p) { return p.risj && p.risj.trustUsed != null; })
      .sort(function (a, b) { return b.risj.trustUsed - a.risj.trustUsed; });
    h += '<h2 class="v7-subh" id="guven">Kim güveniyor, kim güvenmiyor</h2>' +
      '<p class="lede">Reuters Institute Digital News Report anket verisi. İki ayrı sayı ' +
      "var ve karıştırılmamaları önemli.</p>";
    h += '<div class="grid g2">' +
      '<div class="card"><h3>Kullananlar arasında güven</h3>' +
      '<p style="margin-top:7px;font-size:var(--fs-m);color:var(--ink2);line-height:1.6">' +
      "Bir kurumu <b>takip edenlerin</b> ona verdiği güven puanı (0–10). Neredeyse her " +
      "kurumda yüksektir — insanlar güvenmedikleri yayını zaten okumaz. Bu yüzden tek " +
      "başına kalite göstergesi değildir.</p></div>" +
      '<div class="card"><h3>Genel güven ile farkı</h3>' +
      '<p style="margin-top:7px;font-size:var(--fs-m);color:var(--ink2);line-height:1.6">' +
      "Aynı kuruma <b>herkesin</b> verdiği puanla arasındaki fark. Fark büyüdükçe kurum " +
      "kutuplaştırıcıdır: kendi okuru güvenir, dışarısı güvenmez. Kutuplaşmayı gösteren " +
      "sayı budur, güvenin kendisi değil.</p></div></div>";
    h += '<section class="sec"><h2>Güven ve kutuplaştırma, tek grafikte</h2>' +
      '<p class="sub">Her satır bir kurum. Soldaki nokta <b>herkesin</b> o kuruma verdiği ' +
      "güven, sağdaki nokta <b>kendi okurunun</b> verdiği güven. Aradaki çizginin uzunluğu " +
      "kutuplaştırma farkıdır: uzun çizgi, kurumun kendi kitlesi ile toplumun geri kalanı " +
      "arasında keskin bir ayrım oluşturduğu anlamına gelir.</p>" +
      fig("ctrust", "reuters institute · kutuplaştırma farkına göre sıralı", {
        /* The right-hand dot is coloured by the outlet's register placement,
           not by what it measures, so the legend has to say so — a blue swatch
           labelled "own readers' trust" would claim the colour encodes the
           measure when it encodes the outlet. */
        legend: legendHTML([{c:"var(--muted)",t:"herkesin verdiği güven"},
          {c:"var(--left)",t:"kendi okurunun verdiği güven — sola yerleşik kurum"},
          {c:"var(--right)",t:"…sağa yerleşik kurum"},
          {line:1,c:"var(--hot)",t:"aradaki fark = kutuplaştırma"}]),
        take: "Yüksek güven tek başına kalite göstergesi değildir — insanlar zaten " +
          "güvenmedikleri yayını okumaz. Anlamlı olan <b>fark</b>: kendi okurunun çok, " +
          "toplumun geri kalanının az güvendiği bir yayın kutuplaştırıyor demektir." }) +
      "</section>";
    var split = withT.filter(function (p) { return p.risj.left != null && p.risj.right != null; });
    if (split.length) {
      h += '<section class="sec"><h2>Sol ve sağ seçmen ayrı ayrı</h2>' +
        '<p class="sub">Ankette sol ve sağ kendini tanımlayan katılımcıların aynı kuruma ' +
        "verdiği güven. Bu " + split.length + " kurum için ayrı veri var. Bu, bu sitedeki " +
        "yerleşimlerin dışarıdan tek kontrolüdür.</p>" +
        '<div class="scroller panel"><table><thead><tr><th>Kurum</th>' +
        '<th class="r">Sol seçmen</th><th class="r">Sağ seçmen</th><th class="r">Fark</th>' +
        '<th class="r">Bu sitedeki yerleşim</th></tr></thead><tbody>' +
        split.map(function (p) {
          var d = p.risj.right - p.risj.left;
          return "<tr><td><b>" + srcA(p.s) + "</b></td>" +
            '<td class="r num" style="color:var(--left)">' + orN(p.risj.left) + "</td>" +
            '<td class="r num" style="color:var(--right)">' + orN(p.risj.right) + "</td>" +
            '<td class="r num">' + (d > 0 ? "+" : "") + dec(d) + "</td>" +
            '<td class="r num">' + p.lean + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        '<div class="note" style="margin-top:12px">Farkın işareti yerleşimle aynı yönde ' +
        "olduğunda, bağımsız bir anket bu sitenin yerleşimini destekliyor demektir. " +
        "Örneklem küçüktür (" + split.length + " kurum); bu bir doğrulama değil, bir işarettir.</div>";
      h += "</section>";
    }
    h += '<div class="note warn" style="margin-top:24px"><b>Verinin yaşı.</b> ' +
      "Bu anket verisi Digital News Report'un Türkiye ekinden gelir ve toplandığı tarihi " +
      "taşır. Medya sahiplikleri ve kitleler o tarihten sonra değişmiş olabilir; " +
      "buradaki sayılar güncel bir ölçüm değil, tarihli bir gözlemdir.</div>";
  }
  return h + "</div>";
}

function renderSources() {
  var tb = $("#stab tbody"); if (!tb) return;
  var q = trFold($("#ssearch").value.trim());
  var k = $("#ssort").value;
  var rows = LIVE.map(function (key) {
    var p = SRC[key], s = STAT[key];
    return { k: key, n: srcName(key), lean: p ? p.lean : null, n1: v3haberCount(key, s.n), mean: s.mean,
      days: Object.keys(s.days).length, own: p && p.own ? p.own.grp : "" };
  }).filter(function (r) { return !q || trFold(r.n).indexOf(q) >= 0; });
  rows.sort(function (a, b) {
    if (k === "lean") return (a.lean == null ? 999 : a.lean) - (b.lean == null ? 999 : b.lean);
    if (k === "n") return b.n1 - a.n1;
    if (k === "mean") return (b.mean || 0) - (a.mean || 0);
    return b.days - a.days;
  });
  tb.innerHTML = rows.map(function (r) {
    return '<tr style="cursor:pointer" onclick="location.hash=\'/kurum?s=' + r.k + '\'">' +
      "<td><b>" + srcA(r.k) + "</b></td>" +
      '<td style="min-width:120px"><div class="spec">' + (r.lean == null ? "" :
        '<i style="left:calc(' + r.lean + "% - 1px);background:" + lean(r.lean) + '"></i>') + "</div></td>" +
      '<td class="r num">' + (r.lean == null ? "—" : r.lean) + "</td>" +
      '<td class="r num">' + orN(r.n1) + v3noticeBeside(r.k) + "</td><td class=\"r num\">" + r.days + "</td>" +
      '<td class="r num" style="color:' + ((r.mean || 0) >= 14 ? "var(--hot)" : "var(--ink2)") + '">' +
        dec(r.mean) + "</td>" +
      '<td style="color:var(--muted);font-size:var(--fs-s)">' + esc(r.own || "—") + "</td></tr>";
  }).join("");
}

/* Head-to-head: only stories BOTH outlets covered, so the comparison is on the
   same facts rather than on two different news mixes. */


function kpi(v, l) {
  return '<div class="card"><div class="num" style="font-size:var(--fs-h2)">' + (v == null ? "—" : v) + "</div>" +
    '<div class="eyebrow" style="margin-top:3px">' + l + "</div></div>";
}

/* ============================================== placement × loudness =====
   The chart behind finding 05. A correlation coefficient is not a reader-facing
   number, so the figure is built to make the absence of a relationship VISIBLE:
   the dashed line is the best straight line through the cloud, and it is nearly
   flat — as the eye moves from left to right along the political scale, the
   dots do not climb. Two outlets are called out by name because a concrete
   counter-example is what actually convinces: one far-right placement among the
   calmest writers, one centre placement among the loudest. */





/* ================================================================ /yonetim */
/* Review store with an audit trail. Each record keeps the ORIGINAL machine
   output alongside every reviewer action, so an approved finding and a
   machine-generated one are never confusable and a decision can be traced back.
   Client-side only: this lives in the reviewer's own browser, which is stated
   in the panel rather than implied to be a server. */
var QKEY = "cm-review-v2";
function qLoad() { try { return JSON.parse(localStorage.getItem(QKEY) || "{}"); } catch (e) { return {}; } }
function qSave(o) { try { localStorage.setItem(QKEY, JSON.stringify(o)); } catch (e) {} }
function qRecord(id, action, note) {
  var db = qLoad();
  var a = ART[id];
  var rec = db[id] || {
    original: a ? { keys: a.k.slice(), score: a.v, evidence: a.e.map(function (x) { return x.slice(); }) } : null,
    trail: [],
  };
  rec.status = action;
  rec.trail.push({ at: new Date().toISOString(), action: action, note: note || "" });
  db[id] = rec; qSave(db);
  return rec;
}


function pgAdminV1(q) {
  var tab = tabOf(ADMIN, q);
  var m = D.meta.counts;
  var bad = D.FD.filter(function (f) { return !f.ok; });
  var stale = D.FD.filter(function (f) { return f.ok && f.w === 0; });
  var h = '<div class="wrap page">';

  if (tab === "panel") {
    h += '<div class="phead"><div class="eyebrow">Panel</div>' +
      "<h1>İşletim paneli</h1>" +
      '<p class="lede">Toplama sağlığı ve inceleme durumu.</p></div>';
    h += '<div class="grid g3">' + kpi(D.FD.length, "kayıtlı akış") +
      kpi(D.FD.filter(function (f) { return f.ok && f.w > 0; }).length, "canlı akış") +
      kpi(stale.length, "terk edilmiş") + kpi(bad.length, "yanıt vermeyen") +
      kpi(orN(D.nE), "aday küme") + kpi(orN(m.clustersRejected || 0), "elenen küme") +
      kpi(m.articles.toLocaleString("tr"), "haber derlemesi") +
      kpi(Object.keys(qLoad()).length, "incelenmiş kayıt") + "</div>";
    h += '<section class="sec"><h2>Bu dönem ne değişti</h2>' +
      '<div class="note"><b>Haber derlemesi.</b> ' + m.harvested.toLocaleString("tr") +
      " kayıt toplandı, " + orN(m.duplicates) + " yinelenen ve " + m.outOfWindow.toLocaleString("tr") +
      " pencere dışı kayıt elendi, " + m.articles.toLocaleString("tr") + " haber kaldı. " +
      "Tarihsiz kayıt yok: tarih taşımayan kayıt tahmin edilmez, düşürülür.</div>" +
      '<div class="note" style="margin-top:10px"><b>Kümeleme.</b> ' + orN(D.nE) +
      " aday küme kuruldu, " + orN(m.clustersRejected || 0) + " aday sıkılık testinde elendi. " +
      "Test, kümedeki başlıkların başlıkların birbiriyle ne kadar kelime paylaştığına bakar: yalnızca kalıp " +
      "bir deyimi paylaşan başlıklar ayıklanır.</div>";
    h += "</section>";
  }

  if (tab === "inceleme") {
    h += '<div class="phead"><div class="eyebrow">İnceleme kuyruğu</div>' +
      "<h1>Kural tetiklemesi kanıt değildir</h1>" +
      '<p class="lede">Kural bir yapıyı işaretlediğinde, bu bir insanın bakması gereken yer ' +
      "demektir — verilmiş bir karar değil. Buradan onaylayın, işaretleyin ya da reddedin. " +
      "Kararlar bu tarayıcıda saklanır ve veri setine yazılmaz.</p></div>";
    h += '<div class="ctl">' +
      '<input type="search" id="qsearch" placeholder="Başlık veya kurum ara…" style="min-width:220px">' +
      '<select id="qstat"><option value="all">Tüm kayıtlar</option>' +
      '<option value="pending">Bekleyen</option><option value="approved">Onaylanan</option>' +
      '<option value="flagged">İşaretlenen</option><option value="rejected">Reddedilen</option></select>' +
      '<select id="qpri"><option value="all">Tüm öncelikler</option>' +
      '<option value="high">Yüksek (45+)</option><option value="med">Orta (25–44)</option>' +
      '<option value="low">Düşük (&lt;25)</option></select>' +
      '<span id="qcount" style="font-size:var(--fs-s);color:var(--muted)"></span></div>';
    h += '<div class="panel" style="padding:2px 18px 14px" id="qlist"></div>';
  }

  if (tab === "saglik") {
    h += '<div class="phead"><div class="eyebrow">Akış sağlığı</div>' +
      "<h1>Müdahale gereken akışlar</h1>" +
      '<p class="lede">Yanıt vermeyen ve terk edilmiş akışlar. Terk edilmiş bir akış sessizce ' +
      "başarısız olur: istek başarılı döner, içerik eskidir. Kapsamayı en çok bozan sorun budur.</p></div>";
    h += '<div class="scroller panel"><table><thead><tr><th>Kurum</th><th>Akış</th>' +
      "<th>Son kayıt</th><th>Sorun</th></tr></thead><tbody>" +
      bad.concat(stale).map(function (f) {
        return "<tr><td>" + srcA(f.s) + "</td>" +
          '<td class="mono" style="font-size:var(--fs-s);color:var(--muted);max-width:360px;overflow-wrap:anywhere">' +
          esc(f.u || "—") + "</td>" +
          '<td class="mono" style="font-size:var(--fs-s)">' + esc(f.l || "—") + "</td>" +
          "<td>" + (f.ok ? '<span class="tag b">pencerede kayıt yok</span>' :
            '<span class="tag">' + esc(f.e || "yanıt yok") + "</span>") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  return h + "</div>";
}

function renderQueue() {
  var box = $("#qlist"); if (!box) return;
  var st = qLoad();
  var qs = (($("#qsearch") && $("#qsearch").value) || "").toLocaleLowerCase("tr");
  var fs = $("#qstat") ? $("#qstat").value : "all";
  var fp = $("#qpri") ? $("#qpri").value : "all";
  var list = D.A.filter(function (a) { return a.k.length; })
    .sort(function (a, b) { return b.v - a.v; })
    .filter(function (a) {
      var pri = a.v >= 45 ? "high" : a.v >= 25 ? "med" : "low";
      if (fp !== "all" && fp !== pri) return false;
      var s2 = (st[a.i] && st[a.i].status) || "pending";
      if (fs !== "all" && fs !== s2) return false;
      if (qs) {
        var nm = (srcName(a.s)).toLocaleLowerCase("tr");
        if (a.t.toLocaleLowerCase("tr").indexOf(qs) < 0 && nm.indexOf(qs) < 0) return false;
      }
      return true;
    });
  var cnt = $("#qcount");
  if (cnt) {
    var decided = Object.keys(st).filter(function (k) {
      return st[k].status && st[k].status !== "pending"; }).length;
    var acts = Object.keys(st).reduce(function (t, k) {
      return t + ((st[k].trail || []).length); }, 0);
    cnt.textContent = orN(list.length) + " kayıt · " + orN(decided) + " karara bağlandı · " +
      orN(acts) + " denetim kaydı";
  }
  box.innerHTML = list.slice(0, 120).map(function (a) {
    var rec = st[a.i], cur = rec ? rec.status : "pending";
    var pri = a.v >= 45 ? "var(--hot)" : a.v >= 25 ? "var(--seq3)" : "var(--line2)";
    return '<div class="rq" data-id="' + a.i + '">' +
      '<div style="display:flex;gap:11px"><span class="pri" style="background:' + pri + '"></span>' +
      "<div>" + artRow(a).replace('<div class="artrow">', '<div class="artrow" style="border-top:0;padding-top:0">') +
      '<div style="font-size:var(--fs-s);color:var(--muted);margin-top:6px">' +
      a.e.map(function (x) {
        return esc(BIA[x[0]] ? BIA[x[0]].en : x[0]) + " → “" + esc(x[1]) + "”"; }).join(" · ") +
      "</div>" +
      '<div style="margin-top:7px;font-size:var(--fs-s);color:var(--muted)">' +
      '<span class="tag' + (cur === "pending" ? "" : " g") + '">' +
      (cur === "pending" ? "makine çıktısı — incelenmedi" : "incelendi: " + esc(cur)) + "</span>" +
      (rec && rec.trail && rec.trail.length ?
        ' <span class="mono">' + rec.trail.length + " işlem · son: " +
        esc(rec.trail[rec.trail.length - 1].at.slice(0, 16).replace("T", " ")) + "</span>" : "") +
      "</div></div></div>" +
      '<div class="rq-acts">' +
      ["approved:Onayla", "flagged:İşaretle", "rejected:Reddet"].map(function (o) {
        var k = o.split(":")[0];
        return '<button class="rq-b" data-act="' + k + '" data-on="' + (cur === k ? "1" : "0") + '">' +
          o.split(":")[1] + "</button>"; }).join("") + "</div></div>";
  }).join("") || '<div class="note" style="margin:14px 0">Bu filtrelerle eşleşen kayıt yok.</div>';

  [].forEach.call(box.querySelectorAll(".rq-b"), function (b) {
    b.onclick = function () {
      var id = b.closest(".rq").getAttribute("data-id");
      var act = b.getAttribute("data-act");
      var db = qLoad();
      if (db[id] && db[id].status === act) {
        /* Undo is itself an event in the trail, not an erasure of one. */
        qRecord(id, "pending", "önceki karar geri alındı");
      } else {
        qRecord(id, act, "");
      }
      renderQueue();
    };
  });
}


/* ==================================================== parallel coords ==
   Six axes at once. A scatter shows two, so an outlet that sits mid-scale on
   one pair and at an extreme on another reads as moderate; the parallel plot
   is what makes that visible. */
var PCAX = [["eco", "Ekonomik"], ["soc", "Toplumsal"], ["sec", "Laik–dindar"],
            ["st", "Devlet rolü"], ["nat", "Milliyetçi–çoğulcu"], ["cul", "Gelenek–kozmopolit"]];
function parallelCoords(o) {
  o = o || {};
  var w = 880, h = 420, padL = 58, padR = o.parties ? 118 : 58, padT = 46, padB = 50;
  var s = svg(w, h), iw = w - padL - padR, ih = h - padT - padB;
  var ax = function (i) { return padL + iw * i / (PCAX.length - 1); };
  var Y = function (v) { return padT + ih - ih * v / 100; };
  PCAX.forEach(function (a, i) {
    s.appendChild(mk("line", { x1: ax(i), x2: ax(i), y1: padT, y2: padT + ih,
      stroke: "var(--line2)", "stroke-width": 1 }));
    var t = mk("text", { x: ax(i), y: padT - 18, "text-anchor": "middle", fill: "var(--ink2)",
      "font-size": 10.5, "font-family": "var(--ff-m)", "letter-spacing": ".05em" });
    t.textContent = a[1].toLocaleUpperCase("tr"); s.appendChild(t);
  });
  [0, 50, 100].forEach(function (v) {
    var g = mk("text", { x: padL - 10, y: Y(v) + 3.5, "text-anchor": "end", fill: "var(--muted)",
      "font-size": 10.5, "font-family": "var(--ff-m)" });
    g.textContent = v; s.appendChild(g);
  });
  var lines = [];
  /* Outlets (thin, solid) and, with o.parties, parties (thick, dashed, named at the right end). */
  var ents = D.S.filter(function (m) { return !o.liveOnly || STAT[m.s]; }).map(function (m) { return { e: m, party: false }; });
  if (o.parties) D.P.forEach(function (p) { ents.push({ e: p, party: true }); });
  var ends = [];
  ents.forEach(function (x) {
    var m = x.e;
    var ok = PCAX.every(function (a) { return m[a[0]] != null; });
    if (!ok) return;
    var base = x.party ? 1 : .55;
    var pts = PCAX.map(function (a, i) { return ax(i) + "," + Y(m[a[0]]); }).join(" ");
    var pl = mk("polyline", { points: pts, class: "pc-line", stroke: lean(m.lean),
      "stroke-opacity": base });
    if (x.party) { pl.setAttribute("stroke-width", "3"); pl.setAttribute("stroke-dasharray", "7 4"); ends.push({ y: Y(m.cul), n: m.n, c: lean(m.lean) }); }
    bindTip(pl, "<span class='k'>" + esc(m.n) + (x.party ? " (parti)" : "") + "</span>" +
      PCAX.map(function (a) { return a[1] + " " + m[a[0]]; }).join(" · "));
    pl.addEventListener("pointerenter", function () {
      lines.forEach(function (o) { if (o !== pl) o.classList.add("dim"); });
      pl.setAttribute("stroke-opacity", "1");
    });
    pl.addEventListener("pointerleave", function () {
      lines.forEach(function (o) { o.classList.remove("dim"); });
      pl.setAttribute("stroke-opacity", base);
    });
    if (!x.party) pl.addEventListener("click", function () { go("/kurum?s=" + m.s); });
    pl.style.cursor = x.party ? "default" : "pointer";
    lines.push(pl); s.appendChild(pl);
  });
  /* Party names at the right end, pushed apart so they do not overlap. */
  ends.sort(function (a, b) { return a.y - b.y; });
  ends.forEach(function (e, i) { if (i && e.y < ends[i - 1].y + 10.5) e.y = ends[i - 1].y + 10.5; });
  ends.forEach(function (e) {
    var t = mk("text", { x: padL + iw + 8, y: e.y + 3.5, fill: e.c, "font-size": 10.5, "font-family": "var(--ff-m)", "font-weight": 600 });
    t.textContent = e.n; s.appendChild(t);
  });
  var lg = mk("text", { x: padL, y: h - 14, fill: "var(--muted)", "font-size": 10.5 });
  lg.textContent = o.parties ? "İnce düz çizgi: kurum · kalın kesikli çizgi: parti · renk: sol–sağ yerleşim · üzerine gelin"
    : "Her çizgi bir kurum · rengi kayıt defterindeki yerleşimi · üzerine gelin";
  s.appendChild(lg);
  return s;
}

/* Headline rules (RULEDEF, runRules, runScore): see shared/analysis/rules.cjs, inlined with BANDS. */

/* ========================================================== atlas =========
   Three ways into the same six-dimensional table, because no single view
   answers all three questions a reader has: where does an outlet sit, what is
   its whole profile, and who is it actually near. */
var ATL = { view: "scatter", x: "eco", y: "soc", color: "lean", size: "flat",
  q: "", parties: true, sources: true, sel: null, focus: null };
var AXES6 = [["eco", "Ekonomik", "sol", "sağ"], ["soc", "Toplumsal", "muhafazakâr", "liberal"],
  ["sec", "Laik–dindar", "laik", "dindar"], ["st", "Devlet rolü", "sınırlı", "güçlü"],
  ["nat", "Milliyetçi–çoğulcu", "milliyetçi", "çoğulcu"],
  ["cul", "Gelenek–kozmopolit", "gelenekçi", "kozmopolit"]];

function atlasEntities() {
  var out = [];
  if (ATL.sources) D.S.forEach(function (m) {
    out.push({ id: m.s, n: m.n, kind: m.t === "tv" ? "tv" : m.t === "online" ? "online" : "print",
      lean: m.lean, note: m.note, risj: m.risj, own: m.own, eco: m.eco, soc: m.soc,
      sec: m.sec, st: m.st, nat: m.nat, cul: m.cul, isSrc: 1 });
  });
  if (ATL.parties) D.P.forEach(function (p) {
    out.push({ id: "p_" + p.s, n: p.n, kind: "party", lean: p.lean, note: p.note,
      eco: p.eco, soc: p.soc, sec: p.sec, st: p.st, nat: p.nat, cul: p.cul });
  });
  return out.filter(function (e) {
    return AXES6.every(function (a) { return e[a[0]] != null; }) &&
      (!ATL.q || e.n.toLocaleLowerCase("tr").indexOf(ATL.q.toLocaleLowerCase("tr")) >= 0);
  });
}
function atlasColor(e) {
  if (ATL.color === "type") return e.kind === "party" ? "var(--mid)" :
    e.kind === "tv" ? "var(--seq4)" : e.kind === "online" ? "var(--seq2)" : "var(--seq3)";
  if (ATL.color === "trust") {
    if (!e.risj || e.risj.trustUsed == null) return "var(--line2)";
    return seq((e.risj.trustUsed - 4) / 4 * 100);
  }
  if (ATL.color === "capture") {
    if (!e.own || !e.own.bik) return "var(--line2)";
    return seq(Math.min(100, e.own.bik / 60000));
  }
  return lean(e.lean);
}
function atlasRadius(e) {
  if (ATL.size === "flat" || e.kind === "party") return 6;
  if (ATL.size === "trust") return e.risj && e.risj.trustUsed != null ?
    4 + (e.risj.trustUsed - 4) * 2.2 : 4;
  if (ATL.size === "polar") return e.risj && e.risj.gapUsed != null ?
    4 + e.risj.gapUsed * 3.4 : 4;
  var st2 = STAT[e.id];
  return st2 ? 4 + Math.sqrt(st2.n) * .7 : 4;
}

/** View 1 — any two of the six axes. */
function atlasScatter() {
  var ax = AXES6.filter(function (a) { return a[0] === ATL.x; })[0] || AXES6[0];
  var ay = AXES6.filter(function (a) { return a[0] === ATL.y; })[0] || AXES6[1];
  var w = 880, h = 620, pad = 72;
  var s = svg(w, h), iw = w - pad * 2, ih = h - pad * 2;
  var X = function (v) { return pad + iw * v / 100; };
  var Y = function (v) { return pad + ih - ih * v / 100; };

  s.appendChild(mk("rect", { x: pad, y: pad, width: iw, height: ih, fill: "var(--sunk)",
    stroke: "var(--line)", "stroke-width": 1, rx: 4 }));
  [25, 50, 75].forEach(function (v) {
    vrule(s, X(v), pad, pad + ih, v === 50);
    rule(s, pad, pad + iw, Y(v), v === 50);
  });
  tx(s, pad, pad + ih + 28, ax[2], { role: "eb" });
  tx(s, pad + iw, pad + ih + 28, ax[3], { role: "eb", anchor: "end" });
  tx(s, pad + iw / 2, pad + ih + 46, ax[1], { role: "eb", anchor: "middle", fill: "var(--ink2)" });
  tx(s, 24, pad + ih, ay[2], { role: "eb", anchor: "start", rotate: -90 });
  tx(s, 24, pad + 4, ay[3], { role: "eb", anchor: "end", rotate: -90 });
  tx(s, 42, pad + ih / 2, ay[1], { role: "eb", anchor: "middle", rotate: -90, fill: "var(--ink2)" });

  var taken = [];
  atlasEntities().forEach(function (e) {
    var x = X(e[ATL.x]), y = Y(e[ATL.y]), r = atlasRadius(e);
    var g = mk("g", { style: "cursor:pointer" });
    if (e.kind === "party") {
      g.appendChild(mk("rect", { x: x - r, y: y - r, width: r * 2, height: r * 2,
        transform: "rotate(45 " + x + " " + y + ")", fill: "var(--surface)" }));
      g.appendChild(mk("rect", { x: x - r, y: y - r, width: r * 2, height: r * 2,
        transform: "rotate(45 " + x + " " + y + ")", fill: atlasColor(e),
        "fill-opacity": .3, stroke: atlasColor(e), "stroke-width": 1.2 }));
    } else {
      g.appendChild(mk("circle", { cx: x, cy: y, r: r, fill: "var(--surface)" }));
      g.appendChild(mk("circle", { cx: x, cy: y, r: r, fill: atlasColor(e),
        "fill-opacity": .28, stroke: atlasColor(e), "stroke-width": 1 }));
    }
    /* Labels slide to the first free slot so names stay readable without hover. */
    var wEst = e.n.length * 5.2, cands = [y - r - 6, y + r + 13, y - r - 18, y + r + 25];
    var ly = cands[0];
    for (var ci = 0; ci < cands.length; ci++) {
      var cy = cands[ci];
      if (!taken.some(function (t) {
        return Math.abs(t[1] - cy) < 11 && Math.abs(t[0] - x) < (t[2] + wEst) / 2 + 6; })) {
        ly = cy; break;
      }
    }
    taken.push([x, ly, wEst]);
    tx(g, x, ly, e.n, { anchor: "middle", size: 10.5, halo: 3,
      weight: e.kind === "party" ? 600 : 400,
      fill: e.kind === "party" ? "var(--ink)" : "var(--ink2)" });
    bindTip(g, "<span class='k'>" + esc(e.n) + "</span>" +
      esc(ax[1]) + " " + e[ATL.x] + " · " + esc(ay[1]) + " " + e[ATL.y] +
      (e.note ? "<br><br>" + esc(e.note) : ""));
    g.addEventListener("click", function () { ATL.sel = e.id; renderAtlas(); });
    s.appendChild(g);
  });
  return s;
}

/** View 2 — all six axes at once.
    The previous version drew 26 lines at one opacity and left the reader to
    find a pattern in a thicket. Three changes make it readable: outlets are
    bundled into blocs with a median line per bloc drawn thick and the members
    faint behind it, so the SHAPE of each bloc is the primary mark; axes are
    ordered so that neighbouring axes are the most correlated pair available,
    which is the standard fix for parallel-coordinate crossing; and hovering an
    outlet lifts it out of its bundle. */
function atlasParallel() {
  var ents = atlasEntities().filter(function (e) { return e.isSrc; });
  if (!ents.length) return svg(10, 10);
  /* Order axes by correlation so lines cross as little as possible. */
  var order = AXES6.slice();
  var corr = function (a, b) {
    var n = ents.length, ma = 0, mb = 0;
    ents.forEach(function (e) { ma += e[a]; mb += e[b]; });
    ma /= n; mb /= n;
    var num = 0, da = 0, db = 0;
    ents.forEach(function (e) {
      num += (e[a] - ma) * (e[b] - mb);
      da += Math.pow(e[a] - ma, 2); db += Math.pow(e[b] - mb, 2);
    });
    return da && db ? num / Math.sqrt(da * db) : 0;
  };
  var used = [order.shift()], rest = order;
  while (rest.length) {
    var last = used[used.length - 1], best = 0, bi = 0;
    rest.forEach(function (a, i) {
      var c = Math.abs(corr(last[0], a[0]));
      if (c > best) { best = c; bi = i; }
    });
    used.push(rest.splice(bi, 1)[0]);
  }
  var AX = used;

  var w = 880, h = 480, padL = 76, padR = 76, padT = 62, padB = 72;
  var s = svg(w, h), iw = w - padL - padR, ih = h - padT - padB;
  var ax = function (i) { return padL + iw * i / (AX.length - 1); };
  var Y = function (v) { return padT + ih - ih * v / 100; };

  AX.forEach(function (a, i) {
    vrule(s, ax(i), padT, padT + ih, true);
    tx(s, ax(i), padT - 26, a[1], { role: "eb", size: 10.5, anchor: "middle", fill: "var(--ink2)" });
    tx(s, ax(i), padT - 12, a[3], { role: "eb", size: 10.5, anchor: "middle" });
    tx(s, ax(i), padT + ih + 16, a[2], { role: "eb", size: 10.5, anchor: "middle" });
  });
  [0, 50, 100].forEach(function (v) {
    tx(s, padL - 12, Y(v) + 4, v, { role: "val", anchor: "end", fill: "var(--muted)" });
  });

  var BL = [["left", "var(--left)", "sola yerleşik"], ["mid", "var(--mid)", "merkez"],
    ["right", "var(--right)", "sağa yerleşik"]];
  var groups = { left: [], mid: [], right: [] };
  ents.forEach(function (e) { groups[bloc(e.id)] && groups[bloc(e.id)].push(e); });

  /* Members first, faint. */
  var lines = [];
  ents.forEach(function (e) {
    var pts = AX.map(function (a, i) { return ax(i) + "," + Y(e[a[0]]); }).join(" ");
    var pl = mk("polyline", { points: pts, fill: "none", stroke: lean(e.lean),
      "stroke-width": 1.2, "stroke-opacity": .22, style: "cursor:pointer" });
    bindTip(pl, "<span class='k'>" + esc(e.n) + "</span>" +
      AX.map(function (a) { return a[1] + " " + e[a[0]]; }).join(" · "));
    pl.addEventListener("pointerenter", function () {
      lines.forEach(function (o) { o.setAttribute("stroke-opacity", ".06"); });
      pl.setAttribute("stroke-opacity", "1"); pl.setAttribute("stroke-width", "2.5");
    });
    pl.addEventListener("pointerleave", function () {
      lines.forEach(function (o) { o.setAttribute("stroke-opacity", ".22"); });
      pl.setAttribute("stroke-width", "1.2");
    });
    pl.addEventListener("click", function () { ATL.sel = e.id; renderAtlas(); });
    lines.push(pl); s.appendChild(pl);
  });

  /* An outlet sitting at ~50 on all six axes has not been placed, it has been
     defaulted. Three of the four centre-bloc outlets here are aggregators coded
     50 across the board, which would draw a perfectly flat "centre profile"
     that measures a filing convention rather than a centrist editorial line.
     The line is still drawn — hiding it would be its own distortion — but
     dashed, and the caption says what it is. */
  var unplaced = function (e) {
    return AXES6.every(function (a) { return e[a[0]] >= 48 && e[a[0]] <= 52; }); };
  var defaulted = {};
  BL.forEach(function (b) {
    var g = groups[b[0]] || [];
    defaulted[b[0]] = g.length && g.filter(unplaced).length / g.length >= .5;
  });

  /* Bloc medians on top — the shape a reader is meant to come away with. */
  BL.forEach(function (b) {
    var g = groups[b[0]]; if (g.length < 2) return;
    var pts = AX.map(function (a, i) {
      var vals = g.map(function (e) { return e[a[0]]; }).sort(function (x, y) { return x - y; });
      var med = vals[Math.floor(vals.length / 2)];
      return ax(i) + "," + Y(med);
    }).join(" ");
    s.appendChild(mk("polyline", { points: pts, fill: "none", stroke: "var(--surface)",
      "stroke-width": 6, "stroke-linejoin": "round" }));
    var at = { points: pts, fill: "none", stroke: b[1], "stroke-width": 3,
      "stroke-linejoin": "round" };
    if (defaulted[b[0]]) { at["stroke-dasharray"] = "7,5"; at["stroke-opacity"] = ".75"; }
    s.appendChild(mk("polyline", at));
  });
  s.__defaulted = BL.filter(function (b) { return defaulted[b[0]]; })
    .map(function (b) { return b[2]; });
  return s;
}

/** View 3 — who is actually near whom, in all six dimensions at once. */
function atlasNeighbours() {
  var ents = atlasEntities();
  var pairs = [];
  for (var i = 0; i < ents.length; i++) {
    for (var j = i + 1; j < ents.length; j++) {
      var d = 0;
      AXES6.forEach(function (a) { d += Math.pow(ents[i][a[0]] - ents[j][a[0]], 2); });
      pairs.push({ a: ents[i], b: ents[j], d: Math.sqrt(d) });
    }
  }
  pairs.sort(function (x, y) { return x.d - y.d; });
  var near = pairs.slice(0, 14);
  /* The interesting ones: close in six dimensions, far apart on the one axis
     the register publishes. */
  var surprising = pairs.slice(0, 90).filter(function (p) {
    return Math.abs(p.a.lean - p.b.lean) >= 25; }).slice(0, 6);

  var row = function (p) {
    return '<div style="display:grid;grid-template-columns:1fr auto 1fr 92px;gap:12px;' +
      'align-items:center;padding:10px 0;border-bottom:1px solid var(--line);font-size:var(--fs-s)">' +
      '<span style="text-align:right"><b>' + esc(p.a.n) + "</b>" +
      '<span class="mono" style="color:' + lean(p.a.lean) + ';margin-left:7px">' + p.a.lean + "</span></span>" +
      '<span style="color:var(--muted)">↔</span>' +
      "<span><b>" + esc(p.b.n) + "</b>" +
      '<span class="mono" style="color:' + lean(p.b.lean) + ';margin-left:7px">' + p.b.lean + "</span></span>" +
      '<span class="mono" style="text-align:right;color:var(--ink2)">' + dec(p.d) + "</span></div>";
  };
  return '<div class="grid g2" style="gap:26px"><div>' +
    '<div class="eyebrow">Altı boyutta en yakın çiftler</div>' +
    '<p style="font-size:var(--fs-s);color:var(--muted);margin:8px 0 12px">Sayı, altı eksende ' +
    "aradaki toplam mesafedir — küçük değer benzer profil demektir.</p>" +
    near.map(row).join("") + "</div><div>" +
    '<div class="eyebrow">Profili yakın, yerleşimi uzak</div>' +
    '<p style="font-size:var(--fs-s);color:var(--muted);margin:8px 0 12px">Altı boyutta ' +
    "komşu ama sol–sağ ekseninde en az 25 puan ayrı duran çiftler. Tek eksenli bir " +
    "haritanın gizlediği tam olarak bunlardır.</p>" +
    (surprising.length ? surprising.map(row).join("") :
      '<p style="color:var(--muted);font-size:var(--fs-s)">Bu filtrede çift yok.</p>') +
    "</div></div>";
}

/* ================================================================ /harita */
function pgMap(q, after) {
  var h = '<div class="phead"><div class="eyebrow">Harita ve görseller</div>' +
    "<h1>Çok boyutlu kurum atlası</h1>" +
    '<p class="lede">Tek bir sol–sağ çizgisi Türkiye siyasetini taşımaz: laiklik ile devlet ' +
    "rolü, ya da milliyetçilik ile kültürel açıklık, birbirinden bağımsız hareket eder. " +
    "Aynı kurumlar burada <b>altı ayrı boyutta</b> duruyor — istediğiniz iki ekseni seçin, " +
    "hepsini aynı anda görün, ya da altı boyutlu uzayda gerçekten kimin kime komşu " +
    "olduğunu ölçün.</p></div>" + (after || "");
  h += '<div id="atlBar"></div><div id="atlBody"></div><div id="atlSel"></div>';
  h += '<div class="note" style="margin-top:22px"><b>Parti yerleşimleri</b> ideolojik ' +
    "tanımlardan türetilmiştir, oy davranışından değil. <b>Yayın yerleşimleri</b> sağlanan " +
    "kayıt defterinden gelir. İkisi ayrı kaynaklardır ve bu sitede bağımsız olarak " +
    "doğrulanmamıştır. Bir yayının bir partiye yakın düşmesi, ona ait olduğunu ya da " +
    "onun sözcülüğünü yaptığını göstermez — yalnızca iki ayrı kaynağın onları aynı " +
    "eksen çiftinde benzer yerlere koyduğunu gösterir.</div>";
  return h;
}

function renderAtlas() {
  var bar = $("#atlBar"); if (!bar) return;
  var views = [["scatter", "İki eksen"], ["parallel", "Tüm boyutlar"], ["neighbours", "Yakınlık"]];
  var sel = function (id, label, opts, cur) {
    return '<label class="eyebrow" for="' + id + '">' + esc(label) + "</label>" +
      '<select id="' + id + '">' + opts.map(function (o) {
        return '<option value="' + o[0] + '"' + (cur === o[0] ? " selected" : "") + ">" +
          esc(o[1]) + "</option>"; }).join("") + "</select>";
  };
  var axOpts = AXES6.map(function (a) { return [a[0], a[1]]; });
  bar.innerHTML = '<div class="subrow" style="border-bottom:1px solid var(--line);margin-bottom:18px">' +
    views.map(function (v) {
      return '<button class="subtab' + (ATL.view === v[0] ? " on" : "") +
        '" data-av="' + v[0] + '" style="background:none;border:0;border-bottom:2px solid ' +
        (ATL.view === v[0] ? "var(--ink)" : "transparent") + ';cursor:pointer">' +
        esc(v[1]) + "</button>"; }).join("") + "</div>" +
    '<div class="ctl">' +
    (ATL.view === "scatter" ? sel("axX", "Yatay", axOpts, ATL.x) + sel("axY", "Dikey", axOpts, ATL.y) +
      '<button class="chip" id="axSwap" title="Eksenleri değiştir">⇄</button>' : "") +
    (ATL.view !== "neighbours" ? sel("axC", "Renk", [["lean", "Siyasi yerleşim"],
      ["type", "Yayın türü"], ["trust", "Güven (RISJ)"], ["capture", "Devlet reklamı"]], ATL.color) : "") +
    (ATL.view === "scatter" ? sel("axS", "Boyut", [["flat", "Sabit"], ["visitors", "Haber sayısı"],
      ["trust", "Güven"], ["polar", "Kutuplaştırma"]], ATL.size) : "") +
    '<input type="search" id="atQ" placeholder="Kurum ara…" style="min-width:170px" value="' +
    esc(ATL.q) + '">' +
    '<span style="display:inline-flex;gap:4px;margin-left:auto">' +
    '<button class="chip" id="atP" aria-pressed="' + ATL.parties + '">Partiler</button>' +
    '<button class="chip" id="atS" aria-pressed="' + ATL.sources + '">Yayınlar</button></span>' +
    "</div>";

  [].forEach.call(bar.querySelectorAll("[data-av]"), function (b) {
    b.onclick = function () { ATL.view = b.getAttribute("data-av"); renderAtlas(); };
  });
  ["axX", "axY", "axC", "axS"].forEach(function (id) {
    var e = document.getElementById(id); if (!e) return;
    e.onchange = function () {
      ATL[{ axX: "x", axY: "y", axC: "color", axS: "size" }[id]] = e.value; renderAtlas();
    };
  });
  var sw = document.getElementById("axSwap");
  if (sw) sw.onclick = function () { var t = ATL.x; ATL.x = ATL.y; ATL.y = t; renderAtlas(); };
  var tp = document.getElementById("atP");
  if (tp) tp.onclick = function () { ATL.parties = !ATL.parties; renderAtlas(); };
  var ts = document.getElementById("atS");
  if (ts) ts.onclick = function () { ATL.sources = !ATL.sources; renderAtlas(); };
  var qq = document.getElementById("atQ");
  if (qq) qq.oninput = function () { ATL.q = qq.value; paintAtlas(); };
  paintAtlas();
}

function paintAtlas() {
  var box = $("#atlBody"); if (!box) return;
  var legend = ATL.view === "neighbours" ? "" :
    ATL.color === "lean" ? legendHTML([{ c: "var(--left)", t: "sola yerleşik" },
      { c: "var(--mid)", t: "merkez" }, { c: "var(--right)", t: "sağa yerleşik" },
      { c: "var(--mid)", t: "eşkenar dörtgen = siyasi parti" }]) :
    ATL.color === "type" ? legendHTML([{ c: "var(--seq3)", t: "basılı" },
      { c: "var(--seq4)", t: "televizyon" }, { c: "var(--seq2)", t: "çevrimiçi" },
      { c: "var(--mid)", t: "parti" }]) :
    ATL.color === "trust" ? '<div class="fig-legend"><span class="lb">Açıklama</span>' +
      scaleHTML("düşük güven", "yüksek") +
      '<span class="k"><em style="background:var(--line2)"></em>veri yok</span></div>' :
      '<div class="fig-legend"><span class="lb">Açıklama</span>' +
      scaleHTML("az", "çok devlet reklamı") +
      '<span class="k"><em style="background:var(--line2)"></em>basılı değil / kayıt yok</span></div>';

  var take = ATL.view === "scatter" ?
    "İki eksen seçtiğinizde geri kalan dört boyut görünmez olur — bir kurumun bu " +
    "düzlemde merkezde durması, her boyutta merkezde olduğu anlamına gelmez. " +
    "<b>Tüm boyutlar</b> görünümü tam da bunu gösterir." :
    ATL.view === "parallel" ?
    "Kalın çizgiler her bloğun <b>ortanca</b> profilidir; ince çizgiler tek tek " +
    "kurumlar. Eksenler, yan yana duran çiftler en çok birlikte hareket edecek " +
    "şekilde sıralandı — bu, çizgilerin gereksiz yere kesişmesini önler. Bir " +
    "kurumun üzerine gelin, kendi çizgisi öne çıkar. <b>Kesikli bir ortanca " +
    "çizgi</b>, o bloğun kurumlarının çoğunun kayıt defterinde her eksende 50 " +
    "olarak kaydedildiği anlamına gelir: bu bir merkez ölçümü değil, " +
    "<b>yerleştirilmemiş</b> demektir — üç toplayıcı portal (Mynet, En Son " +
    "Haber, Haberler.com) altı eksenin hepsinde 50 taşıyor." :
    "Yakınlık altı boyutun tamamında ölçülür. Sağdaki liste, tek eksenli bir " +
    "haritanın uzak gösterdiği ama profili gerçekte benzeyen çiftleri verir.";

  box.innerHTML = ATL.view === "neighbours" ?
    '<div class="fig"><div class="fig-eb"><span>altı boyutlu yakınlık</span></div>' +
    '<div id="atlIn"></div><div class="fig-take">' + take + "</div></div>" :
    '<div class="fig"><div class="fig-eb"><span>' +
    (ATL.view === "scatter" ? "seçilen iki eksen" : "altı eksen · bloğa göre demetlenmiş") +
    "</span></div>" + '<div class="fig-body" id="atlIn"></div>' + legend +
    '<div class="fig-take">' + take + "</div></div>";

  var host = $("#atlIn");
  if (ATL.view === "neighbours") host.innerHTML = atlasNeighbours();
  else host.appendChild(ATL.view === "parallel" ? atlasParallel() : atlasScatter());
  paintAtlasSel();
}

function paintAtlasSel() {
  var box = $("#atlSel"); if (!box) return;
  if (!ATL.sel) { box.innerHTML = ""; return; }
  var e = atlasEntities().filter(function (x) { return x.id === ATL.sel; })[0];
  if (!e) { box.innerHTML = ""; return; }
  var st2 = STAT[e.id];
  var h = '<div class="card" style="margin-top:20px;border-left:3px solid ' + atlasColor(e) + '">' +
    '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline">' +
    '<h3 style="font-size:var(--fs-h3)">' + esc(e.n) + "</h3>" +
    '<span class="tag">' + (e.kind === "party" ? "siyasi parti" :
      e.kind === "tv" ? "televizyon" : e.kind === "online" ? "çevrimiçi" : "basılı") + "</span></div>" +
    (e.note ? '<p style="font-size:var(--fs-m);color:var(--ink2);margin:10px 0 16px;line-height:1.6">' +
      esc(e.note) + "</p>" : "") +
    '<div style="display:flex;flex-direction:column;gap:9px">' +
    AXES6.map(function (a) {
      return '<div style="display:grid;grid-template-columns:150px 1fr 34px;gap:12px;' +
        'align-items:center;font-size:var(--fs-s)">' +
        '<span style="color:var(--ink2)">' + esc(a[1]) + "</span>" +
        '<span class="spec" style="height:6px"><i style="left:calc(' + e[a[0]] +
        '% - 1px);height:14px;top:-4px"></i></span>' +
        '<span class="num" style="text-align:right">' + e[a[0]] + "</span></div>";
    }).join("") + "</div>";
  if (st2) {
    h += '<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);' +
      'font-size:var(--fs-s);color:var(--ink2)">Bu dönemdeki toplamada <b>' + st2.n +
      "</b> haber, ortalama yoğunluk <b>" + dec(st2.mean) +
      '</b>. <a class="lnk" href="#/kurum?s=' + e.id + '">Kurum sayfası →</a></div>';
  }
  h += '<div style="margin-top:12px"><button class="chip" id="atClr">Seçimi temizle</button></div></div>';
  box.innerHTML = h;
  var c = document.getElementById("atClr");
  if (c) c.onclick = function () { ATL.sel = null; renderAtlas(); };
}


var NARRVIEW = "flow";


/* A coded event carries an id from the corpus, so it can borrow the story's own
   least-loaded headline as its name. The four legacy hand-coded entries predate
   the corpus and keep their slugs. */
function narrName(key) {
  var nk = D.N[key], e = nk && nk.ev ? EV[nk.ev] : null;
  if (e) return storyLabel(e);
  var n = D.N[key];
  return n && n.label ? tcase(n.label) : tcase(key);
}

function narrBox(key) {
  var n = D.N[key]; if (!n) return "";
  NFOC = n.focus || null; NCUR = key;
  var rows = n.rows || [];
  var box = $("#narrbox"); if (!box) return "";
  var div = divergentDims(rows);
  var top = NFOC ? NFOC.map(function (k) { return div.filter(function (d) { return d.k === k; })[0]; }).filter(Boolean)
    : div.slice(0, 3).filter(function (d) { return d.distinct > 1; });

  var h = '<div class="panel" style="padding:18px 20px">';
  h += '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:baseline;justify-content:space-between">' +
    "<h3 style=\"font-size:var(--fs-h3);max-width:56ch\">" + esc(narrName(key)) + "</h3>" +
    '<span class="tag' + (n.status === "machine_assisted" ? " b" : " g") + '">' +
    (n.status === "hand_coded" ? "elle kodlandı" : n.status === "headline_coded" ? "başlıklardan elle kodlandı" : "makine destekli · inceleme bekliyor") +
    "</span></div>";
  h += '<p style="margin-top:9px;font-size:var(--fs-m);color:var(--ink2);max-width:74ch">' +
    rows.length + " kurum kodlandı." +
    (top.length ? " En çok ayrışılan boyut: <b>" + esc(top[0].label) + "</b> — " +
      top[0].distinct + " farklı değer." : "") +
    (n.kind === "topic" ? " <b>Bu bir konu kümesidir</b>: haberler aynı tek olayı değil, " +
      "aynı türden olayları anlatıyor, dolayısıyla farklar kısmen olayların kendisinden geliyor." : "") +
    "</p>";

  if (n.q) {
    h += '<div style="margin-top:6px">';
    [["01","Ne oldu?",n.q.happened],["02","Kaynaklar neyde uzlaşıyor?",n.q.agree],
     ["03","Nerede ayrışıyorlar?",n.q.differ],["04","Bu fark neden önemli?",n.q.care]]
      .forEach(function (r) {
        h += '<div class="q"><div class="q-n">' + r[0] + "</div><div><h3>" + r[1] +
          "</h3><p>" + esc(r[2] || "") + "</p></div></div>";
      });
    h += "</div>";
  }

  /* Which dimensions carry the disagreement — the reader's way in. */
  if (top.length) {
    h += '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">' +
      top.slice(0, 5).map(function (d) {
        return '<span class="tag" style="border-color:var(--hot);color:var(--hot)">' +
          esc(d.label) + " · " + d.distinct + " farklı</span>"; }).join("") + "</div>";
  }
  h += "</div>";

  if (NARRVIEW === "cards") {
    h += '<div style="margin-top:16px">' + narrativeCards(rows) + "</div>";
  } else if (NARRVIEW === "table") {
    h += '<div style="margin-top:16px">' + pillMatrix(rows) + "</div>" +
      '<div class="fig-take" style="margin-top:14px">Bir sütunda <b>aynı renk</b>, ' +
      "o kurumların bu boyutta aynı yanıtı verdiği anlamına gelir. Tek başına duran " +
      "bir renk, o kurumun olayı kimsenin kurmadığı bir biçimde kurduğu yerdir. " +
      "Satırlar siyasi yerleşime göre sıralı: bir rengin yelpaze boyunca dağılması, " +
      "çerçevenin siyasi konumu takip etmediği anlamına gelir.</div>";
  } else {
    h += fig("nflow", narrCols().map(function (c) { return c[1].toLocaleLowerCase("tr"); }).join(" → "), {
      legend: legendHTML([{c:"var(--left)",t:"sola yerleşik"},{c:"var(--mid)",t:"merkez"},{c:"var(--right)",t:"sağa yerleşik"}]),
      take: "Her çizgi bir kurumun bu olayda kurduğu hikâyedir. Çizgiler ortada " +
        "birbirinden ayrılıyorsa, kurumlar aynı olguyu bildirip farklı sorumluluk " +
        "atfediyor demektir." }) +
      '<p style="font-size:var(--fs-s);color:var(--muted);margin-top:9px;max-width:74ch">' +
      "Her çizgi bir kurumun bu olay için kurduğu yolu gösterir: olayı hangi tür hikâye " +
      "saydığı, kimi sorumlu tuttuğu, hangi çözümü meşrulaştırdığı. Çizgiler birleştiğinde " +
      "kurumlar aynı hikâyeyi anlatıyor; ayrıldığında aynı olaydan farklı sonuçlar " +
      "çıkarıyorlar. Bir çizginin üzerine gelin.</p>";
  }
  box.innerHTML = h;
  if (NARRVIEW === "flow") {
    var f = $("#nflow"); if (f) f.appendChild(narrativeFlow(rows));
  }
  return "";
}

/* ============================================================== /yanlilik */
/* ================================================ checklist results ======
   What the rule engine has actually been tested on. A tool that names biases
   in other people's writing should be able to say where it has been checked
   and where it fails, so this is published rather than kept in a repository. */

/* ====================================================== bias explorer ====
   The Yanlılık section, entered through the corpus instead of through a
   glossary. Picking a device shows what it did in this week's headlines: who
   reached for it, how often relative to everyone else, and every real example
   with the triggering words marked. The 127-concept library is still there,
   but as a reference behind the working view rather than as the front door. */

/* {structure: {n: headlines, by: {outlet: headlines}}} */
function deviceStats() {
  return wholeTotal("devices", function () {
    var out = {};
    D.A.forEach(function (a) {
      a.k.forEach(function (k) { var r = out[k] = out[k] || { n: 0, by: {} }; r.n++; r.by[a.s] = (r.by[a.s] || 0) + 1; });
    });
    return out;
  });
}


/** The detail panel: what this device did in this corpus. */




/* ================================================================ /harita */

var NARRVIEW = "flow";

/* A coded event carries an id from the corpus, so it can borrow the story's own
   least-loaded headline as its name. The four legacy hand-coded entries predate
   the corpus and keep their slugs. */


/* ============================================================== /yanlilik */




/* ===================================================== narrative helpers ==
   The nine dimensions answer a different question from the intensity score.
   Intensity asks how loaded the wording is; the narrative map asks what STORY
   the outlet is telling — who is the subject, who is held responsible, what
   remedy is implied, and when the story is made to begin. Two outlets can agree
   on every fact and every adjective and still tell two different stories. */
var NDIMS = [["frame","Çerçeve"],["hero","Kahraman"],["blame","Sorumlu tutulan"],
  ["cause","Sunulan neden"],["cons","Öne çıkan sonuç"],["aff","Etkilenen kesim"],
  ["sol","Meşrulaştırılan çözüm"],["moral","Ahlaki çerçeve"],["start","Hikâyenin başlangıcı"]];
var UNSET = anEmpty;  /* "unset" narrative value: empty, Belirtilmiyor, —; one rule, in logic.js */

/** Which dimensions do the outlets actually disagree on? */
function divergentDims(rows) {
  return NDIMS.map(function (d) {
    var vals = {};
    rows.forEach(function (r) { var v = (r[d[0]] || "").trim(); if (v && !UNSET(v)) vals[v] = (vals[v] || 0) + 1; });
    var n = Object.keys(vals).length;
    return { k: d[0], label: d[1], distinct: n, share: n / Math.max(1, rows.length), vals: vals };
  }).sort(function (a, b) { return b.share - a.share; });
}

/** Parallel-sets flow: frame -> blame -> solution, one path per outlet. */
function narrativeFlow(rows) {
  var COLS = narrCols();
  var w = 860, padL = 12, padR = 12, padT = 44, padB = 26, colGap;
  var lanes = COLS.map(function (c) {
    var vals = {};
    rows.forEach(function (r) { var v = (r[c[0]] || "Belirtilmiyor").trim(); vals[v] = (vals[v] || 0) + 1; });
    return Object.keys(vals).sort(function (a, b) { return vals[b] - vals[a]; })
      .map(function (v) { return { v: v, n: vals[v] }; });
  });
  var maxNodes = Math.max.apply(null, lanes.map(function (l) { return l.length; }));
  var rowH = 54, h = padT + maxNodes * rowH + padB;
  var s = svg(w, h);
  var iw = w - padL - padR;
  colGap = iw / (COLS.length - 1);
  var X = function (i) { return padL + colGap * i; };
  var pos = {};
  COLS.forEach(function (c, i) {
    var lane = lanes[i];
    var t = mk("text", { x: X(i), y: 20, "text-anchor": i === 0 ? "start" : i === COLS.length - 1 ? "end" : "middle",
      fill: "var(--muted)", "font-size": 13, "font-family": "var(--ff-m)", "letter-spacing": ".08em" });
    t.textContent = c[1].toLocaleUpperCase("tr"); s.appendChild(t);
    var off = (maxNodes - lane.length) * rowH / 2;
    lane.forEach(function (nd, j) {
      var y = padT + off + j * rowH + rowH / 2;
      pos[c[0] + "||" + nd.v] = { x: X(i), y: y };
      var anchor = i === 0 ? "start" : i === COLS.length - 1 ? "end" : "middle";
      var g = mk("g", { "pointer-events": "none" });
      g.appendChild(mk("rect", {
        x: anchor === "start" ? X(i) - 4 : anchor === "end" ? X(i) - 4 : X(i) - 3,
        y: y - 12, width: 6, height: 24, rx: 3,
        fill: UNSET(nd.v) ? "var(--line2)" : "var(--ink2)" }));
      /* Paths run behind the middle column, so every label carries a halo of the
         surface colour. Without it the text sits under the lines and is unreadable
         exactly where the diagram is busiest. */
      var lab = mk("text", { x: anchor === "start" ? X(i) + 9 : anchor === "end" ? X(i) - 9 : X(i),
        y: anchor === "middle" ? y - 15 : y + 4, "text-anchor": anchor,
        fill: UNSET(nd.v) ? "var(--muted)" : "var(--ink)", "font-size": 13,
        stroke: "var(--surface)", "stroke-width": 9, "stroke-linejoin": "round", "paint-order": "stroke fill" });
      lab.textContent = nd.v.length > 30 ? nd.v.slice(0, 29) + "…" : nd.v;
      g.appendChild(lab);
      var cnt = mk("text", { x: anchor === "start" ? X(i) + 9 : anchor === "end" ? X(i) - 9 : X(i),
        y: anchor === "middle" ? y + 20 : y + 17, "text-anchor": anchor,
        fill: "var(--muted)", "font-size": 13, "font-family": "var(--ff-m)",
        stroke: "var(--surface)", "stroke-width": 3, "paint-order": "stroke fill" });
      cnt.textContent = nd.n + " kurum"; g.appendChild(cnt);
      s.appendChild(g);
    });
  });
  var paths = [], hits = [];
  rows.forEach(function (r) {
    var pf = SRC[r.s];
    var pts = COLS.map(function (c) { return pos[c[0] + "||" + ((r[c[0]] || "Belirtilmiyor").trim())]; })
      .filter(Boolean);
    if (pts.length < COLS.length) return;
    var d = "M" + pts[0].x + "," + pts[0].y;
    for (var i = 1; i < pts.length; i++) {
      var x0 = pts[i - 1].x, x1 = pts[i].x, mx = (x0 + x1) / 2;
      d += " C" + mx + "," + pts[i - 1].y + " " + mx + "," + pts[i].y + " " + x1 + "," + pts[i].y;
    }
    var pth = mk("path", { d: d, class: "nflow-path", stroke: lean(pf ? pf.lean : null),
      "stroke-opacity": ".5" });
    /* a 2px line is hard to point at: a wide unseen twin answers for it, under every line so an exact hit still wins */
    var hit = mk("path", { d: d, class: "nflow-hit" });
    [pth, hit].forEach(function (el) {
      bindTip(el, "<span class='k'>" + esc(pf ? pf.n : r.s) + "</span>" +
        COLS.map(function (c) { return c[1] + ": " + esc(r[c[0]] || "—"); }).join("<br>"));
      el.addEventListener("pointerenter", function () {
        paths.forEach(function (o) { o.classList.toggle("dim", o !== pth); });
        pth.classList.add("on");
      });
      el.addEventListener("pointerleave", function () {
        paths.forEach(function (o) { o.classList.remove("dim", "on"); });
      });
    });
    paths.push(pth); hits.push(hit);
  });
  paths.concat(hits).forEach(function (p) { s.insertBefore(p, s.firstChild); });
  return s;
}

/** Prose cards: the same nine dimensions read as a sentence. */


/* ====================================================== framing ladder ==
   One event, outlets stacked plainest at the bottom. Each rung names what it
   adds to the rung below it, which is the clearest way to show that framing is
   built up in steps rather than being a property an outlet simply has. */

/* ================================================== word-level divergence ==
   Vocabulary one bloc used for this event that the other never did. Blocs come
   from the supplied register placements, so this shows which words travel with
   which placement — not what "the left" or "the right" believes. */

/* ======================================================== blame network ==
   Across every coded event: who gets named as responsible, and by whom. */
/* Who gets named as responsible, and by which bloc.
   A flat count of blamed actors answers the wrong question — the interesting
   one is whether outlets placed differently name DIFFERENT actors for the same
   events. So each row is one actor, split by the register placement of the
   outlets that named it. Only actors named by at least two outlets appear: a
   single naming cannot show agreement or disagreement, and a chart of
   singletons would manufacture a pattern the coding does not contain. */
function blameStats() {
  var actor = {}, rows = 0, attributed = 0;
  narrBlameKeys().forEach(function (k) {
    (D.N[k].rows || []).forEach(function (r) {
      rows++;
      if (r.note || UNSET(r.blame)) return;
      attributed++;
      var t = r.blame.trim();
      var a = (actor[t] = actor[t] || { n: 0, left: 0, mid: 0, right: 0, who: [], ev: [] });
      a.n++; a[bloc(r.s)]++;
      a.who.push((srcName(r.s)) + " (" + BLOCL[bloc(r.s)] + ")");
      if (r.ev) a.ev.push(r.ev);
    });
  });
  var shared = Object.keys(actor).filter(function (t) { return actor[t].n >= (NCUR ? 1 : 2); })
    .sort(function (a, b) { return actor[b].n - actor[a].n; });
  return { actor: actor, shared: shared, rows: rows, attributed: attributed,
    distinct: Object.keys(actor).length };
}
var BLOCL = { left: "sol", mid: "merkez", right: "sağ", none: "yerleşimsiz" };

function blameChart() {
  var st = blameStats();
  if (!st.shared.length) return null;
  var rh = 30, padL = 232, padR = 104, padT = 36, padB = 28;
  var w = 720, h = G4(padT + st.shared.length * rh + padB);
  var s = svg(w, h), iw = w - padL - padR;
  var max = st.actor[st.shared[0]].n;
  var unit = iw / Math.max(4, max);

  tx(s, padL, 16, "kaç kurum sorumlu tuttu", { role: "eb" });
  [0, 2, 4, 6].filter(function (v) { return v <= Math.max(4, max); }).forEach(function (v) {
    var x = G4(padL + unit * v);
    vrule(s, x, padT - 12, h - padB + 4);
    tx(s, x, h - padB + 18, v, { role: "val", anchor: "middle", fill: "var(--muted)" });
  });

  st.shared.forEach(function (t, i) {
    var a = st.actor[t], y = G4(padT + i * rh), bh = 16;
    tx(s, padL - 12, y + bh / 2 + 4, clip(t, 34), { anchor: "end" });
    var x = padL;
    /* Segments in a fixed left→centre→right order so the eye can compare the
       composition of one row against another without re-reading a legend. */
    [["left", "var(--left)"], ["mid", "var(--mid)"], ["right", "var(--right)"]].forEach(function (b) {
      if (!a[b[0]]) return;
      var segw = unit * a[b[0]];
      var g = mk("g", {});
      /* A 2px paper gap between segments — abutting fills of different hues
         read as one blended mark without it. */
      g.appendChild(mk("rect", { x: x, y: y, width: Math.max(2, segw - 2), height: bh, rx: 3,
        fill: b[1], "fill-opacity": .85 }));
      bindTip(g, "<span class='k'>" + esc(t) + "</span>" + a[b[0]] + " " +
        BLOCL[b[0]] + " yerleşimli kurum sorumlu tuttu");
      s.appendChild(g);
      x += segw;
    });
    tx(s, w - padR + 12, y + bh / 2 + 4, a.n + " kurum", { role: "val",
      fill: "var(--ink2)" });
  });
  return s;
}

/* ================================================ topic x outlet heatmap ==
   Where each outlet gets loud. An outlet can be sober on the economy and
   inflammatory on foreign news; a single average hides that completely. */
var HEATSEC = ["gundem", "dunya", "ekonomi", "siyaset", "yorum", "egitim", "teknoloji"];
function topicCells() {
  return wholeTotal("cells", function () {
    var cell = {};
    D.A.forEach(function (a) {
      if (!a.p || HEATSEC.indexOf(a.c) < 0) return;
      var k = a.s + "|" + a.c;
      (cell[k] = cell[k] || { n: 0, sum: 0 }).n++; cell[k].sum += a.v;
    });
    return cell;
  });
}
function topicHeat() {
  var SEC = HEATSEC;
  var live = LIVE.slice().sort(function (a, b) { return (STAT[b].mean || 0) - (STAT[a].mean || 0); });
  var cw = 78, ch = 21, padL = 128, padT = 40;
  var w = padL + SEC.length * cw + 16, h = padT + live.length * ch + 16;
  var s = svg(w, h);
  s.setAttribute("aria-label", "Kurum ve bölüme göre ortalama yoğunluk");
  var cell = topicCells();
  SEC.forEach(function (sec, j) {
    var t = mk("text", { x: padL + j * cw + cw / 2, y: padT - 12, "text-anchor": "middle",
      fill: "var(--muted)", "font-size": 13, "font-family": "var(--ff-m)",
      "letter-spacing": ".05em" });
    t.textContent = (SECT[sec] || sec).toLocaleUpperCase("tr"); s.appendChild(t);
  });
  live.forEach(function (k, i) {
    var y = padT + i * ch;
    var lb = mk("text", { x: padL - 9, y: y + ch / 2 + 3.5, "text-anchor": "end",
      fill: "var(--ink2)", "font-size": 13 });
    lb.textContent = srcName(k); mkA(s, srcHref(k)).appendChild(lb);
    SEC.forEach(function (sec, j) {
      var c = cell[k + "|" + sec];
      /* Every cell carries a hairline, not just the empty ones. The two
         lightest steps of the sequential ramp sit under 3:1 against paper, so
         without a border a low-value cell has no readable boundary at all. */
      var g = mk("rect", { x: padL + j * cw + 1, y: y + 1, width: cw - 3, height: ch - 3, rx: 2,
        fill: !c ? "var(--sunk)" : seq(Math.min(100, (c.sum / c.n) * 3.2)),
        stroke: "var(--line)", "stroke-width": .8 });
      bindTip(g, "<span class='k'>" + esc(srcName(k)) + " · " +
        esc(SECT[sec] || sec) + "</span>" + (!c ? "Bu bölümde haber yok" :
        orN(c.n) + " haber · ortalama yoğunluk " + dec(c.sum / c.n)));
      s.appendChild(g);
      /* The value is printed whenever there IS one. Hiding it below three
         articles left the palest cells carrying no information a reader could
         recover without hovering — which a touch device cannot do at all. */
      if (c) {
        tx(s, padL + j * cw + cw / 2, y + ch / 2 + 4, (c.sum / c.n).toFixed(0),
          { role: "val", anchor: "middle", size: 13,
            fill: (c.sum / c.n) >= 20 ? "var(--paper)" : "var(--ink2)",
            opacity: c.n < 3 ? .55 : 1 });
      }
    });
  });
  return s;
}


/* ================================================================ /bulgular
   Every number on this page is computed from the corpus at render time, so the
   page cannot drift away from the data behind it. Where a finding is a NULL
   result it is stated as one — a null is a finding, and hiding it would leave
   only the dramatic half of what the week actually showed. */

/* ==================================================== applied methods ====
   Three published methods, run against this corpus rather than cited at it.
   Each carries the limit its own author states — including, in two cases, the
   author's explicit warning against the thing a naive version would claim. */

/* ---------------------------------------------------------------- Hamborg
   Target-dependent analysis (Hamborg 2023, §5.3/§6.3). His argument: in news,
   what matters is not whether a sentence is negative but WHO it is negative
   ABOUT — and sentiment toward an actor is carried by described actions, not
   by adjectives. He also reports that dictionary-based sentiment on news is
   near useless, so no polarity score is produced here at all. What is produced
   is directed: which actor a flagged device is attached to, and whether that
   actor is named as the one acting or the one acted upon.

   Turkish makes the second half unusually tractable. Case is marked by suffix:
   the accusative (-ı/-i/-u/-ü, -yı/-yi/-yu/-yü) marks the patient, the ablative
   (-dan/-den/-tan/-ten) the source of an action. A name carrying an accusative
   suffix in a harm headline is the one harmed; a bare nominative name before a
   transitive verb is the one acting.

   Hamborg's warning is respected literally: §2.6 of his thesis tests headline-
   only slant estimation and finds it incoherent with full-text analysis. So
   nothing here is described as the outlet's or the article's slant. It is a
   cross-outlet DIFFERENTIAL on one event: given the same occurrence, which
   actor did each newsroom put in the acting position. */
var ACC = /['’]?(?:y)?[ıiuü]$/;                 // accusative
var ABL = /['’]?(?:t|d)[ae]n$/;                 // ablative
var DAT = /['’]?(?:y)?[ae]$/;                   // dative
var HARM = ["öldür", "vur", "saldır", "bombala", "yarala", "katlet", "vurdu", "gözaltı",
  "tutukla", "yıktı", "bastı", "kaçır", "tehdit", "suçla", "hedef al", "operasyon"];

function actorsOf(a) {
  /* Proper nouns by the Turkish orthographic convention: a suffix attached to
     a name is separated by an apostrophe (Netanyahu'dan, Bingöl'deki). That
     apostrophe is a far more reliable proper-noun marker than capitalisation,
     which Turkish headlines apply to every word. */
  var out = [];
  (a.t || "").split(/\s+/).forEach(function (w, i) {
    var clean = w.replace(/[^\wÇĞİÖŞÜçğıöşü'’]/g, "");
    if (!clean || clean.length < 3) return;
    var hasApos = /['’]/.test(clean);
    var capped = /^[A-ZÇĞİÖŞÜ]/.test(clean);
    if (!hasApos && !(capped && i > 0)) return;
    var base = clean.split(/['’]/)[0];
    if (base.length < 3) return;
    var role = ACC.test(clean) ? "patient" : ABL.test(clean) ? "source" :
      DAT.test(clean) ? "goal" : "agent";
    out.push({ name: base, role: role, raw: clean, pos: i });
  });
  return out;
}

/** Directed device attribution for one event: who is named as acting, who as
    acted upon, and which outlets flagged a device on which actor. */
function actorMatrix(e) {
  var arts = e.a.map(function (i) { return ART[i]; });
  var isHarm = arts.some(function (a) {
    return HARM.some(function (h) { return (a.t || "").toLocaleLowerCase("tr").indexOf(h) >= 0; }); });
  var actors = {};
  arts.forEach(function (a) {
    actorsOf(a).forEach(function (ac) {
      var k = ac.name.toLocaleLowerCase("tr");
      var r = (actors[k] = actors[k] || { name: ac.name, agent: [], patient: [], other: [], devices: {} });
      var bucket = ac.role === "patient" ? "patient" : ac.role === "agent" ? "agent" : "other";
      if (r[bucket].indexOf(a.s) < 0) r[bucket].push(a.s);
      /* A device flagged in this headline is attributed to this actor only when
         the headline names exactly one actor — with two or more, Hamborg's own
         error analysis puts 14-20% of attributions on the wrong target, and a
         rule engine has no way to do better. */
      if (actorsOf(a).length === 1) {
        a.k.forEach(function (dk) { (r.devices[dk] = r.devices[dk] || []).push(a.s); });
      }
    });
  });
  var rows = Object.keys(actors).map(function (k) { return actors[k]; })
    .filter(function (r) { return r.agent.length + r.patient.length >= 2; })
    .sort(function (x, y) {
      return (y.agent.length + y.patient.length) - (x.agent.length + x.patient.length); });
  /* The finding is a DISAGREEMENT: an actor some outlets put in the acting
     position and others put in the receiving position, for the same event. */
  var contested = rows.filter(function (r) { return r.agent.length && r.patient.length; });
  return { rows: rows, contested: contested, harm: isHarm, n: arts.length };
}

/* ---------------------------------------------------------------- ValuesML
   Value-topic salience, NOT values detection (ValuesML, Mirtsching et al.).
   The paper uses Schwartz's 19 refined values, annotated by trained value
   researchers on whole sentences WITH the article around them, and still
   reaches only Krippendorff alpha 0.46 on Turkish. Rules on isolated headlines
   cannot approach that, and the paper explicitly reports that dictionary
   methods fail on exactly the polysemous, ideologically loaded vocabulary this
   corpus is made of.

   So this measures something narrower and honestly nameable: which
   value-adjacent VOCABULARY an outlet reaches for when covering an event the
   others also covered. Only the five lexically anchored values are included;
   the ones the paper's own annotators most often confused (Self-direction
   Thought vs Action, Achievement vs Power) are left out entirely, and the
   attainment layer is not attempted — Turkish marks negation with a suffix,
   which a lexicon cannot see. */
var VALUES = [
  { k: "security", tr: "Güvenlik", en: "Security (Personal / Societal)",
    df: "Düzenin, kamu güvenliğinin ve tehdide karşı korunmanın öne çıkarılması.",
    w: ["terör", "güvenlik", "saldır", "tehdit", "tehlike", "asayiş", "operasyon",
        "şehit", "savun", "koru", "istikrar", "huzur", "sınır güvenliği"] },
  { k: "power", tr: "Kaynak ve güç", en: "Power — Resources",
    df: "Para, kaynak, ihale, piyasa ve maddi güç üzerinden kurulan çerçeve.",
    w: ["bütçe", "ihale", "zam", "dolar", "faiz", "enflasyon", "milyar", "yatırım",
        "kâr", "gelir", "servet", "piyasa", "borsa", "kaynak aktar"] },
  { k: "rules", tr: "Kural ve uyum", en: "Conformity — Rules",
    df: "Yasa, yönetmelik, denetim ve kurallara uyma ya da ihlal üzerinden çerçeve.",
    w: ["yasa", "yönetmelik", "ihlal", "ceza", "mahkeme", "yargı", "denetim",
        "soruşturma", "hüküm", "kural", "yasak", "düzenleme", "tutukla"] },
  { k: "tradition", tr: "Gelenek", en: "Tradition",
    df: "Din, millî kimlik, gelenek ve tarihsel süreklilik vurgusu.",
    w: ["bayram", "cami", "millî", "milli", "ecdat", "gelenek", "manevi", "dinî",
        "kutsal", "vatan", "şanlı", "tarihî miras", "aile değerleri"] },
  { k: "nature", tr: "Doğa ve çevre",  en: "Universalism — Nature",
    df: "Çevre, iklim ve doğal yaşamın korunmasına yapılan atıf.",
    w: ["çevre", "iklim", "karbon", "orman", "doğa", "kirlilik", "yeşil",
        "sürdürülebilir", "ekolojik", "su kaynak", "deprem riski"] }
];
function valueHits(text) {
  var t = (text || "").toLocaleLowerCase("tr");
  return VALUES.filter(function (v) {
    return v.w.some(function (w) { return t.indexOf(w) >= 0; });
  }).map(function (v) { return v.k; });
}
/** Per-outlet value vocabulary rate, restricted to shared events so the
    comparison is on the same occurrences rather than on different news diets. */
function valueProfile() {
  var shared = {};
  D.E.forEach(function (e) {
    if (e.k !== "event" || e.s.length < 3) return;
    e.a.forEach(function (i) { shared[i] = 1; });
  });
  var acc = {};
  D.A.forEach(function (a) {
    if (!shared[a.i]) return;
    var r = (acc[a.s] = acc[a.s] || { n: 0, v: {} });
    r.n++;
    valueHits(a.t).forEach(function (k) { r.v[k] = (r.v[k] || 0) + 1; });
  });
  return Object.keys(acc).filter(function (k) { return acc[k].n >= 8 && SRC[k]; })
    .map(function (k) {
      var r = acc[k], o = { s: k, n: r.n };
      VALUES.forEach(function (v) { o[v.k] = r.v[v.k] ? r.v[v.k] / r.n : 0; });
      return o;
    });
}

/* ---------------------------------------------------------------- Yanatma
   State advertising (Yanatma 2021). The figures on outlet pages are Table 1,
   2015 column, in US DOLLARS, obtained by the author under the Right to
   Information Act. They cover PRINT dailies only, so an online outlet has no
   figure by definition rather than a missing one.

   Yanatma's own position rules out the obvious chart. He writes that "it is not
   possible to produce a general model or formula to reveal any correlation
   between circulation and distribution", and the mechanism he documents runs
   through publishers replacing editors, not through payment for a given story.
   Money also follows coverage as often as it leads it: his clearest cases are
   outlets whose funding moved AFTER their line changed. A cross-sectional
   correlation between this money and this week's language would therefore be
   uninterpretable, and is not drawn.

   What IS defensible is his actual test: allocation per copy sold, compared
   WITHIN a circulation band, where the state's own stated rule says the figures
   should be alike. Where they are not alike, that is the paper's finding, and
   it can be shown without any claim about a headline. */
function yanatmaTest() {
  var rows = D.S.filter(function (p) { return p.own && p.own.bik && p.own.circ; })
    .map(function (p) {
      return { s: p.s, n: p.n, bik: p.own.bik, circ: p.own.circ,
        perCopy: p.own.bik / p.own.circ, grp: p.own.grp || "—", lean: p.lean };
    }).sort(function (a, b) { return b.perCopy - a.perCopy; });
  /* Circulation bands, so like is compared with like. */
  var band = function (c) { return c >= 250000 ? "250 bin ve üzeri" :
    c >= 100000 ? "100–250 bin" : c >= 50000 ? "50–100 bin" : "50 binin altında"; };
  var bands = {};
  rows.forEach(function (r) { (bands[band(r.circ)] = bands[band(r.circ)] || []).push(r); });
  /* Within each band, the spread between the best- and worst-funded outlet per
     copy. A stated circulation rule predicts a narrow spread. */
  var spreads = Object.keys(bands).map(function (b) {
    var g = bands[b].slice().sort(function (x, y) { return y.perCopy - x.perCopy; });
    return { band: b, rows: g, hi: g[0], lo: g[g.length - 1],
      ratio: g.length > 1 ? g[0].perCopy / g[g.length - 1].perCopy : null };
  }).filter(function (x) { return x.rows.length >= 2; })
    .sort(function (a, b) { return (b.ratio || 0) - (a.ratio || 0); });
  var noFigure = D.S.filter(function (p) {
    return LIVE.indexOf(p.s) >= 0 && (!p.own || !p.own.bik); });
  return { rows: rows, spreads: spreads, noFigure: noFigure };
}

/* =================================================== derived measures =====
   Three things the corpus can answer that a per-article score cannot. Each is
   computed here at render time from the shipped data, so the page cannot drift
   away from the numbers behind it, and each carries the reason it might be
   wrong alongside the result. */

/** 1. Deviation on shared stories.
    A single outlet's average mixes its own news diet into the number: an outlet
    that covers more crime will score higher without treating any one story
    differently. Restricting to stories MULTIPLE outlets covered removes that,
    because every comparison is then against the same underlying facts. The
    measure is the mean signed gap between an outlet's headline and the mean of
    the other outlets on the same story. */
function deviationProfile() {
  var acc = {};
  D.E.forEach(function (e) {
    if (e.k !== "event" || e.s.length < 3) return;
    var arts = e.a.map(function (i) { return ART[i]; });
    arts.forEach(function (a) {
      var others = arts.filter(function (o) { return o.s !== a.s; });
      if (!others.length) return;
      var om = others.reduce(function (t, o) { return t + o.v; }, 0) / others.length;
      var r = (acc[a.s] = acc[a.s] || { n: 0, sum: 0, hot: 0, cold: 0 });
      r.n++; r.sum += a.v - om;
      if (a.v === Math.max.apply(null, arts.map(function (x) { return x.v; })) && arts.length > 2) r.hot++;
      if (a.v === Math.min.apply(null, arts.map(function (x) { return x.v; })) && arts.length > 2) r.cold++;
    });
  });
  return Object.keys(acc).filter(function (k) { return acc[k].n >= 50 && SRC[k]; })
    .map(function (k) {
      return { s: k, n: acc[k].n, mean: acc[k].sum / acc[k].n,
        hot: acc[k].hot, cold: acc[k].cold };
    }).sort(function (a, b) { return b.mean - a.mean; });
}

/** 2. Publication order, and whether the first framing travels.
    Two questions from the same timestamps: which outlets tend to be first on a
    shared story, and — the interesting one — when the FIRST article on a story
    uses a device, are later articles on that story more likely to use it than
    the corpus baseline? A raised rate is consistent with framing spreading from
    the first mover, but it is equally consistent with the event itself simply
    inviting that device, and nothing here can separate the two. */
function timingProfile() {
  var rank = {}, cascade = { withDevice: 0, withDeviceFollowed: 0, base: 0, baseTotal: 0 };
  var corpusRate = {};
  D.A.forEach(function (a) { a.k.forEach(function (k) { corpusRate[k] = (corpusRate[k] || 0) + 1; }); });

  D.E.forEach(function (e) {
    if (e.k !== "event" || e.s.length < 3) return;
    var arts = e.a.map(function (i) { return ART[i]; })
      .filter(function (a) { return a.d; })
      .sort(function (a, b) { return a.d.localeCompare(b.d); });
    if (arts.length < 3) return;
    arts.forEach(function (a, i) {
      var r = (rank[a.s] = rank[a.s] || { n: 0, sum: 0, first: 0 });
      r.n++; r.sum += i / (arts.length - 1); if (i === 0) r.first++;
    });
    /* Did a device present in the first article show up again later? */
    var firstKeys = arts[0].k, rest = arts.slice(1);
    if (!rest.length) return;
    firstKeys.forEach(function (k) {
      cascade.withDevice++;
      if (rest.some(function (a) { return a.k.indexOf(k) >= 0; })) cascade.withDeviceFollowed++;
    });
    /* Baseline: how often does ANY device appear in the later articles at all? */
    Object.keys(corpusRate).forEach(function (k) {
      if (firstKeys.indexOf(k) >= 0) return;
      cascade.baseTotal++;
      if (rest.some(function (a) { return a.k.indexOf(k) >= 0; })) cascade.base++;
    });
  });
  var rows = Object.keys(rank).filter(function (k) { return rank[k].n >= 50 && SRC[k]; })
    .map(function (k) {
      return { s: k, n: rank[k].n, mean: rank[k].sum / rank[k].n, first: rank[k].first };
    }).sort(function (a, b) { return a.mean - b.mean; });
  return { rows: rows,
    followRate: cascade.withDevice ? cascade.withDeviceFollowed / cascade.withDevice : 0,
    baseRate: cascade.baseTotal ? cascade.base / cascade.baseTotal : 0,
    n: cascade.withDevice };
}

/** 3. Does how an outlet WRITES match where the register PLACES it?
    The register's political placements are supplied data this site repeatedly
    warns is unverified. This is the one test the corpus can run on them: build
    each outlet's behavioural profile from its own headlines — which devices it
    reaches for, at what rate — measure how similar each PAIR of outlets is, and
    ask whether behaviourally similar outlets are also placed near each other.
    A relationship would corroborate the register. Its absence does not refute
    the register: placement is about political position, and the device profile
    is about writing habit, which the corpus has already shown are different
    things. Either way the number belongs in the open. */
function registerCheck() {
  var keys = Object.keys(BIA);
  var prof = {};
  LIVE.forEach(function (k) {
    var mine = polOf(k);
    if (mine.length < 20 || !SRC[k] || SRC[k].lean == null) return;
    prof[k] = keys.map(function (kk) {
      return mine.filter(function (a) { return a.k.indexOf(kk) >= 0; }).length / mine.length;
    });
  });
  var slugs = Object.keys(prof), pairs = [];
  for (var i = 0; i < slugs.length; i++) {
    for (var j = i + 1; j < slugs.length; j++) {
      var a = prof[slugs[i]], b = prof[slugs[j]];
      var d = 0;
      for (var m = 0; m < a.length; m++) d += Math.pow(a[m] - b[m], 2);
      pairs.push({ a: slugs[i], b: slugs[j], dist: Math.sqrt(d),
        leanGap: Math.abs(SRC[slugs[i]].lean - SRC[slugs[j]].lean) });
    }
  }
  if (pairs.length < 8) return null;
  var mx = pairs.reduce(function (t, p) { return t + p.dist; }, 0) / pairs.length;
  var my = pairs.reduce(function (t, p) { return t + p.leanGap; }, 0) / pairs.length;
  var num = 0, dx = 0, dy = 0;
  pairs.forEach(function (p) {
    num += (p.dist - mx) * (p.leanGap - my);
    dx += Math.pow(p.dist - mx, 2); dy += Math.pow(p.leanGap - my, 2);
  });
  var r = num / Math.sqrt(dx * dy);
  pairs.sort(function (x, y) { return x.dist - y.dist; });
  return { r: r, pairs: pairs, n: slugs.length, closest: pairs.slice(0, 6),
    /* The pairs the register separates most but the writing separates least. */
    surprising: pairs.slice(0, 40).filter(function (p) { return p.leanGap >= 30; })
      .slice(0, 5) };
}

/* Display number of a finding by its fixed id (findings that do not apply are left out, so numbers shift). */



/** Band distribution for finding 02 — the shape of a normal news week. */


/* ===================================================== the bias modal ====
   For any named bias, anywhere on the site, a reader must be able to see:
   definition · detection method and boundary · the exact passage that triggered
   it · how it works in that passage · how much support the firing has and why
   that is uncertain · a real Turkish example from this corpus with its source,
   or an explicit statement that none exists.
   Where the corpus has no example the modal says so, rather than borrowing the
   ontology's synthetic English sentence and presenting it as Turkish reporting. */
var BREG = {}; (D.BR || []).forEach(function (b) { BREG[b.k] = b; });
var TIERL = { detected: "kural saptıyor", codable: "insan kodlaması gerekir",
  reference: "okur davranışı — habere işlenemez" };

function strengthBlock(level, why) {
  var n = level === "güçlü" ? 3 : level === "orta" ? 2 : 1;
  var WHY = { own_voice: "kurumun kendi sesinde", quoted_only: "yalnızca alıntı içinde",
    multiple_triggers: "birden çok tetikleyici", specific_term: "belirgin terim",
    ambiguous_term: "çok anlamlı terim" };
  var segs = "";
  for (var i = 0; i < 3; i++) segs += '<span class="stg-seg' + (i < n ? " on" : "") + '"></span>';
  return '<div class="stg"><span class="stg-bar" role="img" aria-label="Kanıt gücü ' +
    esc(level) + ', üç kademeden ' + n + '">' + segs + "</span>" +
    '<span class="stg-l">' + esc(level) + "</span>" +
    '<span class="stg-why">' + (why || []).map(function (w) { return esc(WHY[w] || w); })
      .join(" · ") + "</span></div>";
}

/* The strongest headline for each structure: {key: {i, lvl}} */
function corpusExamples() {
  return wholeTotal("examples", function () {
    var best = {}, top = {};
    D.A.forEach(function (a) {
      a.k.forEach(function (key) {
        var lvl = (a.e.filter(function (x) { return x[0] === key; })[0] || [])[2];
        var rank = (lvl === "güçlü" ? 200 : lvl === "orta" ? 100 : 0) + a.v;
        if (!best[key] || rank > top[key]) { best[key] = { i: a.i, lvl: lvl }; top[key] = rank; }
      });
    });
    return best;
  });
}
function corpusExample(key) { var x = corpusExamples()[key]; return x ? { a: ART[x.i], lvl: x.lvl } : null; }

var MODAL = null;
function ensureModal() {
  if (MODAL) return MODAL;
  MODAL = el("div", "mdl");
  MODAL.innerHTML = '<div class="mdl-bg" data-close></div><div class="mdl-box" data-lenis-prevent>' +
    '<div class="mdl-hd"><button class="mdl-x" data-close aria-label="Kapat">×</button>' +
    '<h3 id="mdlT"></h3><div class="tr" id="mdlTr"></div>' +
    '<div style="margin-top:9px" id="mdlTier"></div></div>' +
    '<div class="mdl-b" id="mdlB"></div></div>';
  document.body.appendChild(MODAL);
  MODAL.addEventListener("click", function (e) {
    if (e.target.hasAttribute && e.target.hasAttribute("data-close")) closeModal();
  });
  addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });
  return MODAL;
}
function closeModal() { if (MODAL) MODAL.classList.remove("on"); }

function openBias(key, hit) {
  var b = BREG[key] || BIA[key];
  if (!b) return;
  var m = ensureModal();
  m.querySelector("#mdlT").textContent = b.en;
  m.querySelector("#mdlTr").textContent = b.tr || "";
  var tier = b.tier || "codable";
  m.querySelector("#mdlTier").innerHTML =
    '<span class="tier-b ' + tier + '">' + esc(TIERL[tier]) + "</span>" +
    (b.no ? ' <span class="tier-b">Decision Lab #' + b.no + "</span>" : "") +
    (b.inOntology === false ? ' <span class="tier-b">medya-yanlılığı yazını</span>' : "");

  var h = '<div class="mdl-s"><h4>Tanım</h4><p>' + esc(b.df || "") + "</p>" +
    (b.opdef ? '<p class="en">İşlevsel tanım (özgün): “' + esc(b.opdef) + "”</p>" : "") +
    (b.use ? "<p>" + esc(b.use) + "</p>" : "") + "</div>";

  h += '<div class="mdl-s"><h4>Saptama ölçütü</h4>';
  if (tier === "detected") {
    h += "<p>Bu yapıyı kural tabanlı tarayıcı saptayabiliyor: başlığın yüzeyinde " +
      "denetlenebilir bir test uygulanır ve aynı metin her zaman aynı sonucu verir." +
      (hit && hit.rule ? " Tetiklenen kural: <b>" + esc(hit.rule) + "</b>." : "") + "</p>" +
      "<p>Kurallar kurumun <b>kendi sesini</b> alıntıdan ayırır: bir sıfat aktarılan " +
      "sözün içindeyse konuşana aittir, yayına değil.</p>";
  } else if (tier === "codable") {
    h += "<p>Bu yapı bir haberin özelliği olabilir, ama tek bir dizeden karara " +
      "bağlanamaz; metnin bütününü okumayı ve çoğu zaman başka haberlerle " +
      "karşılaştırmayı gerektirir. Sitede otomatik olarak işaretlenmez.</p>";
  } else {
    h += "<p>Bu kavram okurun, tüketicinin ya da karar vericinin davranışını anlatır; " +
      "bir haber metninin özelliği değildir. Kütüphanede bütünlük için yer alır, " +
      "makalelere işlenmez.</p>";
  }
  if (b.bound) h += '<p class="en">Sınır kuralı (özgün): “' + esc(b.bound) + "”</p>";
  h += "</div>";

  if (hit && hit.article) {
    var a = hit.article, pf = SRC[a.s];
    h += '<div class="mdl-s"><h4>Bu haberdeki kanıt</h4><div class="passage">' + hlTitle(a) +
      '<div class="src"><span class="dot" style="background:' + lean(pf ? pf.lean : null) +
      '"></span>' + esc(pf ? pf.n : a.s) + "<span>·</span>" + fmtDT(a.d) +
      "<span>·</span>yoğunluk " + a.v +
      (artUrl(a) ? '<span>·</span><a class="lnk" href="' + esc(artUrl(a)) +
        '" target="_blank" rel="noopener">özgün habere git</a>' : "") + "</div></div>";
    if (hit.terms && hit.terms.length) {
      h += '<p style="margin-top:11px">' + manifestation(key, hit.terms) + "</p>";
    }
    h += "</div>";
    h += '<div class="mdl-s"><h4>Kanıt gücü ve belirsizlik</h4>' +
      strengthBlock(hit.level || "orta", hit.why) +
      '<p style="margin-top:11px">Bu bir <b>olasılık değildir</b>. Türkçe haber ' +
      "başlıkları için insan tarafından etiketlenmiş bir doğrulama kümesi henüz yok, " +
      "dolayısıyla bu kurala ait bir hata oranı ya da kalibre edilmiş yüzde verilemez. " +
      "Gösterilen düzey yalnızca metnin kendisinden okunabilen üç şeyi özetler: ifade " +
      "kurumun kendi sesinde mi, birden çok bağımsız tetikleyici var mı, terim bu " +
      "bağlamda belirgin mi.</p>" +
      "<p>Bir kuralın tetiklenmesi <b>kanıt değil, bakılacak yer</b> gösterir. Metinden " +
      "gazetecinin niyeti ya da inancı çıkarılmaz; yalnızca gözlenebilir dil örüntüsü " +
      "betimlenir.</p></div>";
  }

  var ex = tier === "detected" ? corpusExample(key) : null;
  h += '<div class="mdl-s"><h4>Bu bu dönemdeki haberlerden gerçek örnek</h4>';
  if (ex && !(hit && hit.article && ex.a.i === hit.article.i)) {
    var pf2 = SRC[ex.a.s];
    h += '<div class="passage">' + hlTitle(ex.a) +
      '<div class="src"><span class="dot" style="background:' + lean(pf2 ? pf2.lean : null) +
      '"></span>' + esc(pf2 ? pf2.n : ex.a.s) + "<span>·</span>" + fmtDT(ex.a.d) +
      "<span>·</span>kanıt gücü " + esc(ex.lvl || "—") +
      (artUrl(ex.a) ? '<span>·</span><a class="lnk" href="' + esc(artUrl(ex.a)) +
        '" target="_blank" rel="noopener">özgün habere git</a>' : "") + "</div></div>";
  } else if (ex) {
    h += "<p>Yukarıdaki haber bu yapının bu dönemdeki haberlerde en güçlü örneğidir.</p>";
  } else {
    h += "<p>Bu yapı için " + WIN.range + " dönemindeki haberler arasında örnek yok" +
      (tier === "detected" ? " — kural bu pencerede hiç tetiklenmedi." :
        ". Otomatik saptanmadığı için bu dönemdeki haberlerden örnek eşleştirilmiyor.") +
      " Buraya uydurma bir örnek konmuyor.</p>";
  }
  h += "</div>";

  if (b.seed && b.seed.length) {
    h += '<div class="mdl-s"><h4>Kaynak dizinden örnek (İngilizce, sentetik)</h4>';
    b.seed.slice(0, 3).forEach(function (sd) {
      var V = { supported: ["örnek uyuyor", "g"], not_supported: ["örnek uymuyor", ""],
        insufficient_evidence: ["kanıt yetersiz", "b"] }[sd.verdict] || ["", ""];
      h += '<p style="margin-top:8px"><span class="tag ' + V[1] + '">' + esc(V[0]) +
        '</span> <span class="en" style="margin:0">“' + esc(sd.text) + "”</span></p>";
    });
    h += '<p style="margin-top:10px;font-size:var(--fs-s);color:var(--muted)">Bu cümleler ' +
      "yüklenen dizinin kendi <b>sentetik İngilizce</b> örnekleridir; Türk basınından " +
      "alınmamış ve bağımsız incelemeden geçmemiştir. Kavramın sınırını göstermek için " +
      "buradalar.</p></div>";
  }

  if (b.src) h += '<div class="mdl-s"><h4>Kaynak</h4><p><a class="lnk" href="' + esc(b.src) +
    '" target="_blank" rel="noopener">' + esc(b.src) + "</a>" +
    (b.seen ? ' <span style="color:var(--muted)">· erişim ' + esc(b.seen) + "</span>" : "") +
    "</p></div>";

  m.querySelector("#mdlB").innerHTML = h + bg7Concept(key);
  m.classList.add("on");
  m.querySelector(".mdl-box").scrollTop = 0;
  wireDevices(m.querySelector("#mdlB"));
}

/** How the device works in this particular wording. */
function manifestation(key, terms) {
  var t = (terms || []).map(function (x) { return "“" + esc(x) + "”"; }).join(", ");
  var M = {
    "ad-hominem": "İfade tartışılan iddiaya değil, adı geçen aktörün kendisine yönelir: okur olayı değerlendirmeden önce aktör hakkında bir hüküm almış olur.",
    "illusory-truth": "Niteleme tartışmaya açık bir iddia olarak değil, bilinen bir arka plan olgusu gibi kullanılır; tekrarlandıkça sınanması gereken bir önerme olmaktan çıkar.",
    "in-group-bias": "Kimlik etiketi argümanın yerine geçer: kişinin ne söylediği değil, hangi gruba ait sayıldığı üzerinden konumlandırılır.",
    "fear-appeal": "Olasılık belirtilmeden tehdit sözcüğü kullanılır; olayın ne kadar olası olduğu değil, ne kadar korkutucu olduğu öne çıkar.",
    "bandwagon-effect": "Ölçüsü verilmeyen bir bütünlük iddiası kurulur; kaç kişi olduğu sayılmadan “herkes” denir.",
    "halo-effect": "Karşılaştırma noktası verilmeden üstünlük iddia edilir; neyin neye göre üstün olduğu belirsiz kalır.",
    "responsibility-framing": "Fiil, hukuki süreç tamamlanmadan niyeti varsayar; okur sorumluluğu karara bağlanmadan önce atfeder.",
    "metaphorical-framing": "Mecaz olayı betimlemekle kalmaz, onu başka bir olay türü gibi yeniden kurar ve o türün çağrışımlarını olaya taşır.",
    "authority-bias": "Kaynak adlandırılmadan otorite çağrılır; iddianın kim tarafından ileri sürüldüğü denetlenemez hâle gelir.",
    "anchoring-bias": "Nicelik cümlenin başına çekilir ve sonrasındaki her şey o sayıya göre okunur; büyüklüğün bağlamı verilmez."
  };
  return (t ? t + " ifadesi bu başlıkta şöyle işliyor: " : "") +
    (M[key] || "İfade olayın sunumunu değiştirecek biçimde kullanılmıştır.");
}

/* Agreed elements, partial claims, and our own reading — kept visually apart,
   because conflating them is the failure mode of this whole genre. */

/* ================================================================ mount */
/* =====================================================================
   Çapraz Manşet 2.0 — reader layer
   Everything below sits on top of v1's engine. v1's pages are kept and
   wrapped (pgHomeV1, pgEventV1, pgEventsV1, pgMethodV1, pgSourceV1,
   pgAdminV1); the new pieces are the Ground News–style reading surfaces:
   story cards with a coverage bar, story pages, the Kör nokta feed, topics,
   Size özel, Haber dengem, search and the colour note.
   Personal state (follows, reading history, summary flags) lives only in
   this browser's localStorage, by design.
   ===================================================================== */

var TPX = {}; (D.TP || []).forEach(function (t) { TPX[t.k] = t; });
var V2 = D.meta.v2 || {};

/* ---------- local state (this browser only) ---------- */
function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
function follows() { var f = lsGet("cm2-follow", null); return f && f.t && f.s ? f : { t: [], s: [] }; }
function isFollowing(kind, k) { return follows()[kind].indexOf(k) >= 0; }
function toggleFollow(kind, k) {
  var f = follows(), i = f[kind].indexOf(k);
  if (i >= 0) f[kind].splice(i, 1); else f[kind].push(k);
  lsSet("cm2-follow", f); return i < 0;
}
function readLog() { var r = lsGet("cm2-read", null); return r && r.st && r.a ? r : { st: [], a: [] }; }
function logStory(id) {
  var r = readLog(); if (r.st.indexOf(id) < 0) { r.st.push(id); lsSet("cm2-read", r); }
}
function logArticle(id) {
  var r = readLog(), a = ART[id];
  if (r.a.indexOf(id) >= 0) return;
  r.a.push(id); if (a) (r.m = r.m || {})[id] = [a.s, a.v]; /* what "Haber dengem" counts, so it needs no headline file */
  lsSet("cm2-read", r);
}

/* ---------- shared bits ---------- */
var SIDE = { left: "Sol", mid: "Merkez", right: "Sağ", none: "Yerleşimsiz" };
function sideOf(slug) { return bloc(slug); }
/* An article's link. URLs load after the page is drawn (stagePrefetch); until then the link is a placeholder that the
   click handler below resolves, so an early click still opens the original story. b: the file that holds its URL. */
function artUrl(a) { return a.u != null ? a.u : "#/git?a=" + encodeURIComponent(a.i) + (a.q ? "&b=" + a.q : ""); }
function artUrlId(href, k) { return new URLSearchParams(String(href).split("?")[1] || "").get(k || "a"); }
document.addEventListener("click", function (ev) {
  var l = ev.target.closest && ev.target.closest('a[href^="#/git?a="]'); if (!l) return;
  ev.preventDefault(); ev.stopPropagation();
  var id = artUrlId(l.getAttribute("href")), w = window.open("", "_blank");
  if (l.hasAttribute("data-a")) logArticle(l.getAttribute("data-a"));  /* stopPropagation above skips the per-link reading log */
  stageUrlOf(id, artUrlId(l.getAttribute("href"), "b")).then(function (u) {
    if (u) { if (w) { w.opener = null; w.location = u; } else location.href = u; } else if (w) w.close();
  }, function (err) {  /* the URL packs did not load: close the empty tab and say so, never leave it blank */
    if (w) w.close();
    console.error("Çapraz Manşet: haber bağlantıları yüklenemedi", err);
    tipOn({ clientX: ev.clientX, clientY: ev.clientY }, "Haber bağlantısı şu anda yüklenemedi; sayfayı yenileyip yeniden deneyin.");
  });
}, true);
function srcName(s) { return SRC[s] ? SRC[s].n : (D.SN && D.SN[s]) || s; }
/* Names as links, for every chart, table and sentence: srcHref is "" for an outlet with no headlines (it has no page) and on the outlet's own page. */
function srcHref(s) { var h = "#/kurum?s=" + s; return STAT[s] && location.hash.split("&")[0] !== h ? h : ""; }
function nameA(h, t) { return h ? '<a class="lnk" href="' + h + '">' + esc(t) + "</a>" : esc(t); }
function srcA(s) { return nameA(srcHref(s), srcName(s)); }
function evA(e) { return nameA("#/olay?e=" + e.i, storyLabel(e)); }
/* Slug of an exact display name (names are unique), for cells that hold only the name. */
function srcOf(n) {
  if (!srcOf.m) { srcOf.m = {}; Object.keys(D.SN || {}).forEach(function (s) { srcOf.m[srcName(s)] = s; }); D.S.forEach(function (x) { srcOf.m[x.n] = x.s; }); }
  return srcOf.m[n];
}
function covOf(e) { return e.cov || [0, 0, 0]; }
function covPct(e) {
  var c = covOf(e), t = c[0] + c[1] + c[2] || 1;
  return [Math.round(100 * c[0] / t), Math.round(100 * c[1] / t), Math.round(100 * c[2] / t)];
}
function domLine(e) {
  var p = covPct(e), i = p.indexOf(Math.max.apply(null, p));
  var c = covOf(e), none = e.s.length - c[0] - c[1] - c[2];
  return "%" + p[i] + " " + ["Sol", "Merkez", "Sağ"][i] + " kapsama · " + e.s.length + " kurum" + (none > 0 ? " (" + none + " yerleşimsiz)" : "");
}
/* The bars show shares of the placed outlets only; "" when every outlet of the event has a placement. */
function covBase(e) {
  var c = covOf(e), t = c[0] + c[1] + c[2];
  return e.s.length <= t ? "" : t ? "yerleşimi bilinen " + t + " kurum içinde" : "kurumların yerleşimi bilinmiyor";
}
function covLabel(e) {
  var c = covOf(e), b = covBase(e);
  return "Kapsama: Sol " + orN(c[0]) + ", Merkez " + orN(c[1]) + ", Sağ " + orN(c[2]) + " kurum" + (b ? "; " + b : "");
}
/* The bar always carries numbers and words beside its colour, so colour is
   never the only carrier of meaning (see Yöntem › Renkler). */
function bbar(e, big) {
  var c = covOf(e), p = covPct(e), lab = ["Sol", "Merkez", "Sağ"], col = ["var(--left)", "var(--mid)", "var(--right)"];
  var h = '<div class="xbar' + (big ? " big" : "") + '" role="img" aria-label="' + covLabel(e) + '">';
  for (var i = 0; i < 3; i++) {
    if (!c[i]) continue;
    h += '<i style="flex:' + c[i] + ';background:' + col[i] + '" title="' + lab[i] + " · " + orN(c[i]) + ' kurum">' +
      (p[i] >= (big ? 12 : 19) ? "<span><b" + (big && i === 1 ? ' class="w"' : "") + ">" + (big || i !== 1 ? lab[i] : "Mrk") + " </b>%" + p[i] + "</span>" : "") + "</i>";
  }
  return h + "</div>";
}
function bsBadge(e, long) {
  if (!e.bs) return "";
  var side = e.bs === "left" ? "Sol" : "Sağ";
  return '<span class="xbs ' + e.bs + '">Kör nokta' + (long ? " · " + side + " az verdi" : ": " + side) + "</span>";
}
function tpChips(e, n) {
  return (e.tp || []).slice(0, n || 3).map(function (k) {
    return TPX[k] ? '<a class="xtp" href="#/konu?k=' + k + '">' + esc(TPX[k].n) + "</a>" : "";
  }).join("");
}
function storyDay(e) {
  if (e.x) return e.x.sd;
  var c = {}; e.a.forEach(function (i) { var d = ART[i].d.slice(0, 10); c[d] = (c[d] || 0) + 1; });
  return Object.keys(c).sort(function (x, y) { return c[y] - c[x] || y.localeCompare(x); })[0];
}


function cards(list, size) { return list.map(function (e) { return sCard(e, size); }).join(""); }

function followBtn(kind, k) {
  var on = isFollowing(kind, k);
  return '<button class="xfollow' + (on ? " on" : "") + '" data-fk="' + kind + '" data-fv="' + k +
    '" aria-pressed="' + on + '">' + (on ? "Takip ediliyor" : "+ Takip et") + "</button>";
}

/* ================================================================ HOME */
function briefDays() {
  var by = {}; D.E.forEach(function (e) { if (v3isIlanEvent(e)) return; var d = storyDay(e); (by[d] = by[d] || []).push(e); });
  return by;
}





/* ================================================================ FEED */
var FEEDVIEW = "cards", FEEDN = 60;
function pgEvents(q) {
  var tab = tabOf(secFor("/olaylar"), q);
  if (tab === "ilan") return pgIlan();
  var h = '<div class="wrap page">';
  if (tab === "liste") {
    FEEDF = feedFrom(q, feedWeek(D.E.filter(function (e) { return !v3isIlanEvent(e); }).map(function (e) { return evx(e).d1; }), DAYS[DAYS.length - 1]));
    FEEDVIEW = FEEDF.view; if (!bg7()) FEEDF.bg = "";
    h += '<div class="phead"><div class="eyebrow">Olaylar</div><h1>Aynı olayı kimler verdi</h1>' +
      '<p class="lede">' + WIN.range + ' arasında en az beş kurumun verdiği ' + D.nE.toLocaleString("tr") + " olay. Kartı açınca özet, bütün başlıklar ve ayrıntılı analiz gelir.</p></div>" +
      '<div class="ctl fctl"><input type="search" id="fq" aria-label="Olay, kurum ya da konu ara" placeholder="Olay, kurum, konu ara…" value="' + esc(FEEDF.q) + '">' +
      fSel("ftopic", "Bütün konular", v3topicList().slice().sort(function (a, b) { return a.n.localeCompare(b.n, "tr"); })
        .map(function (t) { return [t.k, t.n + " (" + orN(t.e.length) + ")"]; }), "Konu") +
      '<button type="button" class="chip" id="fbtn" aria-expanded="false" aria-controls="fpanel">Süzgeçler</button>' +
      '<span class="fctl-b"></span>' +
      fSel("fsort", null, [["s", "En çok kurumun verdiği"], ["l", "En yeni"], ["o", "En eski"], ["n", "En çok haber"],
        ["p", "En ayrışan (yoğunluk aralığı)"], ["m", "En yüklü (ortalama yoğunluk)"]]) +
      '<span class="fctl-v" role="group" aria-label="Görünüm">' +
      ["cards:Kartlar", "spectrum:Şerit", "table:Tablo"].map(function (x) {
        var p = x.split(":"); return '<button type="button" class="chip" data-fv2="' + p[0] + '" aria-pressed="' +
          (FEEDVIEW === p[0]) + '">' + p[1] + "</button>"; }).join("") + "</span></div>" + feedFilters() +
      '<div class="ctl xfcount"><span id="fcount" class="mono" role="status"></span><span id="fchips"></span></div><h2 class="visually-hidden">Olay listesi</h2><div id="flist"></div>';
  }
  if (tab === "kor") h += blindspotPage() + v5BlindTable();
  return h + "</div>";
}
function moreBtn(id, total, shown, noun) {
  return total > shown ? '<button type="button" class="chip xmore" id="' + id + '">' + Math.min(60, total - shown) + " " + noun + " daha göster (" + orN(total - shown) + " kaldı)</button>" : "";
}
function renderFeed() {
  var box = $("#flist"); if (!box) return;
  readFeedF();
  var F = FEEDF, hit = matchWords(F.q), k = F.sort;
  var list = D.E.filter(function (e) {
    if (v3isIlanEvent(e)) return false;
    var x = evx(e);
    if (F.topic && e.tp.indexOf(F.topic) < 0) return false;
    if (F.from && x.d1 < F.from) return false;
    if (F.to && x.d0 > F.to) return false;
    if (F.sec && x.sec !== F.sec) return false;
    if (F.key && !x.keys[F.key]) return false;
    if (e.s.length < F.min) return false;
    if (F.side === "bs" ? !e.bs : F.side && x.side !== F.side) return false;
    if (F.src && e.s.indexOf(F.src) < 0) return false;
    if (e.m < F.vmin) return false;
    if (F.bg) { var bx = bg7ev(e.i); if (!bx || bx.status !== "review_complete") return false;
      if (F.bg !== "rev" && !bg7Live(bx).some(function (f) { return bg7k(f.id) === F.bg; })) return false; }
    return !F.q.trim() || hit(trFold(e.t + " " + e.sum + " " + e.s.map(srcName).join(" ") + " " +
      e.tp.map(function (x) { return TPX[x] ? TPX[x].n : x; }).join(" ")));
  }).sort(function (a, b) {
    if (k === "l") return b.l.localeCompare(a.l);
    if (k === "o") return a.f.localeCompare(b.f);
    if (k === "n") return b.n - a.n;
    if (k === "p") return b.p - a.p;
    if (k === "m") return b.m - a.m;
    return b.s.length - a.s.length || b.l.localeCompare(a.l);
  });
  var sig = JSON.stringify(F);
  var c = $("#fcount"); if (c) c.textContent = list.length.toLocaleString("tr") + " olay";
  if (renderFeed._q !== sig) { FEEDN = 60; renderFeed._q = sig; }
  var act = feedChips();
  if (!list.length) {
    box.innerHTML = act.length ? '<p class="xempty">Bu süzgeçlerle eşleşen olay yok: <b>' + act.map(function (x) { return esc(x[1]); }).join(", ") +
      '</b>.</p><button type="button" class="chip" data-fx>Süzgeçleri temizle</button>' : '<p class="xempty">Gösterilecek olay yok.</p>';
    return;
  }
  stageDo(box, function () { /* the table and the strips read headlines, the cards do not */
    box.innerHTML = FEEDVIEW === "table" ? evTable(list.slice(0, FEEDN)) : FEEDVIEW === "spectrum" ?
      '<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px">' +
      list.slice(0, FEEDN).map(spectrumCard).join("") + "</div>" : '<div class="xcards">' + cards(list.slice(0, FEEDN)) + "</div>";
    box.innerHTML += moreBtn("fmore", list.length, FEEDN, "olay");
    var fm = $("#fmore"); if (fm) fm.onclick = function () { FEEDN += 60; renderFeed(); };
    wireGo(box);
  });
}

/* ---------- Olaylar süzgeçleri ----------
   Per-event facts the filters need, computed once: the days it spans, its main section
   (the section most of its headlines carry), the framing keys any of its headlines carry,
   and which side covered it more once each side is divided by its active outlets
   (e.ns, the blind-spot normalisation): ≥ 60 % left share is "left", ≤ 40 % is "right". */
/* The address holds these (feedFrom/feedRoute in v7/logic.js); a page visit reads them back, feedSync writes them after each change. */
var FEEDF; /* set in v7/core.js */
function feedNow() { return feedRoute(Object.assign({}, FEEDF, { view: FEEDVIEW })); }
function feedSync() { renderFeed(); setRoute(feedNow()); }
var EVX = {};
function evx(e) {
  if (EVX[e.i]) return EVX[e.i];
  var sec = {}, keys = {};
  if (e.x) { sec[e.x.sec] = 1; e.x.keys.forEach(function (k) { keys[k] = 1; }); }
  else e.a.forEach(function (i) { var a = ART[i]; if (!a) return; sec[a.c] = (sec[a.c] || 0) + 1;
    a.k.forEach(function (k) { keys[k] = (keys[k] || 0) + 1; }); });
  var top = Object.keys(sec).sort(function (x, y) { return sec[y] - sec[x]; })[0] || "";
  var ns = e.ns ? e.ns[0] : null;
  return (EVX[e.i] = { d0: e.f.slice(0, 10), d1: e.l.slice(0, 10), sec: top, keys: keys,
    side: ns == null ? "" : ns >= 60 ? "left" : ns <= 40 ? "right" : "mid" });
}
function fSel(id, all, opts, label) {
  var v = FEEDF[id.slice(1)];
  return '<select id="' + id + '" aria-label="' + esc(label || all || "Sırala") + '">' + (all ? '<option value="">' + esc(all) + "</option>" : "") +
    opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>";
}
var FEEDIDS = ["#fq", "#ftopic", "#fsort", "#ffrom", "#fto", "#fsec", "#fkey", "#fmin", "#fside", "#fsrc", "#fvmin", "#fbg"];
function feedFilters() {
  var used = {}, secs = {}, keys = {};
  D.E.forEach(function (e) { if (v3isIlanEvent(e)) return; var x = evx(e);
    e.s.forEach(function (s) { used[s] = (used[s] || 0) + 1; }); secs[x.sec] = (secs[x.sec] || 0) + 1;
    Object.keys(x.keys).forEach(function (k) { keys[k] = (keys[k] || 0) + 1; }); });
  var d0 = DAYS[0], d1 = DAYS[DAYS.length - 1];
  var back = function (n) { var d = new Date(d1 + "T00:00Z"); d.setUTCDate(d.getUTCDate() - n + 1); return d.toISOString().slice(0, 10); };
  return '<div class="xfilters" id="fpanel" role="group" aria-label="Süzgeçler" hidden><div class="xfgrid">' +
    '<div class="xf"><span class="xfl">Tarih</span><div class="xfr">' +
      '<input type="date" id="ffrom" aria-label="Başlangıç günü" min="' + d0 + '" max="' + d1 + '" value="' + FEEDF.from + '">' +
      '<span aria-hidden="true">–</span><input type="date" id="fto" aria-label="Bitiş günü" min="' + d0 + '" max="' + d1 + '" value="' + FEEDF.to + '"></div>' +
      '<div class="xfr">' + [["7", "Son 7 gün"], ["30", "Son 30 gün"], ["", "Tüm dönem"]].map(function (r) {
        return '<button class="chip" data-frange="' + (r[0] ? back(+r[0]) : "") + '">' + r[1] + "</button>"; }).join("") + "</div></div>" +
    '<div class="xf"><span class="xfl">Haber türü</span>' + fSel("fsec", "Bütün türler", Object.keys(secs).filter(Boolean)
      .sort(function (a, b) { return secs[b] - secs[a]; }).map(function (k) { return [k, (SECT[k] || k) + " (" + orN(secs[k]) + ")"]; }), "Haber türü") + "</div>" +
    '<div class="xf"><span class="xfl">Yanlılık türü</span>' + fSel("fkey", "Bütün yapılar", Object.keys(keys)
      .sort(function (a, b) { return keys[b] - keys[a]; }).map(function (k) { return [k, (BIA[k] ? BIA[k].tr : k) + " (" + orN(keys[k]) + ")"]; }), "Yanlılık türü") + "</div>" +
    '<div class="xf"><span class="xfl">Kapsama</span>' + fSel("fmin", null, [[5, "En az 5 kurum (hepsi)"], [8, "En az 8 kurum"], [10, "En az 10 kurum"], [14, "En az 14 kurum"]], "En az kurum") + "</div>" +
    '<div class="xf"><span class="xfl">Taraf</span>' + fSel("fside", "Bütün olaylar", [["left", "Solda daha çok verilen"], ["mid", "Dengeli verilen"],
      ["right", "Sağda daha çok verilen"], ["bs", "Yalnızca kör noktalar"]], "Taraf") + "</div>" +
    '<div class="xf"><span class="xfl">Kurum</span>' + fSel("fsrc", "Bütün kurumlar", Object.keys(used)
      .sort(function (a, b) { return srcName(a).localeCompare(srcName(b), "tr"); }).map(function (s) { return [s, srcName(s) + " (" + orN(used[s]) + ")"]; }), "Kurum") + "</div>" +
    '<div class="xf"><span class="xfl">Yoğunluk</span>' + fSel("fvmin", null, [[0, "Bütün yoğunluklar"], [10, "Ortalama ≥ 10"], [15, "Ortalama ≥ 15"], [25, "Ortalama ≥ 25"]], "En düşük ortalama yoğunluk") + "</div>" +
    (bg7() ? '<div class="xf"><span class="xfl">Bilişsel inceleme</span>' + fSel("fbg", "Bütün olaylar", [["rev", "İncelenen olaylar (" + bg7().summary.completed + ")"]].concat(
      Object.keys(bg7Stats()).filter(function (k) { return bg7Stats()[k].unc + bg7Stats()[k].sup; })
        .sort(function (a, b) { return bg7Stats()[b].unc - bg7Stats()[a].unc; })
        .map(function (k) { return [k, "YZ: " + bg7Stats()[k].name + " (" + orN(bg7Stats()[k].unc + bg7Stats()[k].sup) + ")"]; })), "Bilişsel inceleme") + "</div>" : "") +
    '</div><p class="xsmall">Taraf, her tarafın verdiği kurum sayısı kendi etkin kurum sayısına bölündükten sonra ' +
    'hesaplanır (kör nokta kuralıyla aynı): sol payı %60 ve üstü “solda daha çok”, %40 ve altı “sağda daha çok”. ' +
    'Haber türü olaydaki başlıkların çoğunun bölümü; yanlılık türü, olaydaki en az bir başlıkta görülen yapı.</p></div>';
}
function readFeedF() {
  var prev = FEEDF, v = function (id, d) { var n = $(id); return n ? n.value : d; };
  FEEDF = { q: v("#fq", FEEDF.q), topic: v("#ftopic", FEEDF.topic), sort: v("#fsort", FEEDF.sort) || "s",
    from: v("#ffrom", FEEDF.from), to: v("#fto", FEEDF.to), sec: v("#fsec", FEEDF.sec), key: v("#fkey", FEEDF.key),
    min: +v("#fmin", FEEDF.min) || 5, side: v("#fside", FEEDF.side), src: v("#fsrc", FEEDF.src), vmin: +v("#fvmin", FEEDF.vmin) || 0,
    bg: v("#fbg", FEEDF.bg) };
  if (FEEDF.from && FEEDF.to && FEEDF.from > FEEDF.to) { var t = FEEDF.from; FEEDF.from = FEEDF.to; FEEDF.to = t; }
  feedKeepWeek(FEEDF, prev);
  var f = $("#ffrom"); if (f && f.value !== FEEDF.from) f.value = FEEDF.from; /* the default week gave way to a search */
}
/* Every active filter as [FEEDF keys, label]; input ids are "f" + key. */
function feedActive() {
  var F = FEEDF, c = [];
  var day = function (d) { return fmtD(d + "T00:00"); };
  if (F.q.trim()) c.push(["q", "“" + F.q.trim() + "”"]);
  if (F.topic) c.push(["topic", TPX[F.topic] ? TPX[F.topic].n : F.topic]);
  if (F.from || F.to) c.push(["from to", (F.from ? day(F.from) : "başından") + " – " + (F.to ? day(F.to) : "bugüne")]);
  if (F.sec) c.push(["sec", SECT[F.sec] || F.sec]);
  if (F.key) c.push(["key", BIA[F.key] ? BIA[F.key].tr : F.key]);
  if (F.min > 5) c.push(["min", "≥ " + F.min + " kurum"]);
  if (F.side) c.push(["side", { left: "solda daha çok", mid: "dengeli", right: "sağda daha çok", bs: "kör nokta" }[F.side]]);
  if (F.src) c.push(["src", srcName(F.src)]);
  if (F.vmin) c.push(["vmin", "yoğunluk ≥ " + F.vmin]);
  if (F.bg) c.push(["bg", F.bg === "rev" ? "bilişsel inceleme yapılan" : "YZ: " + (bg7Stats()[F.bg] || {}).name]);
  return c;
}
function feedChips() {
  var act = feedActive(), n = act.filter(function (x) { return x[0] !== "q" && x[0] !== "topic"; }).length;
  $("#fbtn").innerHTML = "Süzgeçler" + (n ? ' <b class="num">' + n + '</b><span class="visually-hidden"> etkin</span>' : "");
  $("#fchips").innerHTML = act.length ? act.map(function (x) {
    return '<button type="button" class="chip xfchip" data-fx="' + x[0] + '" aria-label="Süzgeci kaldır: ' + esc(x[1]) + '"><span>' + esc(x[1]) + '</span><span aria-hidden="true">×</span></button>'; }).join("") +
    '<button type="button" class="chip" data-fx>' + (FEEDF.week && act.length === 1 ? "Bütün dönem" : "Tümünü temizle") + "</button>" + shareBtn(feedNow()) : "";
  return act;
}
/* A chip clears its own keys, an empty data-fx clears them all. Focus: the chip that took its place, else the filter button. */
function feedClear(b) {
  var keys = b.getAttribute("data-fx"), at = [].indexOf.call(document.querySelectorAll("#fchips .xfchip"), b);
  if (!keys || keys === "from to") FEEDF.week = false;
  (keys || "q topic from to sec key min side src vmin bg").split(" ").forEach(function (k) {
    var n = $("#f" + k), v = { min: 5, vmin: 0 }[k] || ""; FEEDF[k] = v; if (n) n.value = k === "vmin" ? "0" : v; });
  feedSync();
  var left = document.querySelectorAll("#fchips .xfchip");
  (keys && left[Math.min(at, left.length - 1)] || $("#fbtn")).focus();
}

/* ---------- Kör noktalar ---------- */
function blindspotPage() {
  var all = D.E.filter(function (e) { return e.bs && !v3isIlanEvent(e); });
  return '<div class="phead"><div class="eyebrow">Kör noktalar</div>' +
    "<h1>Yelpazenin bir tarafının az verdiği olaylar</h1>" +
    '<p class="lede">' + orN(D.nE) + " olaydan <b>" + orN(all.length) + "</b> tanesi kör nokta kuralına uyuyor. Kör nokta bir suçlama değildir: " +
    "bir olayın bir tarafta az görünmesi editoryal tercihten, akış eksikliğinden ya da olayın bölgesel olmasından doğabilir. " +
    '<a class="lnk" href="#/yontem?s=olay">Kuralın tamamı →</a></p></div>' + findingBlock(orFindBlind());
}
function topicsIndex() {
  var t = v3topicList().slice().sort(function (a, b) { return b.e.length - a.e.length; });
  return '<div class="phead"><div class="eyebrow">Konular</div><h1>Olayları konuya göre izleyin</h1>' +
    '<p class="lede">' + t.length + " konu. Takip ettiğiniz konular Size özel akışınızı oluşturur; " +
    "takip listesi yalnızca bu tarayıcıda saklanır.</p></div>" +
    '<div class="xtopics">' + t.map(function (x) {
      var fake = { cov: x.cov, s: { length: x.cov[0] + x.cov[1] + x.cov[2] } };
      return '<div class="xtopic"><div class="xtopic-h"><a href="#/konu?k=' + x.k + '"><b>' + esc(x.n) +
        "</b></a>" + followBtn("t", x.k) + "</div>" +
        '<div class="xsmall">' + orN(x.e.length) + " olay · " + x.top.slice(0, 3).map(srcName).join(", ") + "</div>" +
        bbar(fake) + "</div>";
    }).join("") + "</div>";
}
function pgTopic(q) {
  var t = TPX[q.k];
  if (!t) return '<div class="wrap page"><div class="phead"><h1>Konu bulunamadı</h1>' +
    '<p class="lede"><a class="lnk" href="#/olaylar?t=liste&f=konu">Konulara dön</a></p></div></div>';
  var es = t.e.map(function (i) { return EV[i]; }).sort(function (a, b) { return b.s.length - a.s.length; });
  var bs = es.filter(function (e) { return e.bs; });
  var fake = { cov: t.cov, s: { length: t.cov[0] + t.cov[1] + t.cov[2] } };
  var tot = t.cov[0] + t.cov[1] + t.cov[2] || 1;
  var co = {}; es.forEach(function (e) { e.tp.forEach(function (k) { if (k !== t.k) co[k] = (co[k] || 0) + 1; }); });
  var srcCount = {}; es.forEach(function (e) { e.s.forEach(function (s) { srcCount[s] = (srcCount[s] || 0) + 1; }); });
  var h = '<div class="wrap page"><div class="phead"><div class="eyebrow">Konu</div>' +
    '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><h1>' + esc(t.n) + "</h1>" + followBtn("t", t.k) + "</div>" +
    '<p class="lede">' + orN(es.length) + " olay, " + orN(es.reduce(function (s, e) { return s + e.n; }, 0)) +
    " haber. Bu konudaki kapsamanın yelpazedeki dağılımı: Sol " + orPc(t.cov[0] / tot) +
    ", Merkez " + orPc(t.cov[1] / tot) + ", Sağ " + orPc(t.cov[2] / tot) +
    " (kurum-olay sayısı üzerinden).</p></div>" + bbar(fake, true) +
    '<div class="xgrid" style="margin-top:22px"><div class="xmain"><div class="xsec-h"><h2>Bu konudaki olaylar</h2></div>' +
    '<div class="xcards">' + cards(es.slice(0, 90)) + "</div>" +
    (es.length > 90 ? '<p class="xsmall" style="margin-top:12px">En çok kurumun verdiği 90 olay gösteriliyor; tamamı için ' +
      '<a class="lnk" href="#/olaylar?t=liste">Olaylar</a> sayfasında bu konuyu seçin.</p>' : "") + "</div>" +
    '<aside class="xaside"><div class="xside-card"><div class="eyebrow">En çok veren kurumlar</div><ol class="xrank">' +
    Object.keys(srcCount).sort(function (a, b) { return srcCount[b] - srcCount[a]; }).slice(0, 8).map(function (s) {
      return '<li><a href="#/kurum?s=' + s + '">' + esc(srcName(s)) + '</a><span class="xlean ' + sideOf(s) + '">' +
        SIDE[sideOf(s)] + '</span><b class="num">' + srcCount[s] + "</b></li>"; }).join("") + "</ol></div>" +
    (bs.length ? '<div class="xside-card"><div class="eyebrow">Bu konunun kör noktaları</div>' + cards(bs, "compact") + "</div>" : "") +
    (Object.keys(co).length ? '<div class="xside-card"><div class="eyebrow">İlgili konular</div><div class="xchips">' +
      Object.keys(co).sort(function (a, b) { return co[b] - co[a]; }).slice(0, 8).map(function (k) {
        return TPX[k] ? '<a class="xtp" href="#/konu?k=' + k + '">' + esc(TPX[k].n) + "</a>" : ""; }).join("") +
      "</div></div>" : "") + "</aside></div></div>";
  return h;
}

/* ================================================================ STORY */
var OWNTYPE = {
  ahaber: ["Holding", "Turkuvaz Medya"], sabah: ["Holding", "Turkuvaz Medya"], takvim: ["Holding", "Turkuvaz Medya"],
  hurriyet: ["Holding", "Demirören"], milliyet: ["Holding", "Demirören"], cnnturk: ["Holding", "Demirören"],
  haberturk: ["Holding", "Ciner"], ntv: ["Holding", "Doğuş"], yenisafak: ["Holding", "Albayrak"],
  turkiyegz: ["Holding", "İhlas"], trthaber: ["Kamu", "TRT"], cumhuriyet: ["Vakıf", "Cumhuriyet Vakfı"],
  birgun: ["Kooperatif", "BirGün"], halktv: ["Bağımsız", "Halk TV"], sozcu: ["Bağımsız", "Sözcü"],
  gercekgundem: ["Bağımsız", "Gerçek Gündem"], diken: ["Bağımsız", "Diken"], t24: ["Bağımsız", "T24"],
  karar: ["Bağımsız", "Karar"], haber7: ["Bağımsız", "Haber7"], yenicag: ["Bağımsız", "Yeni Çağ"],
  tv100: ["Bağımsız", "TV100"], aydinlik: ["Parti/hareket çevresi", "Vatan Partisi çevresi"],
  milligazete: ["Parti/hareket çevresi", "Millî Görüş çevresi"], akit: ["Diğer", "Anadolu Basın Birliği"]
};
function ownOf(s) { return OWNTYPE[s] || ["Belirsiz", SRC[s] && SRC[s].own ? SRC[s].own.grp : "—"]; }
function mixBar(counts, colors) {
  var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
  var tot = keys.reduce(function (t, k) { return t + counts[k]; }, 0) || 1;
  return '<div class="xmix">' + keys.map(function (k, i) {
    return '<i style="flex:' + counts[k] + ";background:" + colors[i % colors.length] + '" title="' + esc(k) + " · " + counts[k] + '"></i>';
  }).join("") + '</div><div class="xmixleg">' + keys.map(function (k, i) {
    return '<span><em style="background:' + colors[i % colors.length] + '"></em>' + esc(k) + " <b class=\"num\">" +
      counts[k] + "</b> <span class=\"xsmall\">%" + Math.round(100 * counts[k] / tot) + "</span></span>";
  }).join("") + "</div>";
}
var OWNCOL = ["var(--ink2)", "var(--muted)", "var(--line2)", "#9a8f7a", "#7f8fa6", "#b7a99a", "#a3b1a1", "#c9c2d6"];

var ARTSIDE = "all", ARTSORT = "lean";
/* Ledes load on demand (one week's for an event page, all of them for the search page) and then show under each headline. */
var LEDES5 = new Map();
function ledeFiles(week) { return stageNames(week ? new RegExp("^wl-" + week + "$") : /^[wr]l-/); }
function ledeButton5(week, label) {
  var left = stageLeft(ledeFiles(week)), size = stageSize(left);
  return left.length ? '<button class="chip" type="button" data-ledes5="' + (week || "") + '" style="margin:6px 0 10px">' + label + (size && " · " + size) + "</button>" + (week ? "" : saverNote()) : "";
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-ledes5]");
  if (!b) return;
  b.disabled = true; b.textContent = "Spotlar yükleniyor…";
  stageLoad(ledeFiles(b.getAttribute("data-ledes5"))).then(function () { if (document.body.contains(b)) route(); },
    function () { b.disabled = false; b.textContent = "Spotlar yüklenemedi, yeniden deneyin"; });
});
function artRows(e) {
  var all = e.a.map(function (i) { return ART[i]; }), arts = all.filter(function (a) {
    return ARTSIDE === "all" || sideOf(a.s) === ARTSIDE; });
  arts.sort(function (x, y) {
    if (ARTSORT === "lean") {
      var lx = SRC[x.s] && SRC[x.s].lean != null ? SRC[x.s].lean : null, ly = SRC[y.s] && SRC[y.s].lean != null ? SRC[y.s].lean : null;
      if (lx == null || ly == null) { if (lx != null) return -1; if (ly != null) return 1; return x.d.localeCompare(y.d); }
      return lx - ly || x.d.localeCompare(y.d);
    }
    if (ARTSORT === "load") return y.v - x.v;
    return x.d.localeCompare(y.d);
  });
  var read = readLog().a;
  var row = function (a, g) {
    var sd = sideOf(a.s), o = ownOf(a.s), rep = e.rep && e.rep[a.i];
    if (g.arts.indexOf(ART[rep]) >= 0) rep = null;
    return '<div class="xart"><div class="xart-h"><a class="xsrc" href="#/kurum?s=' + a.s + '">' + esc(srcName(a.s)) + "</a>" +
      '<span class="xlean ' + sd + '">' + SIDE[sd] + (SRC[a.s] && SRC[a.s].lean != null ? " · " + SRC[a.s].lean : "") + "</span>" +
      '<span class="xsmall">' + esc(o[1]) + "</span>" +
      '<span class="xsmall mono" style="margin-left:auto">' + fmtDT(a.d) + "</span></div>" +
      '<a class="xart-t" href="' + esc(artUrl(a)) + '" target="_blank" rel="noopener" data-a="' + a.i + '">' + esc(a.t) + "</a>" +
      (LEDES5.get(a.i) ? '<p class="xsmall" style="margin:4px 0 0">' + esc(LEDES5.get(a.i)) + "</p>" : "") +
      '<div class="xart-f"><span class="tag' + (a.v >= 45 ? " b" : "") + '">' + esc(bandOf(a.v).tr) + " · " + a.v + "</span>" +
      (a.lv != null ? '<span class="tag" title="Aynı kurallarla spotun puanı">spot · ' + a.lv + "</span>" : "") +
      (rep ? '<span class="tag">' + esc(srcName(ART[rep].s)) + " başlığının neredeyse aynısı</span>" : "") + v3noticeTag(a) +
      (g.n > 1 && g.arts.length === 1 ? '<span class="tag">' + (g.n - 1) + " kurum daha aynı başlığı kullandı</span>" : "") +
      (read.indexOf(a.i) >= 0 ? '<span class="tag g">okundu</span>' : "") + "</div></div>";
  };
  var groups = headGroups(arts, all);
  return (groups.some(function (g) { return g.arts.length > 1; }) ? '<p class="xsmall" style="margin:0 0 10px">Kelimeleri aynı olan başlıklar birlikte gösterilir; tırnağa alınan söz farklıysa ayrı kalır. Aynı başlık, kimin kimden aldığını göstermez.</p>' : "") +
    groups.map(function (g) {
      if (g.arts.length === 1) return row(g.arts[0], g);
      var outs = g.arts.map(function (a) { return a.s; }).filter(function (s, i, x) { return x.indexOf(s) === i; });
      return '<details class="xart xart-g"><summary><span class="xart-t">' + esc(g.arts[0].t) + '</span><span class="xart-gn"><b>' + g.n + " kurum aynı başlığı kullandı</b>" +
        (ARTSIDE !== "all" ? " · bu sekmede " + g.arts.length + " başlık" : g.arts.length > g.n ? " · " + g.arts.length + " başlık" : "") + "</span>" +
        '<span class="xart-gs">' + outs.map(function (s) { return '<span><i class="v7-ld ' + bloc(s) + '"></i>' + esc(srcName(s)) + "</span>"; }).join(" ") + "</span></summary>" +
        g.arts.map(function (a) { return row(a, g); }).join("") + "</details>";
    }).join("") || '<p class="xempty">Bu tarafta haber yok.</p>';
}
/* ================================================================ BENİM */
function forYou() {
  var f = follows();
  return D.E.filter(function (e) {
    return e.tp.some(function (k) { return f.t.indexOf(k) >= 0; }) || e.s.some(function (s) { return f.s.indexOf(s) >= 0; });
  }).sort(function (a, b) { return b.l.localeCompare(a.l) || b.s.length - a.s.length; });
}
function dietCounts(r) {
  var c = { left: 0, mid: 0, right: 0, none: 0 }, src = {}, own = {}, bs = 0, load = [];
  /* outlet and score of each clicked headline: from the log; older logs hold ids only, so those are looked up once and saved */
  var m = r.m = r.m || {}, old = r.a.filter(function (i) { return !(i in m); });
  if (old.some(function (i) { return !ART[i]; })) [/^w-/, /^r-/].forEach(function (re) { var left = stageLeft(stageNames(re)); if (left.length) throw new StageMiss(left); });
  old.forEach(function (i) { m[i] = ART[i] ? [ART[i].s, ART[i].v] : 0; });
  if (old.length) lsSet("cm2-read", r);
  var arts = r.a.filter(function (i) { return m[i]; }).map(function (i) { return { s: m[i][0], v: m[i][1] }; });
  arts.forEach(function (a) {
    var sd = sideOf(a.s); c[sd]++; src[a.s] = (src[a.s] || 0) + 1;
    var o = ownOf(a.s)[0]; own[o] = (own[o] || 0) + 1; load.push(a.v);
  });
  r.st.forEach(function (i) { if (EV[i] && EV[i].bs) bs++; });
  return { c: c, src: src, own: own, n: arts.length, bs: bs, st: r.st.length,
    load: load.length ? load.reduce(function (t, v) { return t + v; }, 0) / load.length : null };
}
function dietBar(dc) {
  var fake = { cov: [dc.c.left, dc.c.mid, dc.c.right], s: { length: dc.n - dc.c.none } };
  return dc.n ? bbar(fake) : '<p class="xsmall">Henüz bir haber başlığına tıklamadınız; dağılım haber tıklamalarından hesaplanır.</p>';
}
function mineCount() { var f = follows(); return f.t.length + " konu ve " + f.s.length + " kurum takip ediyorsunuz."; }
function mineNote() {
  var f = follows(), n = forYou().length;
  if (n) return mineCount() + ' <button type="button" class="chip" id="mshow">' + orN(n) + " olayı göster</button>";
  return (f.t.length + f.s.length ? "Takip ettiklerinizden olay yok." : "Henüz bir şey takip etmiyorsunuz.") + " Aşağıdaki konulardan seçin ya da bir kurum sayfasında “Takip et”e basın.";
}
function pgMine(q) {
  var tab = tabOf(secFor("/benim"), q);
  var h = '<div class="wrap page">';
  var f = follows();
  if (tab === "akis") {
    var list = forYou();
    h += '<div class="phead"><div class="eyebrow">Size özel</div><h1>Takip ettiklerinizden olaylar</h1>' +
      '<p class="lede"><span id="mcount">' + mineCount() + "</span> Liste bu tarayıcıda " +
      "tutulur; hesap yok, sunucuya bir şey gönderilmez.</p></div>";
    h += list.length ? '<div class="xcards">' + cards(list.slice(0, 60)) + "</div>" + moreBtn("mmore", list.length, 60, "olay") :
      '<div class="note" id="mnote" role="status">' + mineNote() + "</div>" + topicsIndex().replace(/<div class="phead">[\s\S]*?<\/p><\/div>/, "");
  }
  if (tab === "denge") {
    var r = readLog(), dc = dietCounts(r);
    var act = V2.active || {}, totAct = (act.left || 0) + (act.mid || 0) + (act.right || 0) || 1;
    h += '<div class="phead"><div class="eyebrow">Haber dengem</div><h1>Haberleri nereden okuyorsunuz</h1>' +
      '<p class="lede">Bu sitede açtığınız olaylardan ve tıkladığınız başlıklardan hesaplanır. Veri yalnızca bu ' +
      "tarayıcının yerel deposundadır; silmek için aşağıdaki düğme yeter.</p></div>";
    h += '<div class="grid g3">' + kpi(dc.st, "açılan olay") + kpi(dc.n, "tıklanan başlık") +
      kpi(dec(dc.load), "okunan başlıkların ortalama yoğunluğu") + "</div>";
    h += '<section class="sec"><h2>Yelpazedeki dağılım</h2><p class="sub">Tıkladığınız başlıkların kurumlarına göre. ' +
      "Karşılaştırma için: bu dönemde etkin kurumların %" + Math.round(100 * (act.left || 0) / totAct) + "'i solda, %" +
      Math.round(100 * (act.mid || 0) / totAct) + "'i merkezde, %" + Math.round(100 * (act.right || 0) / totAct) +
      "'i sağda.</p>" + dietBar(dc) + "</section>";
    if (dc.n) {
      h += '<section class="sec"><h2>Sahiplik</h2>' + mixBar(dc.own, OWNCOL) + "</section>";
      h += '<section class="sec"><h2>En çok okuduğunuz kurumlar</h2><ol class="xrank">' +
        Object.keys(dc.src).sort(function (a, b) { return dc.src[b] - dc.src[a]; }).slice(0, 10).map(function (s) {
          return '<li><a href="#/kurum?s=' + s + '">' + esc(srcName(s)) + '</a><span class="xlean ' + sideOf(s) + '">' +
            SIDE[sideOf(s)] + '</span><b class="num">' + dc.src[s] + "</b></li>"; }).join("") + "</ol></section>";
    }
    h += '<section class="sec"><h2>Kör noktalar</h2><p>Açtığınız ' + dc.st + " olaydan <b>" + dc.bs +
      "</b> tanesi kör nokta. " + {
      few: "Okumanızın bir tarafa ağırlık verip vermediğini söylemek için sol ve sağdaki kurumlardan en az " + DIET_MIN + " başlık gerekiyor; şu ana kadar " + (dc.c.left + dc.c.right) + ".",
      left: "Okumanız sola ağırlıklı; sağın daha çok verdiği olaylara göz atmak için " + '<a class="lnk" href="#/olaylar?t=kor&y=left">solun az verdikleri</a>.',
      right: "Okumanız sağa ağırlıklı; solun daha çok verdiği olaylar için " + '<a class="lnk" href="#/olaylar?t=kor&y=right">sağın az verdikleri</a>.',
      even: "Okumanız iki taraf arasında görece dengeli."
    }[dietLean(dc.c.left, dc.c.right)] + "</p></section>";
    h += '<button class="chip" id="clearread">Okuma geçmişini sil</button>';
  }
  if (tab === "takip") {
    h += '<div class="phead"><div class="eyebrow">Takip</div><h1>Takip ettikleriniz</h1></div>';
    h += '<section class="sec"><h2>Konular</h2>' + (f.t.length ? '<div class="xtopics">' + f.t.map(function (k) {
      return TPX[k] ? '<div class="xtopic"><div class="xtopic-h"><a href="#/konu?k=' + k + '"><b>' + esc(TPX[k].n) +
        "</b></a>" + followBtn("t", k) + "</div></div>" : ""; }).join("") + "</div>" :
      '<p class="xsmall">Konu yok. <a class="lnk" href="#/olaylar?t=liste&f=konu">Konulara göz atın</a>.</p>') + "</section>";
    h += '<section class="sec"><h2>Kurumlar</h2>' + (f.s.length ? '<div class="xtopics">' + f.s.map(function (s) {
      return '<div class="xtopic"><div class="xtopic-h"><a href="#/kurum?s=' + s + '"><b>' + esc(srcName(s)) +
        "</b></a>" + followBtn("s", s) + "</div></div>"; }).join("") + "</div>" :
      '<p class="xsmall">Kurum yok. Bir kurum sayfasında “Takip et”e basın.</p>') + "</section>";
  }
  return h + "</div>";
}

document.addEventListener("click", function (ev) {
  if (ev.target.id === "mshow") { route(); return; }
  var b = ev.target.closest && ev.target.closest("#mmore"); if (!b) return;
  var g = b.previousElementSibling, list = forYou(), n = g.children.length;
  g.insertAdjacentHTML("beforeend", cards(list.slice(n, n + 60))); wireGo(g);
  b.outerHTML = moreBtn("mmore", list.length, n + 60, "olay");
});

/* ================================================================ SEARCH */
function saverNote() {
  return navigator.connection && navigator.connection.saveData ? ' <span class="xsmall saver">Veri tasarrufu açık: bu büyük bir indirme.</span>' : "";
}
function pgSearch(q) {
  return '<div class="wrap page"><div class="phead"><div class="eyebrow">Arama</div><h1>Olay, kurum, konu, başlık</h1></div>' +
    '<input type="search" id="sq" class="xsearch" placeholder="Örn. Girne, Sözcü, enflasyon…" value="' + esc(q.q || "") + '" autofocus>' +
    '<p class="xsmall" id="slede" style="margin-top:8px">' + (ledeButton5("", "Spotlarda da ara") || "Başlıklarda ve spotlarda aranıyor.").replace(/^<button/, "Yalnızca başlıklarda aranıyor. $&") +
    '</p><div id="sres"></div></div>';
}
/* Folded headlines, kept between keystrokes. Filled only as far as the newest-first scan reaches, so a common word stays
   fast; a rare word folds all 744k once. */
var FOLD5 = [], SQ = "", SEN = 60, SAN = 40, SALL = 0; /* SALL: the reader asked for the search of all headlines */
function fold5(j) {
  if (FOLD5.ledes !== LEDES5.size) { FOLD5 = []; FOLD5.ledes = LEDES5.size; } /* spots arrived: fold again with them */
  return FOLD5[j] || (FOLD5[j] = trFold(D.A[j].t + " " + (LEDES5.get(D.A[j].i) || "")));
}
/* Events newest first, folded once and kept. searchIndex(n) folds n more (the dialog warms it in small steps); without n, all. */
var SIDX = null, SIDX_N = 0;
function searchIndex(n) {
  if (!SIDX) SIDX = D.E.slice().sort(function (a, b) { return a.l < b.l ? 1 : a.l > b.l ? -1 : 0; }).map(function (e) { return { e: e }; });
  for (var end = n ? Math.min(SIDX_N + n, SIDX.length) : SIDX.length; SIDX_N < end; SIDX_N++) {
    var x = SIDX[SIDX_N]; x.t = trFold(x.e.t); x.sum = trFold(x.e.sum);
  }
  return SIDX_N < SIDX.length;
}
/* Events, topics and outlets for a query: names that start with the words first, and events newest first inside each step.
   The results page and the quick search both read this, so their order and counts agree. */
function searchHits(q) {
  var rank = searchRank(q), named = function (x) { return rank(trFold(x.n)); };
  searchIndex();
  return { es: rankBy(SIDX, function (x) { return rank(x.t, x.sum); }).map(function (x) { return x.e; }).filter(function (e) { return !v3isIlanEvent(e); }),
    ts: rankBy(D.TP || [], named), ss: rankBy(LIVE.map(function (s) { return { s: s, n: srcName(s) }; }), named) };
}
function renderSearch() {
  var box = $("#sres"); if (!box) return;
  var lede = $("#slede"); box.before(lede); /* an empty result moves it below the suggestions; keep the same node, a load may be running */
  var q = (($("#sq") || {}).value || "").trim();
  if (q.length < 2) { box.innerHTML = '<p class="xsmall" style="margin-top:14px">En az iki harf yazın.</p>'; return; }
  if (q !== SQ) { SQ = q; SEN = 60; SAN = 40; }
  var hit = matchWords(q), H = searchHits(q), es = H.es, ts = H.ts, ss = H.ss;
  var as = [], rest = stageLeft(stageAll());
  if (!rest.length) for (var j = D.A.length - 1; j >= 0 && as.length <= SAN; j--) /* packs are in date order: newest first */
    if (hit(fold5(j))) as.push(D.A[j]);
  var more = as.length > SAN; if (more) as.pop();
  var h = "";
  if (ss.length || ts.length) h += '<div class="xchips" style="margin-top:16px">' +
    ss.map(function (s) { return '<a class="xtp" href="#/kurum?s=' + s.s + '">Kurum · ' + esc(s.n) + "</a>"; }).join("") +
    ts.map(function (t) { return '<a class="xtp" href="#/konu?k=' + t.k + '">Konu · ' + esc(t.n) + "</a>"; }).join("") + "</div>";
  var tip = /\s/.test(q) ? " Daha az sözcükle deneyin." : "";
  h += '<section class="sec"><h2>Olaylar <span class="num xsmall">' + es.length + "</span></h2>" +
    (es.length ? '<div class="xcards">' + cards(es.slice(0, SEN)) + "</div>" + moreBtn("semore", es.length, SEN, "olay") : '<p class="xempty">Eşleşen olay yok.' + tip + "</p>" + (ss.length || ts.length ? "" :
      '<div class="xchips" id="snone"><a class="xtp" href="#/olaylar?t=liste&f=konu">Konulara göz at</a><a class="xtp" href="#/kurumlar">Kurumlara göz at</a></div>')) + "</section>";
  if (rest.length) h += '<section class="sec"><h2>Başlıklar</h2><div id="sall"><p class="xsmall">Tek tek haber başlıkları istendiğinde yüklenir.</p><button type="button" class="chip" id="sallb">Tüm başlıklarda ara' +
    (stageSize(rest) && " (" + stageSize(rest) + ")") + "</button>" + saverNote() + "</div></section>";
  else h += '<section class="sec"><h2>Başlıklar <span class="num xsmall">' + as.length + (more ? "+" : "") + "</span></h2>" +
    (as.length ? as.map(function (a) {
      return '<div class="xart"><div class="xart-h"><a class="xsrc" href="#/kurum?s=' + a.s + '">' + esc(srcName(a.s)) +
        '</a><span class="xlean ' + sideOf(a.s) + '">' + SIDE[sideOf(a.s)] + '</span><span class="xsmall mono" style="margin-left:auto">' +
        fmtDT(a.d) + "</span></div>" + (a.st ? '<a class="xart-t" href="#/olay?e=' + a.st + '">' : '<a class="xart-t" href="' +
        esc(artUrl(a)) + '" target="_blank" rel="noopener" data-a="' + a.i + '">') + esc(a.t) + "</a></div>";
    }).join("") + (more ? '<button type="button" class="chip xmore" id="samore">Daha eski başlıkları göster</button>' : "") : '<p class="xempty">Eşleşen başlık yok.</p>') + "</section>";
  box.innerHTML = h; wireGo(box);
  var none = $("#snone"); if (none) none.after(lede);
  var em = $("#semore"), am = $("#samore");
  if (em) em.onclick = function () { SEN += 60; renderSearch(); };
  if (rest.length) { $("#sallb").onclick = function () { SALL = 1; renderSearch(); }; if (SALL) stageDo($("#sall"), function () { if (stageLeft(rest).length) throw new StageMiss(rest); renderSearch(); }); }
  if (am) am.onclick = function () { SAN += 40; renderSearch(); };
}

/* ---------- quick search (⌘K / Ctrl+K, the header's search controls)
   Events, outlets and topics while typing; headlines stay on #/ara, which Enter opens when no result is highlighted. */
var MAC = /Mac|iPhone|iPad/.test(navigator.platform || "");
function openQuick(opener) {
  var mm = document.getElementById("mobmenu"); if (mm && mm.classList.contains("open")) $("#burger").click();
  var d = document.createElement("div"), at = -1;
  d.id = "qs"; d.className = "xfix qs"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "Ara");
  d.innerHTML = '<form class="qs-f" role="search" novalidate><div class="qs-h"><input type="search" name="q" role="combobox" aria-expanded="false" aria-controls="qs-l" ' +
    'aria-autocomplete="list" aria-label="Olay, kurum ya da konu ara" placeholder="Olay, kurum ya da konu ara" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">' +
    '<button type="button" class="qs-x" data-x aria-label="Kapat">×</button></div>' +
    '<div class="qs-b" data-lenis-prevent><p class="qs-n" role="status"></p><div id="qs-l" role="listbox" aria-label="Sonuçlar"></div></div><a class="qs-all" hidden></a></form>';
  var f = d.querySelector("form"), box = d.querySelector("#qs-l"), say = d.querySelector(".qs-n"), all = d.querySelector(".qs-all");
  var vv = window.visualViewport, fit = function () { d.style.setProperty("--vvh", vv.height + "px"); d.style.top = vv.offsetTop + "px"; }; /* the part above the on-screen keyboard */
  var dlg = wireDialog(d, opener, "ara", function () { menuLock(false); if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); } });
  menuLock(true);
  if (vv) { fit(); vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
  var opts = function () { return box.querySelectorAll("[role=option]"); };
  function mark(i) {
    at = i;
    [].forEach.call(opts(), function (o, k) { o.setAttribute("aria-selected", k === i); if (k === i) o.scrollIntoView({ block: "nearest" }); });
    if (i < 0) f.q.removeAttribute("aria-activedescendant"); else f.q.setAttribute("aria-activedescendant", "qs-o" + i);
  }
  function leave(href) {
    dlg.done();
    if (location.hash === href) DLG_CLOSE(); else location.hash = href;
  }
  function draw() {
    if (stageLeft(["index"]).length) {
      say.textContent = "Olaylar yükleniyor…"; say.classList.remove("visually-hidden");
      return stageLoad(["index"]).then(function () { if (d.isConnected) { draw(); warm(); } }, function () { say.textContent = "Olaylar şu anda yüklenemiyor. Yeniden denemek için yazmayı sürdürün."; });
    }
    var q = f.q.value.trim(), n = 0, h = "", num = function (x) { return x.toLocaleString("tr"); };
    var group = function (id, label, list, max, row) {
      if (!list.length) return;
      h += '<div role="group" aria-labelledby="qs-' + id + '"><div class="qs-g" id="qs-' + id + '">' + label + ' <span class="num">' +
        (list.length > max ? num(list.length) + " içinden ilk " + max : list.length) + "</span></div>" + list.slice(0, max).map(function (x) {
          var r = row(x); return '<a class="qs-o" role="option" aria-selected="false" tabindex="-1" id="qs-o' + n++ + '" href="' + r[0] + '">' + r[1] + "</a>"; }).join("") + "</div>";
    };
    var outlet = function (s) { return ["#/kurum?s=" + s.s, esc(srcName(s.s))]; }, topic = function (t) { return ["#/konu?k=" + t.k, esc(t.n)]; };
    if (q.length < 2) {
      var F = follows();
      if (!q) {
        group("fs", "Takip ettiğiniz kurumlar", LIVE.filter(function (s) { return F.s.indexOf(s) >= 0; }).map(function (s) { return { s: s }; }), 4, outlet);
        group("ft", "Takip ettiğiniz konular", (D.TP || []).filter(function (t) { return F.t.indexOf(t.k) >= 0; }), 4, topic);
      }
      say.textContent = q ? "En az iki harf yazın." : "Bir olay, kurum ya da konu adı yazın.";
    } else {
      var H = searchHits(q);
      group("ss", "Kurumlar", H.ss, 3, outlet);
      group("ts", "Konular", H.ts, 3, topic);
      group("es", "Olaylar", H.es, 6, function (e) {
        return ["#/olay?e=" + e.i, '<span class="qs-t">' + esc(e.t) + '</span> <span class="qs-m">' + fmtD(e.l) + " · " + e.s.length + " kurum</span>"]; });
      say.textContent = n ? num(H.ss.length) + " kurum, " + num(H.ts.length) + " konu, " + num(H.es.length) + " olay bulundu." : "Bu aramayla eşleşen olay, kurum ya da konu yok.";
      all.href = "#/ara?q=" + encodeURIComponent(q);
      all.textContent = n ? "Bütün sonuçlar ve haber başlıkları →" : "Haber başlıklarında ara →";
    }
    all.hidden = q.length < 2;
    say.classList.toggle("visually-hidden", n > 0); /* the group labels already show the counts */
    box.innerHTML = h; box.parentNode.scrollTop = 0; mark(-1);
    f.q.setAttribute("aria-expanded", n > 0);
  }
  f.q.oninput = draw; /* also while a word is being composed: Android keyboards compose every word */
  f.q.onkeydown = function (ev) {
    var n = opts().length;
    if (ev.isComposing || !n || ev.key !== "ArrowDown" && ev.key !== "ArrowUp") return;
    ev.preventDefault(); /* one step past either end is "nothing highlighted" */
    mark((at + 1 + (ev.key === "ArrowDown" ? 1 : n)) % (n + 1) - 1);
  };
  f.onsubmit = function (ev) {
    ev.preventDefault();
    if (at >= 0) leave(opts()[at].getAttribute("href")); else if (!all.hidden) leave(all.getAttribute("href"));
  };
  d.addEventListener("click", function (ev) {
    var a = ev.target.closest("a[href]"); if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault(); leave(a.getAttribute("href"));
  });
  var sq = $("#sq"); if (sq) f.q.value = sq.value;
  f.q.focus(); f.q.select(); draw(); /* focus inside the tap, or phones keep the keyboard closed */
  function warm() { if (d.isConnected && searchIndex(1000)) setTimeout(warm, 0); }
  if (STAGE.got.index) warm();
}
document.addEventListener("click", function (ev) {
  var a = ev.target.closest && ev.target.closest("a[data-qs]");
  if (!a || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
  ev.preventDefault(); openQuick(a);
});
document.addEventListener("keydown", function (ev) {
  /* on a Mac, Ctrl+K inside a field deletes to the end of the line */
  if (String(ev.key).toLowerCase() !== "k" || !(ev.metaKey || ev.ctrlKey && !MAC) || ev.shiftKey || ev.altKey || ev.isComposing) return;
  if (document.body.classList.contains("admin") || !document.getElementById("nav")) return;
  var own = document.querySelector("#qs input");
  if (own) { ev.preventDefault(); own.focus(); own.select(); return; }
  if (DLG_CLOSE || MODAL && MODAL.classList.contains("on")) return;
  ev.preventDefault(); openQuick(document.activeElement);
});

/* ================================================================ OUTLET */

/* ================================================================ METHOD */




/* ================================================================ ADMIN */
function pgAdminV2(q) {
  var tab = tabOf(ADMIN, q);
  if (tab !== "ozet") return pgAdminV1(q);
  var fl = lsGet("cm2-sumflags", []) || [];
  return '<div class="wrap page"><div class="phead"><div class="eyebrow">Özet bildirimleri</div>' +
    "<h1>Okurların yanlış bulduğu özetler</h1>" +
    '<p class="lede">Bir olay sayfasındaki “Bu özet yanlış mı?” düğmesiyle gelen bildirimler. Bu tarayıcıda saklanır.</p></div>' +
    (fl.length ? fl.slice().reverse().map(function (f) {
      var e = EV[f.e]; if (!e) return "";
      return '<div class="card" style="margin-bottom:10px"><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap">' +
        '<a class="lnk" href="#/olay?e=' + e.i + '"><b>' + esc(e.t) + "</b></a>" +
        '<span class="xsmall mono" style="margin-left:auto">' + esc(f.at.slice(0, 16).replace("T", " ")) + "</span></div>" +
        '<p style="margin-top:8px">' + esc(e.sum) + "</p>" +
        (f.note ? '<p class="xsmall" style="margin-top:6px"><b>Not:</b> ' + esc(f.note) + "</p>" : "") +
        '<button class="chip" data-unflag="' + e.i + '" style="margin-top:8px">Çözüldü olarak işaretle</button></div>';
    }).join("") : '<p class="xempty">Bildirim yok.</p>') + "</div>";
}

/* ================================================================ wiring */
function vzPut(id, html) { var t = document.getElementById(id); if (t) { t.innerHTML = html; wireGo(t); } }
function wireGo(root) {
  [].forEach.call((root || document).querySelectorAll("[data-go]"), function (n) {
    if (n._go) return; n._go = 1;
    n.addEventListener("click", function (ev) {
      ev.stopPropagation(); if (ev.target.closest("button,a[href]")) return; /* a link inside opens itself */
      location.hash = n.getAttribute("data-go").replace(/^#/, "");
    });
    n.addEventListener("keydown", function (ev) { if (ev.key === "Enter") location.hash = n.getAttribute("data-go").replace(/^#/, ""); });
  });
  [].forEach.call((root || document).querySelectorAll("a[data-a]"), function (n) {
    if (n._la) return; n._la = 1;
    n.addEventListener("click", function () { logArticle(n.getAttribute("data-a")); });
  });
}
function wireFollow(root) {
  [].forEach.call((root || document).querySelectorAll("[data-fk]"), function (b) {
    if (b._f) return; b._f = 1;
    b.addEventListener("click", function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      var kind = b.getAttribute("data-fk"), k = b.getAttribute("data-fv");
      toggleFollow(kind, k);
      if ($("#mcount")) $("#mcount").textContent = mineCount();
      if ($("#mnote")) $("#mnote").innerHTML = mineNote();
      [].forEach.call(document.querySelectorAll('[data-fk="' + kind + '"][data-fv="' + k + '"]'), function (o) {
        var on = isFollowing(kind, k);
        o.classList.toggle("on", on); o.setAttribute("aria-pressed", on);
        if (o.classList.contains("xplus")) o.textContent = on ? "✓" : "+";
        else o.textContent = on ? "Takip ediliyor" : "+ Takip et";
      });
    });
  });
}
function v2After(path, tab, params) {
  wireGo(document); wireFollow(document);
  if (path === "/olaylar" && tab === "liste") {
    renderFeed();
    $("#fbtn").onclick = function () { var p = $("#fpanel"); p.hidden = !p.hidden; this.setAttribute("aria-expanded", String(!p.hidden)); };
    $("#fchips").onclick = $("#flist").onclick = function (ev) { var b = ev.target.closest("[data-fx]"); if (b) feedClear(b); };
    if (params.f === "konu") $("#ftopic").focus();
    FEEDIDS.forEach(function (s) {
      var n = $(s); if (n) n[s === "#fq" ? "oninput" : "onchange"] = feedSync; });
    [].forEach.call(document.querySelectorAll("[data-frange]"), function (b) {
      b.onclick = function () { FEEDF.week = false; $("#ffrom").value = b.getAttribute("data-frange"); $("#fto").value = ""; feedSync(); };
    });
    [].forEach.call(document.querySelectorAll("[data-fv2]"), function (b) {
      b.onclick = function () {
        FEEDVIEW = b.getAttribute("data-fv2");
        [].forEach.call(document.querySelectorAll("[data-fv2]"), function (o) {
          o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        feedSync();
      };
    });
  }
  if (path === "/olay" && EV[params.e]) {
    var e = EV[params.e];
    var draw = function () { var b = $("#alist"); if (b) { b.innerHTML = artRows(e); wireGo(b); } };
    var as = $("#asort"); if (as) { as.value = ARTSORT; as.onchange = function () { ARTSORT = as.value; draw(); }; }
    [].forEach.call(document.querySelectorAll("[data-as]"), function (b) {
      b.onclick = function () {
        ARTSIDE = b.getAttribute("data-as");
        [].forEach.call(document.querySelectorAll("[data-as]"), function (o) { o.classList.toggle("on", o === b); });
        draw();
      };
    });
    ARTSIDE = "all";
    [].forEach.call(document.querySelectorAll("[data-as]"), function (o) { o.classList.toggle("on", o.getAttribute("data-as") === "all"); });
    draw();
  }
  if (path === "/benim" && tab === "denge") {
    var cr = $("#clearread");
    if (cr) cr.onclick = function () { lsSet("cm2-read", { st: [], a: [] }); route(); };
  }
  if (path === "/ara") {
    var sq = $("#sq"); if (sq) { sq.oninput = function () {
      renderSearch(); history.replaceState(null, "", "#/ara?q=" + encodeURIComponent(sq.value)); };
      renderSearch(); sq.focus(); sq.setSelectionRange(sq.value.length, sq.value.length); }
  }
  if (path === "/yonetim") {
    [].forEach.call(document.querySelectorAll("[data-unflag]"), function (b) {
      b.onclick = function () {
        var id = b.getAttribute("data-unflag");
        lsSet("cm2-sumflags", (lsGet("cm2-sumflags", []) || []).filter(function (f) { return f.e !== id; }));
        route();
      };
    });
  }
}

document.documentElement.setAttribute("lang", "tr");
/* ===================================================== 2.0 · olay örgüsü
   Selection: each week, the most-covered stories were screened and coded from
   headlines; only stories where outlets split on at least two dimensions that
   are actually filled in (≥ half the outlets) are shown, at most ten per week.
   Every view draws only those "focus" dimensions, so a column of
   "Belirtilmiyor" is never the picture. */
var NW = D.NW || [];
var NBYEV = {};
Object.keys(D.N).forEach(function (k) { if (D.N[k].ev) NBYEV[D.N[k].ev] = k; });
var NARRW = "w6", NFOC = null, NCUR = null;
var NDL = { frame: "Çerçeve", hero: "Merkezdeki aktör", blame: "Sorumlu tutulan", cause: "Sunulan neden",
  cons: "Öne çıkan sonuç", aff: "Etkilenen kesim", sol: "Meşrulaştırılan çözüm", moral: "Ahlaki çerçeve", start: "Hikâyenin başlangıcı" };
var NORD = ["frame", "hero", "blame", "cause", "cons", "aff", "sol", "moral", "start"];
function narrWeek(q) {
  q = q || {};
  if (q.n && D.N[q.n]) return D.N[q.n].w || "v1";
  if (q.w === "all") return "all";
  return NW.filter(function (w) { return w.k === q.w; }).length ? q.w : NW.length ? NW[NW.length - 1].k : "v1";
}
function narrWeekKeys(q) {
  var w = narrWeek(q || {});
  var W = NW.filter(function (x) { return x.k === w; })[0];
  return W ? W.keys.filter(narrOk) : [];
}
function narrBlameKeys() { return NCUR && D.N[NCUR] ? [NCUR] : narrWeekKeys({ w: NARRW }); }
/* Columns for the flow: the story's top three focus dimensions, in reading order. */
function narrCols() {
  var f = (NFOC && NFOC.length >= 2 ? NFOC : ["frame", "blame", "sol"]).slice(0, 3);
  return NORD.filter(function (k) { return f.indexOf(k) >= 0; }).map(function (k) { return [k, NDL[k]]; });
}
var NPAL = ["#0F766E", "#7C3AED", "#B45309", "#0369A1", "#BE185D", "#4D7C0F", "#9333EA", "#C2410C", "#155E75", "#A16207"];
function pillMatrix(rows) {
  var dims = (NFOC && NFOC.length ? NFOC : ["frame", "blame", "sol"]);
  dims = NORD.filter(function (k) { return dims.indexOf(k) >= 0; });
  var col = {};
  dims.forEach(function (d) {
    var c = {}; rows.forEach(function (r) { var v = (r[d] || "").trim(); if (v && !UNSET(v)) c[v] = (c[v] || 0) + 1; });
    col[d] = {}; Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).forEach(function (v, i) { col[d][v] = NPAL[i % NPAL.length]; });
  });
  var rs = rows.slice().sort(function (a, b) { return (SRC[a.s] ? SRC[a.s].lean : 50) - (SRC[b.s] ? SRC[b.s].lean : 50); });
  return '<div class="scroller xpm"><table><thead><tr><th>Kurum</th>' + dims.map(function (d) { return "<th>" + esc(NDL[d]) + "</th>"; }).join("") +
    "</tr></thead><tbody>" + rs.map(function (r) {
      var pf = SRC[r.s];
      return '<tr><td><span class="xpm-s" style="--c:' + lean(pf ? pf.lean : null) + '">' + srcA(r.s) + "</span></td>" +
        dims.map(function (d) {
          var v = (r[d] || "").trim();
          return "<td>" + (v && !UNSET(v) ? '<span class="xpill" style="--c:' + col[d][v] + '">' + esc(v) + "</span>" :
            '<span class="xpill-e">başlıkta yok</span>') + "</td>";
        }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";
}
function narrativeCards(rows) {
  var dims = NORD.filter(function (k) { return (NFOC || ["frame", "blame", "sol"]).indexOf(k) >= 0; });
  var rs = rows.slice().sort(function (a, b) { return (SRC[a.s] ? SRC[a.s].lean : 50) - (SRC[b.s] ? SRC[b.s].lean : 50); });
  return '<div class="ncards">' + rs.map(function (r) {
    var pf = SRC[r.s];
    return '<div class="ncard" style="border-top-color:' + lean(pf ? pf.lean : null) + '">' +
      "<h4>" + esc(pf ? pf.n : r.s) + "<span>yerleşim " + (pf && pf.lean != null ? pf.lean : "—") + "</span></h4>" +
      '<dl class="xdl">' + dims.map(function (d) {
        var v = (r[d] || "").trim();
        return "<dt>" + esc(NDL[d]) + "</dt><dd" + (v && !UNSET(v) ? "" : ' class="e"') + ">" + (v && !UNSET(v) ? esc(v) : "başlıkta yok") + "</dd>";
      }).join("") + "</dl>" +
      ((r.hl || r.ev) ? '<div class="quote">“' + esc(r.hl || r.ev) + "”</div>" : "") + "</div>";
  }).join("") + "</div>";
}


function v2bAfter(path, tab, params) {
  if (path === "/" || path === "/anlati" || path === "/olay") wireAnlati(document.getElementById("view"));
  if (path === "/olay") olayFitBar();
  g6Mount(document.getElementById("view"));
  dmHeads(document.getElementById("view")); dmMount(document.getElementById("view")); homeMount(document.getElementById("view")); dmFeedWatch(document.getElementById("view"));
  if (path === "/oruntu") wireOruntu(params.q || "genel", params.f);
  if (path === "/olaylar" && tab === "ilan") wireIlan();
  /* Every page header names its section and says what the section is for (after dmHeads, which reads the old eyebrow). */
  var sg = navGroup(path), sn = sg && NAV_SUB[sg];
  if (sn) {
    var nm = NAV.filter(function (n) { return n[0] === sg; })[0][1];
    [].forEach.call(document.querySelectorAll("#view .phead"), function (ph) {
      var eb = ph.querySelector(".eyebrow");
      if (!eb) { eb = document.createElement("div"); eb.className = "eyebrow"; ph.insertBefore(eb, ph.querySelector("h1") || ph.firstChild); }
      eb.textContent = nm + " · " + sn;
    });
  }
}

/* ========================================================= 2.0 · bulgular
   v1's findings are recomputed at render time from the 40-day corpus; the
   claims that were hard-coded for one week are rewritten here so that every
   sentence follows the number above it. */

/* Finding 03 — rewritten. v1 tested "is either bloc absent?" and found zero;
   on 40 days that raw test fires on many stories simply because the right has
   more outlets than the left. The 2.0 rule normalises by side and adds a
   binomial check, so both numbers are shown: the gap between them is the finding. */

/* Finding 07 — rewritten. v1 caught RSS feeds that answered but had gone
   stale; 2.0 reads publisher sitemaps instead, and the failure mode there is
   different: whole archives that cannot be reached at all. */

/* ======================================================= 2.0 · ileri analiz
   Three methods from the standard data-science toolbox (hierarchical
   clustering, PCA, a topic model), each run once in the build on the full
   corpus and shipped as numbers. Every result carries its permutation test,
   because 15 outlets is a small sample and an eye-pleasing picture of 15
   points is easy to over-read. */
var ADV = D.ADV || null;
/* The outlet that sits furthest from where its placement would put it on the PCA axis. */

function advHeat() {
  var A = ADV.agenda, ord = A.order, n = ord.length;
  var cs = 30, padL = 128, padT = 112, w = padL + n * cs + 16, h = padT + n * cs + 12;
  var s = svg(w, h); s.style.maxWidth = w + "px";
  var col = function (v) { return v >= .15 ? "var(--seq4)" : v >= .05 ? "var(--seq3)" : v >= -.05 ? "var(--seq2)" : "var(--seq1)"; };
  ord.forEach(function (a, i) {
    tx(mkA(s, srcHref(a)), padL - 8, padT + i * cs + cs / 2 + 4, clip(srcName(a), 18), { anchor: "end" });
    s.appendChild(mk("rect", { x: padL - 6, y: padT + i * cs + 6, width: 3, height: cs - 12, fill: lean(SRC[a] ? SRC[a].lean : null) }));
    tx(mkA(s, srcHref(a)), padL + i * cs + cs / 2 + 4, padT - 8, clip(srcName(a), 16), { rotate: -55, anchor: "start" });
    ord.forEach(function (b, j) {
      var v = A.phi[a][b];
      var r = mk("rect", { x: padL + j * cs + 1, y: padT + i * cs + 1, width: cs - 2, height: cs - 2, rx: 3,
        fill: i === j ? "var(--line)" : col(v) });
      s.appendChild(r);
      if (i !== j) bindTip(r, "<span class='k'>" + esc(srcName(a)) + " ↔ " + esc(srcName(b)) +
        "</span>φ = " + dec(v, 2) + "<br>Birlikte verdikleri: " + orN(orShared(a, b)) + " olay<br>" + A.size[a] + " ve " + A.size[b] + " olay");
    });
  });
  return s;
}
/* Plain names of the structures that load most on one PCA axis, in the given direction (sign > 0 or < 0). */
function pcNames(load, sign, n) {
  return (load || []).filter(function (x) { return sign > 0 ? x[1] > 0 : x[1] < 0; }).slice(0, n).map(function (x) { var b = BIA[x[0]] || {}; return b.tr || b.en || x[0]; });
}
function advScatter() {
  var P = ADV.pca, pts = P.pts, ks = Object.keys(pts);
  var xs = ks.map(function (k) { return pts[k][0]; }), ys = ks.map(function (k) { return pts[k][1]; });
  var x0 = Math.min.apply(null, xs) - .6, x1 = Math.max.apply(null, xs) + .6;
  var y0 = Math.min.apply(null, ys) - .6, y1 = Math.max.apply(null, ys) + .6;
  var w = 720, h = 420, pl = 40, pr = 20, pt = 20, pb = 44;
  var X = function (v) { return pl + (w - pl - pr) * (v - x0) / (x1 - x0); };
  var Y = function (v) { return h - pb - (h - pt - pb) * (v - y0) / (y1 - y0); };
  var s = svg(w, h);
  rule(s, pl, w - pr, Y(0)); vrule(s, X(0), pt, h - pb);
  tx(s, w - pr, h - pb + 30, "→ yatay eksen · %" + Math.round(100 * P["var"][0]), { role: "eb", anchor: "end", size: 11 });
  tx(s, pl, pt - 6, "↑ dikey eksen · %" + Math.round(100 * P["var"][1]), { role: "eb", size: 11 });
  var boxes = ks.map(function (k) { return { x0: X(pts[k][0]) - 8, x1: X(pts[k][0]) + 8, y0: Y(pts[k][1]) - 8, y1: Y(pts[k][1]) + 8 }; });
  var hit = function (b) { return boxes.some(function (o) { return b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0; }); };
  ks.sort(function (a, b) { return pts[a][0] - pts[b][0]; }).forEach(function (k) {
    var c = lean(SRC[k] ? SRC[k].lean : null), px = X(pts[k][0]), py = Y(pts[k][1]);
    var g = dotMark(s, px, py, 7, c, { opacity: .35 });
    var lab = srcName(k), lw = lab.length * 6.4;
    var cand = [[px + 11, py + 4, "start"], [px - 11, py + 4, "end"], [px + 8, py - 11, "start"], [px + 8, py + 20, "start"],
      [px - 8, py - 11, "end"], [px - 8, py + 20, "end"]];
    var pick = cand[0];
    for (var ci = 0; ci < cand.length; ci++) {
      var cx = cand[ci][0], cy = cand[ci][1], st = cand[ci][2] === "start";
      var b = { x0: st ? cx : cx - lw, x1: st ? cx + lw : cx, y0: cy - 11, y1: cy + 2 };
      if (!hit(b) && b.x0 > 0 && b.x1 < w) { pick = cand[ci]; boxes.push(b); break; }
    }
    tx(mkA(s, srcHref(k)), pick[0], pick[1], lab, { size: 11, halo: 3, anchor: pick[2] });
    bindTip(g, "<span class='k'>" + esc(srcName(k)) + "</span>Yerleşim " + (SRC[k] ? SRC[k].lean : "—") +
      "<br>1. bileşen " + dec(pts[k][0], 2) + " · 2. bileşen " + dec(pts[k][1], 2) + "<br>" + orN(P.n[k]) + " siyasi başlık");
  });
  return s;
}

/* Finding 05's note, computed rather than remembered: the linear fit, the
   curve, and how much of the curve rests on any single outlet. */

function nfmt(x) { var v = x.toFixed(2); return (v === "-0.00" ? "0.00" : v).replace(".", ","); }

/* ============================================================ 2.0 · yöntem
   One page, written as a methods chapter: numbered sections, equations where a
   rule is a formula, three diagrams where a rule is a flow, APA references. */
/* Method sections as html parts; pgYontem7 (v7/yontem.js) lays them out under the 7.0 anchors. */
function methodSecs() {
  var m = D.meta.counts, act = V2.active || {}, totAct = (act.left || 0) + (act.mid || 0) + (act.right || 0);
  var weeks = NW.filter(function (w) { return w.k !== "v1"; });
  var pool = weeks.reduce(function (t, w) { return t + (w.pool || 0); }, 0);
  var shown = weeks.reduce(function (t, w) { return t + w.keys.length; }, 0);
  var bs = D.E.filter(function (e) { return e.bs; }), bsl = bs.filter(function (e) { return e.bs === "left"; }).length;
  var raw = D.E.filter(function (e) { var c = evCoverage(e); return e.s.length >= 4 && (!c.left || !c.right); }).length;
  var A = ADV || {}, P = A.pca || {}, T = A.topics || {}, G = A.agenda || {};
  var fmt = function (n) { return (+n).toLocaleString("tr"); };
  var sec = function (n) { return "\u0001" + n + "\u0001"; };
  var h = "";
  h += '<div class="abs"><p><b>Özet.</b> Bu çalışma, ' + WIN.range + ' döneminde ' + D.meta.sources.length + " Türk haber kuruluşunun " +
    "yayımladığı " + fmt(m.articles) + " başlığı inceler. Başlıklar site haritaları üzerinden geriye dönük olarak derlenmiş, sözcük ve karakter " +
    "n-gram benzerliğine dayalı bir kümeleme ile " + fmt(D.nE) + " olaya ayrılmış, kural tabanlı bir sözlükçeyle yüklü dil " +
    "yoğunluğu bakımından puanlanmıştır. Kapsama asimetrisi, Ground News kör nokta kuralının taraf büyüklüğüne göre normalleştirilmiş ve " +
    "binom testiyle sınanmış bir uyarlamasıyla ölçülmüş (" + bs.length + " kör nokta); anlatı çerçeveleri dokuz boyutlu bir kodlama şemasıyla " +
    shown + " olayda incelenmiştir. Gözetimsiz yöntemler (hiyerarşik kümeleme, temel bileşenler analizi, Dirichlet çok terimli karışım) " +
    "kurumların <i>neyi</i> haber yaptığının siyasi yerleşimle ilişkisiz, <i>nasıl</i> yazdıklarının ise ilişkili olduğunu göstermektedir.</p></div>";

  h += sec(1, "Giriş ve araştırma soruları") +
    "<p>Haber yanlılığı literatürü yanlılığı genellikle üç düzeyde ele alır: olay seçimi (hangi olayların haber değeri taşıdığı), " +
    "sözcük seçimi (olayın hangi dille anlatıldığı) ve çerçeveleme (olayın hangi hikâyenin parçası sayıldığı) (Entman, 1993; Hamborg, 2023). " +
    "Çalışma bu üç düzeye karşılık gelen üç soruyu yanıtlamayı amaçlar:</p><ol>" +
    "<li><b>AS1 (seçim):</b> Siyasi yelpazenin farklı noktalarındaki kurumlar aynı olayları mı haber yapıyor?</li>" +
    "<li><b>AS2 (dil):</b> Aynı olayı veren kurumlar arasında yüklü dil kullanımı sistematik biçimde farklılaşıyor mu?</li>" +
    "<li><b>AS3 (anlatı):</b> Kurumlar aynı olguyu bildirirken farklı aktörleri sorumlu, farklı sonuçları öne çıkan, farklı değerleri " +
    "ilgili mi gösteriyor?</li></ol>";

  h += sec(2, "Derlem") +
    "<h3>2.1 Kaynak evreni</h3><p>Kaynak evreni, " + (D.FD || []).length + " kurumdan oluşan kayıt defteridir. Her kuruma " +
    "0 (sol) – 100 (sağ) arasında bir siyasi yerleşim değeri atanmıştır; bu değerler projeye <b>sağlanmış veridir</b> ve bu çalışmada " +
    "bağımsız olarak doğrulanmamıştır. Çözümlemelerde kurumlar yerleşime göre üç bloğa ayrılır: yerleşimi 45’in altı sol, 55’in üstü " +
    "sağ, arası merkez.</p>" +
    "<h3>2.2 Toplama</h3><p>RSS akışları yalnızca son birkaç saatin içeriğini taşıdığından, geriye dönük " + WIN.days + " günlük pencere yayıncıların " +
    "site haritaları (XML sitemap) üzerinden derlenmiştir. Her site haritasından pencereye düşen adresler seçilmiş, adres yolu haber dışı " +
    "bir bölümü (spor, magazin, burç, ilan vb.) gösteren kayıtlar dışlanmış, kalan sayfalardan başlık ve yayın zamanı okunmuştur. " +
    "Toplama robots.txt kurallarına uyularak ve istekler aralıklandırılarak yapılmıştır; gün sınırları Türkiye saatine (UTC+3) göredir. " +
    "12 karakterden kısa başlıklar ve aynı kurumda yinelenen adresler çıkarılmıştır.</p>" +
    '<figure class="fig" style="margin-top:20px">' + diaPipeline() + '<figcaption class="fig-take">Şekil 1. Veri hattı. Her kutudaki sayı o aşamadan sonra kalan birim sayısıdır.</figcaption></figure>' +
    "<h3>2.3 Kapsama</h3><p>" + (D.FD || []).length + " kurumdan " + D.meta.sources.length + " tanesinden veri alınabilmiştir. " +
    (V2.missing || []).length + " kurumun arşivine ulaşılamamıştır (sunucunun istekleri reddetmesi ya da bulunabilir bir arşiv site " +
    "haritası yayımlanmaması). Veri alınan kurumların " + totAct + " tanesi dönemin en az " + WIN.half + " gününü kapsamaktadır (" + act.left + " sol, " +
    act.mid + " merkez, " + act.right + " sağ); bu kurumlar “etkin” kabul edilmiş ve kurumlar arası karşılaştırmalar bunlarla sınırlandırılmıştır. " +
    "Kapsamanın sağa doğru çarpık olması (Tablo 1) bütün bulguların okunmasında hesaba katılmalıdır.</p>" +
    '<div class="scroller panel"><table><thead><tr><th>Kurum</th><th class="r">Yerleşim</th><th class="r">Başlık</th><th class="r">Gün (' + WIN.days + ')</th><th class="r">İlk gün</th></tr></thead><tbody>' +
    (D.FD || []).slice().sort(function (a, b) { return (b.n || 0) - (a.n || 0); }).map(function (f) {
      var pf = SRC[f.s];
      return '<tr><td><span class="xpm-s" style="--c:' + lean(pf ? pf.lean : null) + '">' + srcA(f.s) + "</span></td>" +
        '<td class="r num">' + (pf && pf.lean != null ? pf.lean : "—") + '</td><td class="r num">' + fmt(f.n || 0) + '</td><td class="r num">' + (f.w || 0) + '</td><td class="r num">' + (f.f ? fmtD(f.f + "T00:00") : "—") + "</td></tr>";
    }).join("") + '</tbody></table></div><p class="xsmall" style="margin-top:8px">Tablo 1. Kurum başına derlenen başlık, kapsanan gün sayısı ve ilk başlığın günü. ' +
    "Toplamaya sonradan katılan kurumlar (ör. yalnızca akışla toplananlar) dönemin yarısını kapsayana kadar etkin sayılmaz; kurumlar arası karşılaştırmalara bu yüzden girmez.</p>";

  h += sec(3, "Olay tespiti") +
    "<p>Başlıklar, sözcük (1–2 gram) ve karakter (3–5 gram) TF-IDF vektörleriyle temsil edilmiştir (Salton ve Buckley, 1988). " +
    "İki başlık arasındaki benzerlik kosinüs ölçüsüyle hesaplanmış, yalnızca 48 saat içinde yayımlanmış başlıklar arasında bağ kurulmuştur:</p>" +
    '<div class="eq">sim(a, b) = (v<sub>a</sub> · v<sub>b</sub>) / (‖v<sub>a</sub>‖ ‖v<sub>b</sub>‖),   |t<sub>a</sub> − t<sub>b</sub>| ≤ 48 sa</div>' +
    "<p>Kümeler en güçlü bağlardan başlanarak birleştirilmiş; zincirlenmeyi önlemek için iki küme ancak aralarındaki olası çiftlerin en az " +
    "%40’ı bağlıysa birleştirilmiş ve küme büyüklüğü 120 başlıkla sınırlandırılmıştır. En az beş farklı kurumun yer aldığı " +
    fmt(D.nE) + " küme “olay” olarak kabul edilmiştir. En az on kurumun verdiği " + (V2.hand || 0) + " olayın başlığı ve tarafsız " +
    "özeti, yalnızca o olaydaki başlıklardan elle yazılmıştır. Kümeleme denetimsizdir; aynı olayın parçalara bölünmesi ya da iki olayın " +
    "birleşmesi mümkündür ve kümeler editoryal olarak doğrulanmamıştır.</p>";

  h += sec(4, "Yüklü dil ölçümü") +
    "<p>Her başlık sitenin kural tabanlı çözümleyicisiyle puanlanmıştır. Çözümleyici, bir sözlükçe ve sözdizimsel kalıplar aracılığıyla " +
    "başlıkta tetiklenen çerçeveleme yapılarını (ör. ad hominem, korku çağrısı, metaforik çerçeveleme) ve bunların kanıt sözcüklerini " +
    "belirler, ardından 0–100 arası bir yoğunluk puanı üretir. Puan altı banda ayrılır: haber dili (≤9), deyimsel (≤24), yüklü (≤44), " +
    "çerçevelenmiş (≤64), saldırı (≤84) ve sürekli (>84). Aynı kural dosyası sağlanan referans derlemdeki " + (D.meta.rules.refHeadlines || 0).toLocaleString("tr") + " kayıtlı puanın " +
    "tamamını birebir üretir. Sözlük tabanlı yöntemlerin haber dilinde sınırlı geçerliliği bilinmektedir (Hamborg, 2023); bu nedenle " +
    "puanlar kurumların mutlak yanlılığı olarak değil, <b>aynı olay içinde</b> karşılaştırma amacıyla kullanılmıştır.</p>";

  h += sec(5, "Kapsama asimetrisi ve kör nokta") +
    "<p>Ground News, bir olayı solun kör noktası sayar eğer (1) olayı 10’dan az sol kaynak vermişse, (2) sağın payı en az %33 ise ve " +
    "(3) solun payı (sağın payı − 33) × 30/37 değerini aşmıyorsa; sağ için ayna kural geçerlidir (Ground News, t.y.). Etkin kurum sayıları " +
    "dengesiz olduğundan (" + act.left + " sol, " + act.right + " sağ) kural iki değişiklikle uygulanmıştır. Birincisi, ham paylar yerine " +
    "her tarafın kendi etkin kurumlarının olayı verme oranı kullanılmıştır:</p>" +
    '<div class="eq">p̂<sub>L</sub> = k<sub>L</sub> / n<sub>L</sub>,   p̂<sub>R</sub> = k<sub>R</sub> / n<sub>R</sub>,   pay<sub>L</sub> = p̂<sub>L</sub> / (p̂<sub>L</sub> + p̂<sub>M</sub> + p̂<sub>R</sub>)</div>' +
    "<p>İkincisi, solun eksikliğinin şansla açıklanabilir olup olmadığı binom modeliyle sınanmıştır: olayın genel verilme oranı p ile (Conover, 1999), " +
    "n<sub>L</sub> sol kurumdan k<sub>L</sub> ya da daha azının olayı verme olasılığı %10’un altında olmalıdır.</p>" +
    '<div class="eq">P(X ≤ k<sub>L</sub>),  X ~ Binom(n<sub>L</sub>, p),   p = k / n<sub>etkin</sub>,   P &lt; 0,10</div>' +
    '<figure class="fig" style="margin-top:20px">' + diaBlind(raw, bs.length, bsl) + '<figcaption class="fig-take">Şekil 2. Kör nokta karar akışı. ' +
    "Ham sayım (bir bloğun hiç bulunmaması) " + orN(raw) + " olay işaretlerken normalleştirme ve binom testi bunu " + orN(bs.length) + "’ye indirir.</figcaption></figure>" +
    "<p>Ground News’in dördüncü koşulu (düşük doğruluklu kaynakların payı) doğruluk puanı bulunmadığından uygulanmamıştır.</p>";

  h += sec(6, "Anlatı çözümlemesi") +
    "<h3>6.1 Kodlama şeması</h3><p>Her kurumun bir olaydaki başlığı dokuz boyutta kodlanmıştır. Boyutlar, Entman’ın (1993) çerçevenin " +
    "dört işlevi (sorun tanımı, nedensel yorum, ahlaki değerlendirme, çözüm önerisi) ile Anlatı Politika Çerçevesi’nin karakter " +
    "kategorilerinden (kahraman, kötü, kurban; Shanahan vd., 2018) türetilmiştir (Şekil 3). Kodlama başlık düzeyinde ve tek kodlayıcıyla " +
    "yapılmıştır; başlığın desteklemediği boyut boş bırakılmış, boş hücre “başlıkta yok” olarak yorumlanmıştır. " +
    (function () { var ag = NW.filter(function (w) { return w.coded === "agent"; });
      return ag.length ? ag.map(function (w) { return w.l; }).join(", ") + " haftaları aynı şemayla bir Claude ajanı tarafından otomatik kodlanmıştır; " +
        "bu haftalarda insan kodlayıcı yoktur ve elle kodlanan haftalarla kodlayıcılar arası uyum ölçülmemiştir." : ""; })() + "</p>" +
    '<figure class="fig" style="margin-top:20px">' + diaScheme() + '<figcaption class="fig-take">Şekil 3. Dokuz boyutun kuramsal kaynakları.</figcaption></figure>' +
    "<h3>6.2 Örneklem</h3><p>Her hafta için (i) en çok kurumun verdiği 10 olay ve (ii) kapsama sıralamasında 11–40. sıradaki olaylar " +
    "arasından, kurumlar arası puan farkı ile başlıkların sözcük örtüşmesizliğinin (1 − ortalama Jaccard) toplamına göre ön elemeden " +
    "geçen 8 aday birlikte değerlendirilmiş; bunların içinden anlatısal ayrışma potansiyeli taşıyanlar kodlanmıştır (toplam " + pool + " olay).</p>" +
    "<h3>6.3 Odak boyutlar ve seçim ölçütü</h3><p>Bir boyut, bir olay için ancak (a) kurumların en az yarısında doluysa ve (b) en az iki farklı " +
    "değer alıyorsa “odak boyut” sayılır. Odak boyutlar, dolu değerlerin normalleştirilmiş entropisi H, doluluk oranı c ve boyut ağırlığı w " +
    "(yorumlayıcı boyutlar için daha yüksek: sorumlu ve çözüm 1,2; çerçeve, neden ve ahlaki değer 1,0; başlangıç ve etkilenen 0,8; " +
    "kahraman 0,6; sonuç 0,5) ile puanlanır:</p>" +
    '<div class="eq">s<sub>d</sub> = w<sub>d</sub> · c<sub>d</sub> · H<sub>d</sub>,   H<sub>d</sub> = −Σ p<sub>v</sub> ln p<sub>v</sub> / ln N,   S = Σ<sub>en yüksek 3</sub> s<sub>d</sub></div>' +
    "<p>En az iki odak boyutu olan olaylar S’ye göre sıralanmış ve her hafta en fazla 10 olay gösterilmiştir (" + shown + " olay). " +
    "Görselleştirmeler yalnızca odak boyutları çizer; böylece çoğunluğu “belirtilmiyor” olan bir boyut görsel bir ayrışma gibi " +
    "sunulmaz. Bu seçim, yelpazenin bütününü değil, ayrışmanın en belirgin olduğu durumları temsil eder; amaç keşifseldir.</p>";

  h += sec(7, "İleri analizler") +
    "<p>Yalnızca en az 150 olaya giren ya da en az 1.000 haber başlığı olan kurumlar dahil edilmiştir. Bütün ilişki testleri permütasyonla yapılmıştır (Phipson ve Smyth, 2010; ayrıntılar “İstatistiksel araçlar” başlığında).</p>" +
    "<h3>7.1 Gündem kümelemesi</h3><p>Kurumlar, verdikleri olay kümeleri üzerinden phi korelasyonuyla karşılaştırılmıştır " +
    "(N olay sayısı; örtüşme katsayısının aksine en çok olay veren kurumu herkese yakın göstermez):</p>" +
    '<div class="eq">φ(A, B) = (|E<sub>A</sub> ∩ E<sub>B</sub>|·N − |E<sub>A</sub>|·|E<sub>B</sub>|) / √(|E<sub>A</sub>|·|E<sub>B</sub>|·(N − |E<sub>A</sub>|)·(N − |E<sub>B</sub>|))</div>' +
    "<p>Uzaklık matrisi (1 − φ) ortalama bağlantılı hiyerarşik kümelemeye girdi olarak verilmiş; gündem uzaklığı ile yerleşim farkı " +
    "arasındaki ilişki Mantel testiyle (Mantel, 1967; 9.999 permütasyon) sınanmıştır: r = " + dec(G.mantel_r, 2) +
    ", p = " + dec(G.mantel_p, 2) + ".</p>" +
    "<h3>7.2 Yazma biçiminin temel bileşenleri</h3><p>Her kurum için, siyasi başlıklarda her çerçeveleme yapısının görülme oranından oluşan bir " +
    "vektör standartlaştırılmış ve temel bileşenler analizi uygulanmıştır (Jolliffe ve Cadima, 2016). Birinci bileşenin yerleşimle Spearman (1904) " +
    "ilişkisi ρ = " + dec(P.rho1, 2) + " (permütasyon p = " + dec(P.p1, 3) + ").</p>" +
    "<h3>7.3 Konu modeli</h3><p>Önce Latent Dirichlet Allocation (Blei vd., 2003) denenmiştir. Ortalama sekiz sözcüklük başlıklarda belge başına " +
    "konu karışımı varsayımı işlemediğinden konu tutarlılığı düşük kalmıştır (ortalama NPMI " + (T.lda_npmi != null ? nfmt(T.lda_npmi) : "—") +
    "; Bouma, 2009). Kısa metinler için önerilen Dirichlet çok terimli karışım modeli (GSDMM; Yin ve Wang, 2014) her başlığa tek konu " +
    "atar ve tutarlılığı " + (T.dmm_npmi != null ? nfmt(T.dmm_npmi) : "—") + " düzeyine çıkarmıştır. 40 konu, sözcük listeleri incelenerek 10 temaya " +
    "elle toplanmıştır. Kurumların tema dağılımları Jensen–Shannon ıraksamasıyla (Lin, 1991) karşılaştırılmış, ıraksama ile yerleşim farkı " +
    "yine Mantel testiyle sınanmıştır.</p>" +
    '<div class="eq">JSD(P‖Q) = ½ KL(P‖M) + ½ KL(Q‖M),   M = ½ (P + Q)</div>' +
    "<h3>7.4 İstatistiksel araçlar</h3><p>Sitedeki sayıların arkasındaki testler ve aralıklar, nerede ve nasıl kullanıldıklarıyla:</p><ul>" +
    "<li><b>Spearman sıra korelasyonu</b> (Spearman, 1904): iki ölçünün kurumlar arasındaki ilişkisi; yazma biçiminin birinci bileşeni ile yerleşim " +
    "ve Örüntüler › Genel bakış’taki her ölçü çifti. Değerler sıraya çevrilir, eşit değerler ortalama sırayı alır.</li>" +
    "<li><b>Permütasyon p-değeri</b> (Phipson ve Smyth, 2010): bir ilişkinin şansla açıklanıp açıklanamayacağı. Değerlerden biri rastgele karıştırılır " +
    "(Mantel testi ve temel bileşen ilişkisi için 9.999, Genel bakış için 2.000 kez) ve p = (en az gözlenen kadar güçlü sonuç sayısı + 1) / (karıştırma sayısı + 1) olarak " +
    "hesaplanır; böylece p hiçbir zaman sıfır çıkmaz.</li>" +
    "<li><b>Benjamini-Hochberg q-değeri</b> (Benjamini ve Hochberg, 1995): aynı anda çok sayıda test yapıldığında yanlış keşif oranını denetler. " +
    "Genel bakış’taki ölçü çiftlerinde q &lt; 0,05, tek kaynak merceğindeki bütün kurum × ölçü testlerinde q &lt; 0,01 eşiği kullanılır.</li>" +
    "<li><b>Wilson aralığı</b> (Wilson, 1927): bir payın (k / n) %95 güven aralığı; kör nokta ve anlatı paylarının çizgileri, AI bulgularının kurum ve " +
    "blok payları ve Yönetim’deki kart istatistikleri. Az olaylı paylarda da 0–1 dışına taşmaz.</li>" +
    "<li><b>Cohen kappa</b> (Cohen, 1960): AI incelemesinin sorumluluk çerçevelemesi ile Anlatı haritasındaki “sorumlu tutulan” kodunun aynı " +
    "kurum-olay çiftlerinde şansın ötesinde ne kadar uyuştuğu (Kimi sorumlu tutuyor). 0 şans düzeyinde, 1 tam uyumdur.</li>" +
    "<li><b>AUC</b> (Hanley ve McNeil, 1982): kural tabanlı yüklü dil puanının, AI’nin alıntıladığı başlıkları alıntılamadıklarından ne kadar ayırdığı; " +
    "Mann-Whitney U istatistiğinden hesaplanır, 0,50 şans düzeyidir. %95 aralığı 300 bootstrap örneklemesinden gelir (Efron ve Tibshirani, 1993).</li>" +
    "<li><b>Risk oranı ve güven aralığı</b>: tek kaynak merceğinde bir kurumun bir davranışı (olayı atlama, yüklü başlık, başlığı spottan sert yazma, " +
    "ilk verme) diğer kurumlardan kaç kat sık yaptığı. Her olay ayrı bir katmandır; oran Mantel-Haenszel ortak risk oranıdır (Mantel ve Haenszel, 1959), " +
    "%95 aralığı Greenland-Robins varyansıyla (Greenland ve Robins, 1985), p-değeri süreklilik düzeltmeli Cochran-Mantel-Haenszel testiyle " +
    "(Cochran, 1954; Mantel ve Haenszel, 1959) hesaplanır.</li>" +
    "<li><b>Binom testi</b> (Conover, 1999): kör nokta kuralında bir bloğun olayı az vermesinin şansla açıklanıp açıklanamayacağı; olayın genel verilme " +
    "oranı p ile n<sub>L</sub> kurumdan en fazla k<sub>L</sub> tanesinin vermesi olasılığı %10’un altında olmalıdır (bkz. Kapsama asimetrisi ve kör nokta).</li></ul>" +
    "<p>Bütün hesaplar scikit-learn (Pedregosa vd., 2011) ve SciPy (Virtanen vd., 2020) ile yapılmıştır.</p>";

  h += sec(8, "Renk kodlaması") +
    "<p>Sitede sol kırmızı, sağ mavi gösterilir; bu, ABD medyasının ve Ground News’in kullandığı eşleşmenin tersidir. Kırmızının solla " +
    "ilişkisi Avrupa siyasi geleneğinde 19. yüzyıla uzanır; ABD’deki “kırmızı Cumhuriyetçi” eşleşmesi ise 2000 seçim gecesi yayınlarıyla " +
    "yerleşmiştir (Lippiatt, 2014). İspanya’da yapılan bir deneyde yalnızca rengi değişen bir parti logosu, kırmızı olduğunda 1–10 " +
    "ölçeğinde ortalama 3,31, mavi olduğunda 7,44 konumuna yerleştirilmiştir (Losada Maestre ve Sánchez Medero, 2024). İkiye bölünmüş " +
    "renk haritalarının algılanan kutuplaşmayı artırdığı bulgusu (Furrer vd., 2023) nedeniyle yerleşim sürekli bir renk geçişiyle " +
    "gösterilmiş, renk hiçbir yerde tek bilgi taşıyıcısı olarak kullanılmamıştır. Türkiye’de parti renklerinin bu eksene oturmadığı " +
    "(kırmızının aynı zamanda ulusal bayrağın rengi olması) bir gözlemdir; bunu ölçen hakemli bir çalışmaya rastlanmamıştır.</p>";

  h += sec("v5") + v5Method();
  h += sec(9, "Sınırlılıklar") + "<ol>" +
    "<li><b>Başlık düzeyi:</b> Ölçümler başlıklara ve spotlara dayanır; haber metninin tamamı incelenmemiştir. Başlık-tek yanlılık tahmininin tam metin " +
    "çözümlemesiyle tutarsız olabildiği bilinmektedir (Hamborg, 2023).</li>" +
    "<li><b>Güvenirlik:</b> Anlatı kodlaması tek kodlayıcıyla yapılmıştır; kodlayıcılar arası güvenirlik (ör. Krippendorff’un α’sı; " +
    "Krippendorff, 2018) ölçülmemiştir.</li>" +
    "<li><b>Yerleşim verisi:</b> Kurumların siyasi yerleşimi dışarıdan sağlanmıştır ve doğrulanmamıştır; yerleşime dayanan her bulgu bu varsayıma bağlıdır.</li>" +
    limits5() +
    "<li><b>Seçim yanlılığı:</b> Anlatı haritası ayrışmanın en belirgin olduğu olayları bilerek seçer; bu olaylar tipik değildir.</li></ol>";

  h += sec(10, "Etik ve veri koruma") +
    "<p>Toplama yalnızca kamuya açık başlıkları kapsar ve robots.txt kurallarına uyar. Okur tarafındaki kişiselleştirme (takip listesi, " +
    "okuma geçmişi, özet bildirimleri) yalnızca tarayıcının yerel deposunda tutulur; sunucuya veri gönderilmez.</p>";

  var R = [
    "Benjamini, Y., & Hochberg, Y. (1995). Controlling the false discovery rate: A practical and powerful approach to multiple testing. <i>Journal of the Royal Statistical Society: Series B (Methodological), 57</i>(1), 289–300. https://doi.org/10.1111/j.2517-6161.1995.tb02031.x",
    "Blei, D. M., Ng, A. Y., & Jordan, M. I. (2003). Latent Dirichlet allocation. <i>Journal of Machine Learning Research, 3</i>, 993–1022.",
    "Bouma, G. (2009). Normalized (pointwise) mutual information in collocation extraction. <i>Proceedings of GSCL</i>, 31–40.",
    "Card, D., Boydstun, A. E., Gross, J. H., Resnik, P., & Smith, N. A. (2015). The Media Frames Corpus: Annotations of frames across issues. In <i>Proceedings of the 53rd Annual Meeting of the Association for Computational Linguistics and the 7th International Joint Conference on Natural Language Processing (Volume 2: Short Papers)</i> (pp. 438–444). Association for Computational Linguistics. https://doi.org/10.3115/v1/P15-2072",
    "Cochran, W. G. (1954). Some methods for strengthening the common χ² tests. <i>Biometrics, 10</i>(4), 417–451. https://doi.org/10.2307/3001616",
    "Cohen, J. (1960). A coefficient of agreement for nominal scales. <i>Educational and Psychological Measurement, 20</i>(1), 37–46. https://doi.org/10.1177/001316446002000104",
    "Conover, W. J. (1999). <i>Practical nonparametric statistics</i> (3. bs.). Wiley.",
    "Da San Martino, G., Yu, S., Barrón-Cedeño, A., Petrov, R., & Nakov, P. (2019). Fine-grained analysis of propaganda in news articles. In <i>Proceedings of the 2019 Conference on Empirical Methods in Natural Language Processing and the 9th International Joint Conference on Natural Language Processing (EMNLP-IJCNLP)</i>. Association for Computational Linguistics. https://doi.org/10.18653/v1/D19-1565",
    "de Vreese, C. H. (2005). News framing: Theory and typology. <i>Information Design Journal + Document Design, 13</i>(1), 51–62. https://doi.org/10.1075/idjdd.13.1.06vre",
    "Efron, B., & Tibshirani, R. J. (1993). <i>An introduction to the bootstrap</i>. Chapman & Hall. https://doi.org/10.1007/978-1-4899-4541-9",
    "Entman, R. M. (1993). Framing: Toward clarification of a fractured paradigm. <i>Journal of Communication, 43</i>(4), 51–58. https://doi.org/10.1111/j.1460-2466.1993.tb01304.x",
    "Furrer, R. A., Schloss, K. B., Lupyan, G., Niedenthal, P. M., & Wood, A. (2023). Red and blue states: Dichotomized maps mislead and reduce perceived voting influence. <i>Cognitive Research: Principles and Implications</i>.",
    "Gamson, W. A., & Modigliani, A. (1989). Media discourse and public opinion on nuclear power: A constructionist approach. <i>American Journal of Sociology, 95</i>(1), 1–37. https://doi.org/10.1086/229213",
    "Gigerenzer, G., Gaissmaier, W., Kurz-Milcke, E., Schwartz, L. M., & Woloshin, S. (2007). Helping doctors and patients make sense of health statistics. <i>Psychological Science in the Public Interest, 8</i>(2), 53–96. https://doi.org/10.1111/j.1539-6053.2008.00033.x",
    "Greenland, S., & Robins, J. M. (1985). Estimation of a common effect parameter from sparse follow-up data. <i>Biometrics, 41</i>(1), 55–68. https://doi.org/10.2307/2530643",
    "Ground News. (t.y.). <i>Rating system</i>. https://ground.news/rating-system",
    "Hamborg, F. (2023). <i>Revealing media bias in news articles: NLP techniques for automated frame analysis</i>. Springer. https://doi.org/10.1007/978-3-031-17693-7",
    "Hamborg, F., Zhukova, A., & Gipp, B. (2019). Automated identification of media bias by word choice and labeling in news articles. In <i>2019 ACM/IEEE Joint Conference on Digital Libraries (JCDL)</i> (pp. 196–205). IEEE. https://doi.org/10.1109/JCDL.2019.00036",
    "Hanley, J. A., & McNeil, B. J. (1982). The meaning and use of the area under a receiver operating characteristic (ROC) curve. <i>Radiology, 143</i>(1), 29–36. https://doi.org/10.1148/radiology.143.1.7063747",
    "Iyengar, S. (1991). <i>Is anyone responsible? How television frames political issues</i>. University of Chicago Press. https://doi.org/10.7208/chicago/9780226388533.001.0001",
    "Jolliffe, I. T., & Cadima, J. (2016). Principal component analysis: A review and recent developments. <i>Philosophical Transactions of the Royal Society A, 374</i>(2065), 20150202.",
    "Krippendorff, K. (2018). <i>Content analysis: An introduction to its methodology</i> (4. bs.). Sage.",
    "Lin, J. (1991). Divergence measures based on the Shannon entropy. <i>IEEE Transactions on Information Theory, 37</i>(1), 145–151.",
    "Lippiatt, G. (2014). Liberal Party colours. <i>Journal of Liberal History, 84</i>, 36–40.",
    "Losada Maestre, R., & Sánchez Medero, R. (2024). Color war: Does color influence the perception of political messages? <i>Psychological Reports, 127</i>(1), 235–255.",
    "Mantel, N. (1967). The detection of disease clustering and a generalized regression approach. <i>Cancer Research, 27</i>(2), 209–220.",
    "Mantel, N., & Haenszel, W. (1959). Statistical aspects of the analysis of data from retrospective studies of disease. <i>Journal of the National Cancer Institute, 22</i>(4), 719–748. https://doi.org/10.1093/jnci/22.4.719",
    "Moynihan, R., Bero, L., Ross-Degnan, D., Henry, D., Lee, K., Watkins, J., Mah, C., & Soumerai, S. B. (2000). Coverage by the news media of the benefits and risks of medications. <i>New England Journal of Medicine, 342</i>(22), 1645–1650. https://doi.org/10.1056/NEJM200006013422206",
    "Pedregosa, F., vd. (2011). Scikit-learn: Machine learning in Python. <i>Journal of Machine Learning Research, 12</i>, 2825–2830.",
    "Phipson, B., & Smyth, G. K. (2010). Permutation p-values should never be zero: Calculating exact p-values when permutations are randomly drawn. <i>Statistical Applications in Genetics and Molecular Biology, 9</i>(1), Article 39. https://doi.org/10.2202/1544-6115.1585",
    "Piskorski, J., Stefanovitch, N., Da San Martino, G., & Nakov, P. (2023). SemEval-2023 Task 3: Detecting the category, the framing, and the persuasion techniques in online news in a multi-lingual setup. In <i>Proceedings of the 17th International Workshop on Semantic Evaluation (SemEval-2023)</i>. Association for Computational Linguistics. https://doi.org/10.18653/v1/2023.semeval-1.317",
    "Salton, G., & Buckley, C. (1988). Term-weighting approaches in automatic text retrieval. <i>Information Processing & Management, 24</i>(5), 513–523.",
    "Scheufele, D. A. (1999). Framing as a theory of media effects. <i>Journal of Communication, 49</i>(1), 103–122. https://doi.org/10.1111/j.1460-2466.1999.tb02784.x",
    "Semetko, H. A., & Valkenburg, P. M. (2000). Framing European politics: A content analysis of press and television news. <i>Journal of Communication, 50</i>(2), 93–109. https://doi.org/10.1111/j.1460-2466.2000.tb02843.x",
    "Shanahan, E. A., Jones, M. D., & McBeth, M. K. (2018). How to conduct a Narrative Policy Framework study. <i>The Social Science Journal, 55</i>(3), 332–345. https://doi.org/10.1016/j.soscij.2017.12.002",
    "Spearman, C. (1904). The proof and measurement of association between two things. <i>The American Journal of Psychology, 15</i>(1), 72–101. https://doi.org/10.2307/1412159",
    "Virtanen, P., vd. (2020). SciPy 1.0: Fundamental algorithms for scientific computing in Python. <i>Nature Methods, 17</i>, 261–272.",
    "Wilson, E. B. (1927). Probable inference, the law of succession, and statistical inference. <i>Journal of the American Statistical Association, 22</i>(158), 209–212. https://doi.org/10.1080/01621459.1927.10502953",
    "Yin, J., & Wang, J. (2014). A Dirichlet multinomial mixture model-based approach for short text clustering. <i>Proceedings of the 20th ACM SIGKDD</i>, 233–242."
  ];
  var parts = h.split("\u0001"), P = { intro: parts[0] };
  for (var pi = 1; pi < parts.length; pi += 2) P[parts[pi]] = parts[pi + 1];
  var nonum = function (x) { return x.replace(/<h3>\d\.\d /g, "<h3>"); };
  return {
    intro: P.intro + "<h3>Araştırma soruları</h3>" + P[1],
    veri: nonum(P[2]) + P.v5 + "<h3>Renk kodlaması</h3>" + P[8] + "<h3>Etik ve veri koruma</h3>" + P[10],
    olay: P[3] + '<h3 id="s5">Kapsama asimetrisi ve kör nokta</h3>' + P[5],
    dil: P[4] + "<h3>İleri analizler</h3>" + nonum(P[7]),
    anlati: nonum(P[6]),
    sinir: P[9],
    refs: R
  };
}

/* ---- diagrams: drawn as SVG strings so they inherit the theme tokens */
function dBox(x, y, w, h, t, sub, o) {
  o = o || {};
  return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="var(--surface)" stroke="' +
    (o.hi ? "var(--cy)" : "var(--line2)") + '" stroke-width="' + (o.hi ? 1.6 : 1) + '"/>' +
    '<text x="' + (x + 12) + '" y="' + (y + 22) + '" font-size="13" font-weight="600" fill="var(--ink)">' + t + "</text>" +
    (sub ? '<text x="' + (x + 12) + '" y="' + (y + 40) + '" font-size="13" fill="var(--muted)" font-family="var(--ff-m)">' + sub + "</text>" : "");
}
function dArrow(x1, y1, x2, y2) {
  return '<path d="M' + x1 + " " + y1 + " L" + x2 + " " + y2 + '" stroke="var(--ink2)" stroke-width="1.2" fill="none" marker-end="url(#ah)"/>';
}
var DDEFS = '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
  '<path d="M0 0 L10 5 L0 10 z" fill="var(--ink2)"/></marker></defs>';
function diaPipeline() {
  var m = D.meta.counts, f = function (n) { return (+n).toLocaleString("tr"); };
  var W = 760, bw = 155, bh = 54, g = 40;
  var r1 = [["Site haritaları", (D.FD || []).length + " kurum"], ["Pencere + filtre", fmtD(DAYS[0] + "T00:00") + " – " + fmtD(DAYS[DAYS.length - 1] + "T00:00")],
    ["Başlık + zaman", f(m.articles) + " başlık"], ["Puanlama", "0–100 · yapılar"]];
  var s = '<svg class="xdia" viewBox="0 0 ' + W + ' 330" role="img" aria-label="Veri hattı">' + DDEFS;
  r1.forEach(function (b, i) { var x = 10 + i * (bw + g); s += dBox(x, 20, bw, bh, b[0], b[1]); if (i) s += dArrow(x - g + 4, 47, x - 4, 47); });
  var px = 10 + 3 * (bw + g) + bw / 2;
  s += '<path d="M' + px + " 78 L" + px + " 104 L" + (10 + bw / 2) + " 104 L" + (10 + bw / 2) + ' 176" stroke="var(--ink2)" stroke-width="1.2" fill="none" marker-end="url(#ah)"/>';
  s += dBox(10, 180, bw, bh, "Kümeleme", "TF-IDF · 48 sa") + dArrow(10 + bw + 4, 207, 10 + bw + g - 4, 207) +
    dBox(10 + bw + g, 180, bw, bh, "Olaylar", f(D.nE) + " · ≥5 kurum", { hi: 1 });
  var outs = [["Kör nokta", D.E.filter(function (e) { return e.bs; }).length + " olay", 120],
    ["Anlatı", NW.filter(function (w) { return w.k !== "v1"; }).reduce(function (t, w) { return t + w.keys.length; }, 0) + " olay", 190],
    ["İleri analiz", "kümeleme · PCA · konu", 260]];
  var ox = 480, sx = 10 + 2 * bw + g + 4;
  outs.forEach(function (o) {
    s += '<path d="M' + sx + " 207 C" + (sx + 60) + " 207 " + (ox - 60) + " " + (o[2] + 27) + " " + (ox - 4) + " " + (o[2] + 27) +
      '" stroke="var(--ink2)" stroke-width="1.2" fill="none" marker-end="url(#ah)"/>' + dBox(ox, o[2], 230, bh, o[0], o[1]);
  });
  return s + "</svg>";
}
function diaBlind(raw, fin, finL) {
  var W = 760, s = '<svg class="xdia" viewBox="0 0 ' + W + ' 300" role="img" aria-label="Kör nokta karar akışı">' + DDEFS;
  s += dBox(10, 20, 190, 54, "Olay", "≥4 kurum · " + D.nE.toLocaleString("tr"));
  s += dArrow(204, 47, 246, 47) + dBox(250, 20, 230, 54, "Taraf oranları normalleştir", "p̂ = k / n etkin");
  s += dArrow(484, 47, 526, 47) + dBox(530, 20, 220, 54, "GN koşulları 1–3", "az kaynak · pay eşiği");
  s += dArrow(640, 78, 640, 124) + dBox(530, 128, 220, 54, "Binom testi", "P(X ≤ k) < 0,10");
  s += dArrow(640, 186, 640, 228) + dBox(530, 232, 220, 54, "Kör nokta", fin + " olay · " + finL + " sol, " + (fin - finL) + " sağ", { hi: 1 });
  s += dArrow(526, 155, 300, 155) + dBox(80, 128, 216, 54, "Kör nokta değil", "şansla açıklanabilir");
  s += '<rect x="10" y="232" width="350" height="54" rx="10" fill="none" stroke="var(--hot)" stroke-dasharray="4 4"/>' +
    '<text x="24" y="254" font-size="13" font-weight="600" fill="var(--hot)">Karşılaştırma: ham sayım</text>' +
    '<text x="24" y="272" font-size="13" fill="var(--muted)" font-family="var(--ff-m)">bir blok hiç yoksa → ' + orN(raw) + " olay</text>";
  return s + "</svg>";
}
function diaScheme() {
  var W = 760, s = '<svg class="xdia" viewBox="0 0 ' + W + ' 250" role="img" aria-label="Kodlama şeması">' + DDEFS;
  var groups = [["Entman · sorun tanımı", ["frame", "cons"], 10], ["Entman · nedensel yorum", ["cause", "blame", "start"], 200],
    ["Entman · ahlak + çözüm", ["moral", "sol"], 390], ["APÇ · karakterler", ["hero", "aff"], 580]];
  s += dBox(255, 10, 250, 46, "Kurumun başlığı", "bir olay × bir kurum", { hi: 1 });
  groups.forEach(function (g) {
    s += '<path d="M380 56 C380 80 ' + (g[2] + 85) + " 70 " + (g[2] + 85) + ' 96" stroke="var(--ink2)" stroke-width="1" fill="none" marker-end="url(#ah)"/>';
    s += '<text x="' + g[2] + '" y="116" font-size="10.5" fill="var(--cy)" font-family="var(--ff-m)" letter-spacing=".06em">' + g[0].toLocaleUpperCase("tr") + "</text>";
    g[1].forEach(function (d, i) {
      s += '<rect x="' + g[2] + '" y="' + (126 + i * 40) + '" width="170" height="32" rx="8" fill="var(--surface)" stroke="var(--line2)"/>' +
        '<text x="' + (g[2] + 10) + '" y="' + (147 + i * 40) + '" font-size="13" fill="var(--ink)">' + NDL[d] + "</text>";
    });
  });
  return s + "</svg>";
}

/* ====================================================== 2.0 · brand layer
   Implements the accepted proposal ("Route Aylin" + rebrand deck):
   newsprint & ink, Newsreader headlines, Plex for interface and numbers,
   three devices (the seam, the marked word, the shared band), five-section
   navigation, the split card on home / event / compare, six-axis rows on
   outlet pages, a visible "Düzeltme iste" everywhere, and v1 linked, never
   edited. Logo files are the deck's own outlined SVGs. */
var V1URL = "https://claude.ai/artifact/NPsSsUWZJU5uQaY2Q6TRzs";
var LOGO = window.CM_LOGO || {};
function svgURI(s) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s); }

/* ---------------------------------------------------------------- nav */
var NAV; /* defined in v7/core.js */
var SUB = {
  "/olaylar": [["/olaylar", "liste", "Tüm olaylar"], ["/olaylar", "kor", "Kör noktalar"], ["/olaylar", "ilan", "Resmî ilanlar"]],
  "/kurumlar": [["/kurumlar", "liste", "Kurumlar"], ["/kurumlar", "karsilastir", "Karşılaştır"], ["/kurumlar", "siyaset", "Siyaset"], ["/kurumlar", "kayit", "Kayıt ve güven"]],
  "/benim": [["/benim", "akis", "Size özel"], ["/benim", "denge", "Haber dengem"], ["/benim", "takip", "Takip ettiklerim"]]
};
var DETAILP = ["/olay", "/kurum", "/konu", "/ara"];
function navGroup(path) {
  if (path === "/benim") return "/benim";
  for (var i = 0; i < NAV.length; i++) if (NAV[i][0] === path || NAV[i][2].indexOf(path) >= 0) return NAV[i][0];
  return null;
}
function navHTML(path, over, tab) {
  var g = navGroup(path);
  var items = NAV.map(function (n) {
    return '<li><a class="xnav-a' + (n[0] === g ? " on" : "") + '" href="#' + n[0] + '" title="' + esc(NAV_SUB[n[0]] || "") + '"' + (n[0] === g ? ' aria-current="page"' : "") + ">" + n[1] + "</a></li>";
  }).join("");
  var mob = NAV.map(function (n) { return '<a href="#' + n[0] + '" class="' + (n[0] === g ? "is-active" : "") + '"><span>' + n[1] + '</span><small class="msub">' + esc(NAV_SUB[n[0]] || "") + "</small></a>"; }).join("") +
    '<a href="#/benim" class="' + (g === "/benim" ? "is-active" : "") + '"><span>Benim</span></a><a href="#/ara"><span>Ara</span></a>' +
    '<button type="button" class="mobtheme theme-t" aria-label="Açık/koyu tema">Açık / koyu tema</button>';
  var h = '<header class="navbar xnav" id="nav"><div class="navrow">' +
    '<a class="brand" href="#/" aria-label="Çapraz Manşet, giriş"><span class="xlogo" aria-hidden="true">' + (LOGO.b1 || "") + '</span></a>' +
    '<nav class="pill-nav" aria-label="Ana gezinme"><ul class="xnav-l">' + items + "</ul></nav>" +
    '<div class="navtools">' +
      '<a class="navq" href="#/ara" data-qs aria-haspopup="dialog" aria-keyshortcuts="' + (MAC ? "Meta" : "Control") + '+K">Olay, kurum, konu ara<kbd aria-hidden="true">' + (MAC ? "⌘K" : "Ctrl K") + "</kbd></a>" +
      '<a class="xutil xnav-pill' + (g === "/benim" ? ' on" aria-current="page' : "") + '" href="#/benim">Benim</a>' +
      '<a class="icobtn navqi" href="#/ara" data-qs aria-haspopup="dialog" aria-label="Ara"><svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="6.5" cy="6.5" r="4.3"/><path d="m9.8 9.8 3.4 3.4"/></svg></a>' +
      '<button class="icobtn" id="theme" aria-label="Açık/koyu tema"><svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M7.5 1.6a5.9 5.9 0 1 0 5.9 5.9 4.6 4.6 0 0 1-5.9-5.9Z"/></svg></button>' +
      '<button class="icobtn burger" id="burger" aria-label="Menü" aria-expanded="false"><svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 4.5h11M2 10.5h11"/></svg></button>' +
    "</div></div>" + '<div class="mobmenu" id="mobmenu">' + mob + "</div></header>";
  var sub = g && SUB[g];
  if (sub && DETAILP.indexOf(path) < 0) {
    h += '<div class="subnav"><div class="subrow">' + sub.map(function (s) {
      var on = s[0] === path && (s[1] === null || s[1] === tab);
      return '<a class="subtab' + (on ? " on" : "") + '" href="#' + s[0] + (s[1] ? (s[0] === "/oruntu" ? "?q=" : "?t=") + s[1] : "") + '"' + (on ? ' aria-current="page"' : "") + ">" + s[2] + "</a>";
    }).join("") + "</div></div>";
  }
  return h;
}

/* --------------------------------------------------------- the devices */
var TRSTOP = {};
("ve ile de da ki mi mı mu mü bir bu şu o için gibi daha çok en ne ya veya hem değil var yok olan oldu olarak sonra önce son " +
 "dakika flaş flas yeni haber haberi haberleri açıklandı açıklama açıkladı belli oldu gelişme gündem işte nedir nasıl kim neden " +
 "kimdir kaç hangi ne zaman tüm iki üç kadar göre ilk büyük video galeri canlı izle aldı verdi etti eden yaptı geldi").split(" ")
  .forEach(function (w) { TRSTOP[w] = 1; });
function trLow(s) { return String(s).toLocaleLowerCase("tr"); }
function htoks(t) {
  return String(t || "").split(/\s+/).map(function (raw) {
    var core = raw.replace(/^[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû'’]+|[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû'’]+$/g, "");
    core = core.replace(/^['’]+|['’]+$/g, "");
    var base = core.split(/['’]/)[0];
    var norm = trLow(base).replace(/[^a-zçğıöşüâîû0-9]/g, "");
    return { raw: raw, core: core, norm: norm, stem: v3on("stemMatch") ? CM3.stemTR(core) : norm.length > 5 ? norm.slice(0, 5) : norm,
      content: norm.length >= 3 && /[a-zçğıöşü]/.test(norm) && !TRSTOP[norm] };
  }).filter(function (t) { return t.core; });
}
/* Whether a token is among the words the scorer matched in this headline. */
function loadedIn(a) {
  var w = {}; (a.e || []).forEach(function (e) { String(e[1] || "").split(/,\s*/).forEach(function (s) { w[trLow(s).trim()] = 1; }); });
  return function (t) { return Object.keys(w).some(function (s) { return s && (trLow(t.core).indexOf(s) >= 0 || s.indexOf(t.norm) >= 0); }); };
}
/* Shared words and the words that differ, suffix-aware: an apostrophe suffix
   is stripped (İspanya’da = İspanya’nın) and words are compared on a
   five-letter stem, so case endings do not count as framing. */
function compareHeads(a, b) {
  var A = htoks(a.t), B = htoks(b.t);
  var sa = {}, sb = {};
  A.forEach(function (t) { if (t.content) sa[t.stem] = 1; });
  B.forEach(function (t) { if (t.content) sb[t.stem] = 1; });
  var shared = [], seen = {};
  A.forEach(function (t) { if (t.content && sb[t.stem] && !seen[t.stem]) { seen[t.stem] = 1; shared.push(t.core); } });
  var pick = function (T, other, src) {
    var loaded = loadedIn(src), seenS = {};
    return T.filter(function (t) { if (!t.content || other[t.stem] || seenS[t.stem]) return false; seenS[t.stem] = 1; return true; })
      .map(function (t) {
        return { t: t, s: (loaded(t) ? 100 : 0) + t.norm.length };
      }).sort(function (x, y) { return y.s - x.s; }).slice(0, 2).map(function (x) { return x.t.core; });
  };
  return { shared: shared.slice(0, 5), markA: pick(A, sb, a), markB: pick(B, sa, b) };
}
/* The words come from compareHeads, so they are compared with the same tokens: "Belediye" never matches inside "Belediyesi'ne". */
function markText(t, words) {
  var left = (words || []).slice();
  return String(t || "").split(/(\s+)/).map(function (raw) {
    var tok = htoks(raw)[0], i = tok ? left.indexOf(tok.core) : -1;
    if (i < 0) return esc(raw);
    left.splice(i, 1);
    var at = raw.indexOf(tok.core);
    return esc(raw.slice(0, at)) + '<mark class="mw">' + esc(tok.core) + "</mark>" + esc(raw.slice(at + tok.core.length));
  }).join("");
}
function artOf(e, s) {
  var as = e.a.map(function (i) { return ART[i]; }).filter(function (a) { return a && a.s === s; });
  return as.sort(function (x, y) { return x.d.localeCompare(y.d); })[0];
}
function defaultPair(e) {
  var ss = e.s.filter(function (s) { return SRC[s] && SRC[s].lean != null && artOf(e, s); })
    .sort(function (x, y) { return SRC[x].lean - SRC[y].lean; });
  return ss.length >= 2 ? [ss[0], ss[ss.length - 1]] : null;
}
var SPLITPAIR = {};
function toneLine(a, b) { return "Yüklü dil puanı: " + srcName(a.s) + " " + a.v + ", " + srcName(b.s) + " " + b.v; }
function splitCard(e, pair, opt) {
  opt = opt || {};
  pair = pair || SPLITPAIR[e.i] || defaultPair(e);
  if (!pair) return "";
  var a = artOf(e, pair[0]), b = artOf(e, pair[1]);
  if (!a || !b) return "";
  var cmp = compareHeads(a, b);
  var side = function (s) { var sd = bloc(s); return { sd: sd, w: SIDE[sd], c: lean(SRC[s] ? SRC[s].lean : null) }; };
  var sa = side(a.s), sb = side(b.s);
  var nm = function (s) { return srcName(s).toLocaleUpperCase("tr"); };
  var panel = function (art, sd, marks, cls) {
    return '<div class="xsp-p ' + cls + '" style="--lean:' + sd.c + '" aria-label="' + esc(srcName(art.s) + ", " + sd.w.toLocaleLowerCase("tr") + ": " + art.t) + '">' +
      '<p class="xsp-o">' + esc(nm(art.s)) + " · " + esc(sd.w.toLocaleUpperCase("tr")) + (SRC[art.s] && SRC[art.s].lean != null ? ' <span class="num">' + SRC[art.s].lean + "</span>" : "") + "</p>" +
      '<p class="xsp-h">' + (opt.link === false ? markText(art.t, marks) :
        '<a href="' + esc(artUrl(art)) + '" target="_blank" rel="noopener">' + markText(art.t, marks) + "</a>") + "</p></div>";
  };
  var band = '<div class="xsp-band" aria-label="' + esc("Ortak kelimeler: " + (cmp.shared.join(" ") || "yok")) + '">' +
    '<span class="xsp-bl">ORTAK OLAN</span><span class="xsp-bw">' + (cmp.shared.length ? esc(cmp.shared.join(" ")) : "ortak kelime yok") + "</span></div>";
  return '<div class="xsplit' + (opt.small ? " small" : "") + '" data-e="' + e.i + '">' + panel(a, sa, cmp.markA, "top") + band + panel(b, sb, cmp.markB, "bot") + "</div>";
}
/* The coded narratives of an event (null for the many events without any). */
function narrOf(e) { var k = NBYEV[e.i]; return k && narrOk(k) && D.N[k] || null; }
function narrVal(r, d) { var v = String(r && r[d] || "").trim(); return UNSET(v) ? "" : v; }
/* The two outlets that chose differently on the most dimensions: {c, a, b}, or null below two. */
function farPair(n) {
  var best = null, dims = v7Dims(n);
  n.rows.forEach(function (x, i) {
    n.rows.slice(i + 1).forEach(function (y) {
      var c = dims.filter(function (d) { var p = narrVal(x, d), q = narrVal(y, d); return p && q && p !== q; }).length;
      if (!best || c > best.c) best = { c: c, a: x, b: y };
    });
  });
  return best && best.c >= 2 ? best : null;
}
/* The headline to show for an outlet: the coded one when it has a row (without a link if the event no longer lists it), else its first. */
function vsArt(e, n, s) {
  var row = n && n.rows.filter(function (x) { return x.s === s; })[0], a;
  if (!e) return row && { s: s, t: row.hl || "" };
  a = row && e.a.map(function (i) { return ART[i]; }).filter(function (x) { return x && x.s === s && x.t === row.hl; })[0];
  return a || row && { s: s, t: row.hl || "" } || artOf(e, s);
}
/* Outlets a reader can compare on an event: those it lists, plus any with a coded headline. */
function vsOutlets(e) {
  var n = narrOf(e), l = e.s.concat(n ? n.rows.map(function (x) { return x.s; }) : []);
  return l.filter(function (s, i) { return l.indexOf(s) === i && SRC[s] && vsArt(e, n, s); });
}
/* The pair an event opens with: the two furthest narratives where they are coded, else the furthest-left and furthest-right outlet. */
function introPair(e, n) {
  if (n === undefined) n = e && narrOf(e);
  var f = n && farPair(n), ln = function (s) { return SRC[s].lean == null ? 999 : SRC[s].lean; };
  if (f && SRC[f.a.s] && SRC[f.b.s] && vsArt(e, n, f.a.s) && vsArt(e, n, f.b.s))
    return [f.a.s, f.b.s].sort(function (x, y) { return ln(x) - ln(y); });
  return e ? defaultPair(e) : null;
}
/* Title, note and the side-by-side panel for one pair. n: the narrative to read, when the page is about a given one.
   step: each side gets previous/next buttons (v2cAfter wires them); narrow screens then always stack the sides, so the buttons fit and stay put. */
function vsBlock(e, pair, n, step) {
  if (n === undefined) n = narrOf(e);
  var a = vsArt(e, n, pair[0]), b = vsArt(e, n, pair[1]); if (!a || !b) return "";
  var f = n && farPair(n), is = function (p) { return p && p.slice().sort().join() === pair.slice().sort().join(); };
  var far = f && is([f.a.s, f.b.s]), ends = !far && e && is(defaultPair(e));
  var cmp = compareHeads(a, b);
  /* a coded answer describes one headline; it is shown only beside that headline */
  var row = function (x) { return n && n.rows.filter(function (w) { return w.s === x.s && w.hl === x.t; })[0]; }, ra = row(a), rb = row(b);
  var col = function (s) { return lean(SRC[s] ? SRC[s].lean : null); };
  var nav = function (k) {
    var b = function (d, w, g) { return '<button type="button" data-step="' + d + '" aria-label="' + k + ". kurum: " + w + '" aria-keyshortcuts="' + (d < 0 ? "ArrowLeft" : "ArrowRight") + '">' + g + "</button>"; };
    return step ? '<span class="xvs-nav">' + b(-1, "önceki", "‹") + b(1, "sonraki", "›") + "</span>" : "";
  };
  var head = function (x, marks, k) {
    var l = SRC[x.s] && SRC[x.s].lean, t = markText(x.t, marks);
    return '<div class="xvs-p" style="--lean:' + col(x.s) + '"><p class="xvs-o">' + esc(srcName(x.s).toLocaleUpperCase("tr")) + " · " +
      esc(SIDE[bloc(x.s)].toLocaleUpperCase("tr")) + (l != null ? ' <span class="num">' + l + "</span>" : "") + "</p>" + nav(k) + '<p class="xvs-t">' +
      (x.i != null ? '<a href="' + esc(artUrl(x)) + '" target="_blank" rel="noopener">' + t + "</a>" : t) + "</p></div>";
  };
  var rows = !ra && !rb ? "" : v7Dims(n).map(function (d) {
    var p = narrVal(ra, d), q = narrVal(rb, d); if (!p && !q) return "";
    var val = function (v, s) {
      return '<span class="xvs-v' + (p && q && p !== q ? " diff" : v ? "" : " none") + '" style="--lean:' + col(s) + '"><span class="visually-hidden">' + esc(srcName(s)) + ": </span><b>" +
        esc(v || "başlıkta yok") + "</b></span>";
    };
    return '<div class="xvs-r"><span class="xvs-d">' + esc(NDL[d] || d) + "</span>" + val(p, a.s) + val(q, b.s) + "</div>";
  }).join("");
  return '<div class="xsec-h"><h2>' + (far ? "En uzak iki anlatı" : ends ? "En soldaki ve en sağdaki kurum" : "Seçtiğiniz iki başlık") + "</h2>" +
    (rows && n.status === "agent_coded" ? yzBadge() : "") + "</div>" +
    (far ? '<p class="xvs-n">' + f.c + " boyutta farklı seçim yapan iki kurum. Aynı olay, iki ayrı hikâye.</p>" : "") +
    '<div class="xvs' + (step || Math.max(a.t.length, b.t.length) > 75 ? " long" : "") + '" style="--la:' + col(a.s) + ";--lb:" + col(b.s) + '"' + (e ? ' data-e="' + esc(e.i) + '"' : "") + ">" +
    '<div class="xvs-h">' + head(a, cmp.markA, 1) + head(b, cmp.markB, 2) + "</div>" +
    '<p class="xvs-c"><span>ORTAK OLAN</span> <b>' + (cmp.shared.length ? esc(cmp.shared.join(" ")) : "ortak kelime yok") + "</b></p>" + rows + "</div>";
}
/* Redraw the panel around the step buttons: their nodes stay, so focus stays on the one in use. */
function vsSwap(box, html) {
  var t = document.createElement("div"); t.innerHTML = html;
  var o = box.querySelector(".xvs"), n = t.querySelector(".xvs");
  if (!n || !o || !o.querySelector(".xvs-nav")) { box.innerHTML = html; return; }
  var np = n.querySelectorAll(".xvs-p");
  o.style.cssText = n.style.cssText;
  o.querySelectorAll(".xvs-p").forEach(function (p, i) {
    p.style.cssText = np[i].style.cssText;
    [".xvs-o", ".xvs-t"].forEach(function (c) { p.querySelector(c).replaceWith(np[i].querySelector(c)); });
  });
  while (o.children[1]) o.children[1].remove();
  while (n.children[1]) o.appendChild(n.children[1]);
  [].slice.call(box.children).forEach(function (c) { if (c !== o) c.remove(); });
  while (t.firstChild !== n) box.insertBefore(t.firstChild, o);
}
function splitBlock(e) {
  var pair = SPLITPAIR[e.i] || introPair(e);
  if (!pair) return "";
  var opts = vsOutlets(e).sort(function (x, y) { return (SRC[x].lean == null ? 999 : SRC[x].lean) - (SRC[y].lean == null ? 999 : SRC[y].lean); });
  var sel = function (id, cur) {
    return '<select id="' + id + '" aria-label="' + (id === "spA" ? "Birinci kurum" : "İkinci kurum") + '">' + opts.map(function (s) {
      return '<option value="' + s + '"' + (s === cur ? " selected" : "") + ">" + esc(srcName(s)) + " · " + SIDE[bloc(s)] + "</option>"; }).join("") + "</select>";
  };
  var flagged = (lsGet("cm2-markflags", []) || []).some(function (f) { return f.e === e.i; });
  return '<section class="xspwrap" id="spwrap"><div id="spcard">' + vsBlock(e, pair, undefined, opts.length > 2) + '</div><p class="visually-hidden" id="spsay" role="status"></p>' +
    '<div class="xsp-ctl"><span class="eyebrow">Başka iki kurumu karşılaştır</span>' +
    '<label class="xsmall">1. kurum ' + sel("spA", pair[0]) + '</label><label class="xsmall">2. kurum ' + sel("spB", pair[1]) + "</label>" + shareBtn(olayRoute(e)) + "</div>" +
    '<div class="xsp-leg"><span>Altı çizili kelimeler ötekinin başlığında yok; her başlıkta en çok iki kelime işaretlenir. Başlıklar kısaltılmaz.</span>' +
    '<button class="xflag' + (flagged ? " on" : "") + '" id="markflag">' + (flagged ? "Bildirildi — teşekkürler" : "Bu işaret yanlış mı?") + "</button></div></section>";
}

/* -------------------------------------------------------- spectrum strip */
function specStrip(e) {
  var dots = e.s.filter(function (s) { return SRC[s] && SRC[s].lean != null; }).map(function (s) {
    var sd = bloc(s);
    return '<i class="' + sd + '" style="left:' + SRC[s].lean + '%" title="' + esc(srcName(s) + " · " + SIDE[sd] + " · " + SRC[s].lean) + '"></i>';
  }).join("");
  return '<div class="xspec" role="img" aria-label="' + esc("Veren kurumlar: " + e.s.map(srcName).join(", ")) + '">' +
    '<span class="xspec-l">Sol</span><div class="xspec-t">' + dots + '</div><span class="xspec-r">Sağ</span></div>';
}
function sCard(e, size) {
  var href = "#/olay?e=" + e.i;
  var tl = function (tag) { return "<" + tag + '><a class="xstretch" href="' + href + '">' + esc(e.t) + "</a></" + tag + ">"; };
  if (size === "compact") {
    return '<div class="xcard compact">' + tl("h4") + '<div class="xdom">' + domLine(e) + " " + bsBadge(e) + "</div></div>";
  }
  var meta = '<div class="xmeta">' + tpChips(e, 2) + '<span class="xpl">' + esc(e.pl || "") + "</span>" +
    '<span class="xdt">' + fmtD(e.l) + "</span></div>";
  return '<div class="xcard">' + meta + tl("h3") + v3diffLine(e) + bg7CardLine(e) + specStrip(e) + '<div class="xdom">' + domLine(e) + " " + bsBadge(e) + "</div></div>";
}

/* ---------------------------------------------------------------- home */
function leadEvent() {
  var by = briefDays(), days = Object.keys(by).filter(function (d) { return by[d].length >= 3; }).sort();
  for (var i = days.length - 1; i >= 0; i--) {
    var c = by[days[i]].filter(function (e) { var v = covOf(e); return v[0] && v[2] && defaultPair(e); })
      .sort(function (a, b) { return b.s.length - a.s.length; });
    if (c.length) return c[0];
  }
  return D.E[0];
}
/* ---------------------------------------------------------------- event */
/* --------------------------------------------------------------- outlet */
function sixRows(list) {
  /* list: [[slug, colour]] — one or two outlets on the same six bipolar rows */
  return '<div class="xsix">' + AXES6.map(function (ax) {
    var dots = list.map(function (o, i) {
      var p = SRC[o[0]], v = p ? p[ax[0]] : null;
      return v == null ? "" : '<i style="left:' + v + "%;--c:" + o[1] + '" class="d' + i + '" title="' + esc(srcName(o[0]) + " · " + v) + '"></i>';
    }).join("");
    var vals = list.map(function (o) { var p = SRC[o[0]]; return p && p[ax[0]] != null ? p[ax[0]] : "—"; }).join(" · ");
    return '<div class="xsix-r"><div class="xsix-n">' + esc(ax[1]) + '</div><span class="xsix-p">' + esc(ax[2]) + '</span>' +
      '<div class="xsix-t">' + dots + '</div><span class="xsix-p r">' + esc(ax[3]) + '</span><span class="num xsix-v">' + vals + "</span></div>";
  }).join("") + "</div>";
}
function pgSource(q) {
  var k = q.s, reg = SRC[k], st = STAT[k], p = reg || { n: srcName(k) }; /* not in the register: the page keeps what its headlines give */
  if (!st) return '<div class="wrap page"><div class="phead"><h1>Kurum bulunamadı</h1><p class="lede"><a class="lnk" href="#/kurumlar">Kurum listesine dön</a></p></div></div>';
  var sd = sideOf(k), placed = p.lean != null, o = ownOf(k), name = esc(p.n);
  var chip = '<span class="xlean ' + (placed ? sd : "none") + '">' + glossTerms(placed ? SIDE[sd] + " · yerleşim " + p.lean + "/100" : "Yerleşimsiz · yerleşim kaydı yok") + "</span>";
  var h = '<div class="wrap page v7-kp"><nav class="v7-bc" aria-label="Konum"><a href="#/kurumlar">Kurumlar</a><span aria-hidden="true">›</span><span aria-current="page">' + name + "</span></nav>" +
    '<div class="phead"><div class="eyebrow">Kurum</div><h1>' + name + "</h1>" + (p.note ? '<p class="lede">' + esc(p.note) + "</p>" : "") +
    '<div class="xsrc-top">' + chip + (reg ? '<span class="xsmall">' + esc(o[0]) + " · " + esc(o[1]) + "</span>" : "") + '<span class="xsmall num">' + orN(v3haberCount(k, st.n)) + " haber</span>" + followBtn("s", k) +
    '<a class="xfollow" href="#/kurumlar?t=karsilastir&a=' + encodeURIComponent(k) + '">Karşılaştır</a></div></div>';
  h += lensSection(k);
  var evs = orEvents(), mine = evs.filter(function (e) { return e.s.indexOf(k) >= 0; }), dl = kuDil(k), rr = rank5Rows().filter(function (x) { return x.s === k; })[0];
  var kis = outletKisaca({ name: p.n, events: mine.length, total: evs.length, mean: dl && dl.row.mean, blocMean: dl && dl.bl, placed: placed,
    nb: rr ? rr.nb.slice(0, 2).map(srcName) : [] });
  h += '<section class="sec v7-kisaca">' + pHead(p.n, "Kısaca") + pLead(kis.join(" ")) +
    pTickets([{ n: v3haberCount(k, st.n), label: "haber" }, { n: mine.length, label: "olay" }]) + "</section>";
  var rs = recentSplits(evs, k, { bloc: function (s) { return SRC[s] && SRC[s].lean != null ? bloc(s) : "none"; },
    load: function (e, s) { var a = artOf(e, s); return a ? a.v : null; }, min: 20 });
  if (rs.length) h += '<section class="sec">' + pHead(p.n, "Son ayrışan başlıkları") + '<p class="sub">Bu kurumun, ' + (placed ? "karşı yerleşimdeki" : "sol ya da sağ yerleşimli") + ' bir kurumla başlık dilinin en çok ayrıştığı son beş olay.</p><div class="v7-fg" data-m="cascade">' +
    rs.map(function (x) {
      var a = artOf(x.e, k), b = artOf(x.e, x.other);
      return '<a class="v7-fc" href="#/olay?e=' + x.e.i + '"><h3 class="v7-fc-t">' + esc(storyLabel(x.e)) + "</h3>" + splitCard(x.e, [k, x.other], { small: true, link: false }) +
        '<p class="v7-fc-d">' + esc(toneLine(a, b)) + '</p><p class="v7-fc-n num">' + esc(fmtD(x.e.f)) + " · " + x.e.s.length + " kurum verdi</p></a>";
    }).join("") + "</div></section>";
  h += kurumFindings7(k);
  h += '<details class="v7-dd" data-lazy="arts" data-k="' + esc(k) + '"><summary>En yüklü başlıkları</summary><div class="v7-lz"></div></details>';
  if (mine.length) h += '<details class="v7-dd" data-lazy="evs" data-k="' + esc(k) + '"><summary>Verdiği olaylar</summary><div class="v7-lz"></div></details>';
  var det = function (t, body) { return '<details class="v7-dd"><summary>' + t + "</summary>" + body + "</details>"; };
  if (reg) h += det("Kayıt ve sahiplik", '<section class="sec"><h2>Altı eksenli profil</h2>' +
    '<p class="sub">Kayıt defterindeki yerleşim (0–100), her eksen kendi iki ucuyla. Bu bir yerleşimdir, hüküm değil; kaynağı <a class="lnk" href="#/yontem?s=veri">Yöntem › Veri</a>. ' + fixLink("kurum", k, p.n) + "</p>" +
    sixRows([[k, "var(--ink)"]]) + "</section>" +
    '<section class="sec"><h2>Sahiplik ve güven</h2><p class="v7-own">Sağlanan hizalanma etiketi: <b>' + esc(p.supp || "—") + "</b>. Kayıt defterinin kendi etiketidir; doğrulanmamıştır.<br>" +
    (p.own ? "Sahiplik: <b>" + esc(p.own.grp || "—") + "</b>" + (p.own.route ? " · " + esc(p.own.route) : "") +
      (p.own.bik ? "<br>BİK resmî ilan geliri: <b>" + Number(p.own.bik).toLocaleString("tr") + " TL</b>" : "") +
      (p.own.circ ? " · Tiraj: <b>" + Number(p.own.circ).toLocaleString("tr") + "</b>" : "") : "Sahiplik: kayıt yok") +
    (p.risj ? "<br>Reuters Institute: kullananlar arasında güven " + orN(p.risj.trustUsed) + "/10" + (p.risj.weekly ? ", haftalık erişim %" + p.risj.weekly : "") + ". Anket verisidir, kalite ölçüsü değildir." : "") + "</p>" +
    (p.own && p.own.bik ? '<div class="note warn"><b>Bu rakam nasıl okunmalı.</b> BİK resmî ilan geliri yapısal bir veridir (Yanatma 2021, Tablo 1); tek bir haberin nasıl yazıldığını açıklamaz ve bu sayfadaki hiçbir başlık analizi ona dayanmaz. ' +
      '<a class="lnk" href="#/yontem?s=turkiye">Türkiye bağlamı →</a></div>' : "") + "</section>" + v5Profile(k));
  h += det("Veri toplama", '<section class="sec"><h2>Günlük hacim</h2><p class="sub">Kurumun akışlarından bu pencerede kaç haber toplandığı. Yayın hacmi değil, <b>akışta görünen</b> hacimdir.</p>' +
    fig("sdays", "gün başına toplanan haber") + "</section>");
  h += '<p class="v7-cta"><a class="xbtn" href="#/kurumlar?t=karsilastir&a=' + encodeURIComponent(k) + '">Başka bir kurumla karşılaştır →</a></p>' +
    '<p style="margin-top:22px"><a class="lnk" href="#/kurumlar">← Tüm kurumlar</a></p></div>';
  return h;
}

/* -------------------------------------------------------------- compare */
function compareMark(a, b) {
  var col = function (s) { var sd = bloc(s); return sd === "left" ? "#E8556B" : sd === "right" ? "#4586EE" : sd === "mid" ? "#8A93B0" : "#978F7C"; };
  return '<img class="xcmp-mark" alt="Karşılaştırma işareti: üst yarı ' + esc(srcName(a)) + ", alt yarı " + esc(srcName(b)) + '" src="' +
    svgURI((LOGO.cmp || "").replace(/#E8556B|#4586EE/g, function (c) { return col(c === "#E8556B" ? a : b); })) + '">';
}
var CMP = { a: "", b: "" };
/* Opens on a pair that actually has shared stories and a real gap, so the view demonstrates itself instead of starting empty. */
function cmpBest() {
  var best = null;
  LIVE.forEach(function (x) {
    LIVE.forEach(function (y) {
      if (x >= y) return;
      var n = 0, gap = 0;
      D.E.forEach(function (e) {
        if (e.s.indexOf(x) < 0 || e.s.indexOf(y) < 0) return;
        var fb = firstBy(e), ax = fb[x], ay = fb[y];
        if (ax && ay) { n++; gap += Math.abs(ax.v - ay.v); }
      });
      if (n >= 3 && (!best || gap > best.gap)) best = { a: x, b: y, gap: gap };
    });
  });
  return best || { a: "", b: "" };
}
function cmpState(q) {
  var ok = function (s) { return s && STAT[s] ? s : ""; };
  CMP = q.a === undefined && q.b === undefined ? cmpBest() : { a: ok(q.a), b: ok(q.b) };
}
function cmpBrief(A, B, rows) {
  var nA = srcName(A), nB = srcName(B), inA = 0, inB = 0;
  D.E.forEach(function (e) { if (e.s.indexOf(A) >= 0) inA++; if (e.s.indexOf(B) >= 0) inB++; });
  var sh = orShared(A, B) || rows.length, un = inA + inB - sh, L = [];
  if (!sh) return ["İki kurumun bu dönemde ortak olayı yok."];
  var pa = Math.round(100 * sh / inA), pb = Math.round(100 * sh / inB);
  L.push("İki kurumun gündemi %" + Math.round(100 * sh / un) + " örtüşüyor; ortak " + orN(sh) + " olay, " + nA + " için olayların %" + pa + kuPoss(pa) + ", " + nB + " için %" + pb + kuPoss(pb) + ".");
  if (rows.length) {
    var mA = rows.reduce(function (t, r) { return t + r.a.v; }, 0) / rows.length, mB = rows.reduce(function (t, r) { return t + r.b.v; }, 0) / rows.length;
    L.push("Ortak olaylarda ortalama yüklü dil puanı " + nA + " için " + dec(mA, 1) + ", " + nB + " için " + dec(mB, 1) + ".");
  }
  return L;
}
function renderCompare() {
  var box = $("#cmpbox"); if (!box) return;
  var A = CMP.a, B = CMP.b;
  if (!A || !B) { box.innerHTML = '<div class="note">Karşılaştırmak için ' + (A || B ? "ikinci" : "iki") + " kurum seçin.</div>"; return; }
  if (A === B) { box.innerHTML = '<div class="note">İki farklı kurum seçin.</div>'; return; }
  var rows = [];
  D.E.forEach(function (e) {
    if (e.s.indexOf(A) < 0 || e.s.indexOf(B) < 0) return;
    var a = artOf(e, A), b = artOf(e, B);
    if (a && b) rows.push({ e: e, a: a, b: b, d: Math.abs(a.v - b.v) });
  });
  rows.sort(function (x, y) { return y.e.s.length - x.e.s.length || y.d - x.d; });
  var nA = srcName(A), nB = srcName(B);
  var h = '<section class="sec v7-kisaca"><h2>Kısaca</h2><ul class="v7-brief">' + cmpBrief(A, B, rows).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" + shareBtn("/kurumlar?t=karsilastir&a=" + A + "&b=" + B) + "</section>";
  if (!rows.length) { box.innerHTML = h; return; }
  var mA = rows.reduce(function (t, r) { return t + r.a.v; }, 0) / rows.length, mB = rows.reduce(function (t, r) { return t + r.b.v; }, 0) / rows.length;
  h += '<div class="xcmp-sum panel">' + compareMark(A, B) + '<div class="xcmp-k"><b class="num">' + orN(rows.length) + "</b><span>ortak olay</span></div>" +
    '<div class="xcmp-k"><b class="num">' + dec(mA) + " · " + dec(mB) + "</b><span>ortalama yoğunluk, " + esc(nA) + " · " + esc(nB) + "</span></div>" +
    (SRC[A] || SRC[B] ? '<div class="xcmp-six"><div class="xcmp-leg"><span><i style="background:var(--ink)"></i>' + srcA(A) + '</span><span><i class="o"></i>' + srcA(B) + "</span></div>" +
    sixRows([[A, "var(--ink)"], [B, "var(--muted)"]]) + "</div>" : "") + "</div>";
  h += '<div class="xcmp-list">' + rows.slice(0, 14).map(function (r) {
    return '<section class="xcmp-i"><p class="eyebrow"><a class="lnk" href="#/olay?e=' + r.e.i + '">' + esc(r.e.t) + "</a> · " + r.e.s.length + " kurum</p>" +
      splitCard(r.e, [A, B], { small: 1 }) + "</section>";
  }).join("") + "</div>";
  if (rows.length > 14) h += '<p class="xsmall">' + orN(rows.length - 14) + " ortak olay daha var; en çok kurumun verdiği 14 olay gösteriliyor.</p>";
  box.innerHTML = h;
  v3decorateSplits(box);
}
/* Sandboxed frames (the claude.ai artifact) block form submission before any submit handler runs, so search-on-Enter and the
   dialog "Gönder" buttons did nothing there. Every form here is handled in JS, so turn Enter and submit-button clicks into a
   plain submit event and never let the browser submit. */
function formSubmit(f) { if (f) f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); }
document.addEventListener("keydown", function (ev) {
  var t = ev.target;
  if (ev.key !== "Enter" || ev.isComposing || !t || t.tagName !== "INPUT" || !t.form || /^(button|submit|checkbox|radio)$/.test(t.type)) return;
  ev.preventDefault(); formSubmit(t.form);
}, true);
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest('button[type="submit"], button:not([type]), input[type="submit"]');
  if (!b || !b.form) return;
  ev.preventDefault(); formSubmit(b.form);
}, true);
/* Per outlet, the ids of its 12 most loaded headlines, and of its 12 newest that are not notices. */
function topIds(key, by, keep) {
  return wholeTotal(key, function () {
    var o = {}, out = {};
    D.A.forEach(function (a) { if (!keep || keep(a)) (o[a.s] = o[a.s] || []).push(a); });
    Object.keys(o).forEach(function (s) { out[s] = o[s].sort(by).slice(0, 12).map(function (a) { return a.i; }); });
    return out;
  });
}
function loadedTop() { return topIds("loadedTop", function (x, y) { return y.v - x.v; }); }
function latestNews() { return topIds("latestNews", function (x, y) { return CM3.cmp(y.d, x.d); }, function (a) { return !v3N().byArt[a.i]; }); }
/* Collapsed rows on the outlet page fill on first open: 12 most loaded headlines (marked words explained), 6 events with most outlets. */
document.addEventListener("toggle", function (ev) {
  var d = ev.target; if (!d.matches || !d.matches("details[data-lazy]") || !d.open) return;
  var box = d.querySelector(".v7-lz"), k = d.getAttribute("data-k"); if (!box || box.firstChild) return;
  if (d.getAttribute("data-lazy") === "arts") {
    box.innerHTML = '<p class="sub">İşaretli kelimeler kuralı tetikleyen kelimelerdir. Üzerlerine gelin ya da yapı adına tıklayın.</p><div class="panel" style="padding:4px 18px 14px">' +
      (loadedTop()[k] || []).map(function (i) { return artRow(ART[i], { noSrc: 1 }); }).join("") + "</div>";
    wireDevices(box);
  } else {
    box.innerHTML = '<div class="xcards">' + cards(D.E.filter(function (e) { return e.s.indexOf(k) >= 0; }).sort(function (a, b) { return b.s.length - a.s.length; }).slice(0, 6)) + "</div>";
    wireGo(box);
  }
}, true);
/* Grouped outlet chips (Sol / Merkez / Sağ / Yerleşimsiz). href(s) makes links; without it chips are toggle buttons (data-w picks which side). */
var KP_GROUPS = [["left", "Sol"], ["mid", "Merkez"], ["right", "Sağ"], ["none", "Yerleşimsiz"]];
function outletPicker(id, href, w) {
  var by = { left: [], mid: [], right: [], none: [] };
  LIVE.forEach(function (s) { by[bloc(s)].push(s); });
  return '<div class="kp" id="' + id + '" data-lenis-prevent>' + KP_GROUPS.filter(function (g) { return by[g[0]].length; }).map(function (g) {
    var list = by[g[0]].sort(function (x, y) { return (g[0] === "none" ? 0 : SRC[x].lean - SRC[y].lean) || trCmp(srcName(x), srcName(y)); });
    return '<div class="kp-g"><h3 class="kp-h"><i class="v7-ld ' + g[0] + '"></i>' + g[1] + ' <span class="num">' + list.length + '</span></h3><div class="kp-c">' + list.map(function (s) {
      var inner = '<i class="v7-ld ' + g[0] + '"></i>' + esc(srcName(s)), fold = ' data-n="' + esc(trFold(srcName(s))) + '"';
      return href ? '<a class="chip kp-chip" href="' + href(s) + '"' + fold + ">" + inner + "</a>" :
        '<button type="button" class="chip kp-chip" data-s="' + s + '" data-w="' + w + '" aria-pressed="' + (CMP[w] === s) + '"' + fold + ">" + inner + "</button>";
    }).join("") + "</div></div>";
  }).join("") + "</div>";
}
document.addEventListener("input", function (ev) {
  var q = ev.target.closest && ev.target.closest(".kp-q"); if (!q) return;
  var f = trFold(q.value.trim()), pk = document.getElementById(q.getAttribute("data-for")); if (!pk) return;
  [].forEach.call(pk.querySelectorAll(".kp-g"), function (g) {
    var any = 0;
    [].forEach.call(g.querySelectorAll(".kp-chip"), function (c) { var on = !f || c.getAttribute("data-n").indexOf(f) >= 0; c.hidden = !on; if (on) any++; });
    g.hidden = !any;
  });
});
document.addEventListener("click", function (ev) {
  var c = ev.target.closest && ev.target.closest(".kp-chip[data-s]"); if (!c) return;
  var w = c.getAttribute("data-w"), s = c.getAttribute("data-s");
  CMP[w] = CMP[w] === s ? "" : s;
  [].forEach.call(document.querySelectorAll('.kp-chip[data-w="' + w + '"]'), function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-s") === CMP[w]); });
  var nm = document.getElementById("cmpn-" + w); if (nm) nm.textContent = CMP[w] ? srcName(CMP[w]) : "seçilmedi";
  try { history.replaceState(null, "", "#/kurumlar?t=karsilastir&a=" + CMP.a + "&b=" + CMP.b); } catch (e) {}
  renderCompare();
  /* a chosen outlet folds its picker, so the result below moves into view; screen readers hear the result's first line */
  if (CMP[w]) {
    var p = document.getElementById("cmpp-" + w), q = p.querySelector(".kp-q");
    q.value = ""; q.dispatchEvent(new Event("input", { bubbles: true }));
    p.open = false; p.querySelector("summary").focus();
  }
  var line = $("#cmpbox .v7-brief li, #cmpbox .note");
  $("#cmpsay").textContent = (CMP.a && CMP.b ? srcName(CMP.a) + " ve " + srcName(CMP.b) + ": " : "") + (line ? line.textContent : "");
});

/* ------------------------------------------------------------ corrections */
function fixLink(kind, id, label) {
  return '<button class="xfixlink" data-fix="' + kind + "|" + esc(id) + "|" + esc(label || "") + '">Hata notu al</button>';
}
/* All dialogs (correction note, headline objection, quick search): one at a time; Escape, a click outside and a route change close it; Tab stays
   inside; focus goes back to the opener. What the reader typed is kept in memory per key until done() says it was saved. onClose runs however the dialog closes. */
var DRAFTS = {}, DLG_CLOSE = null;
function wireDialog(d, opener, key, onClose) {
  var f = d.querySelector("form"), old = DRAFTS[key] || {};
  if (DLG_CLOSE) DLG_CLOSE(true);
  var fields = function () { return [].filter.call(f.elements, function (x) { return x.name && x.type !== "checkbox"; }); }; /* consent is given anew each time */
  fields().forEach(function (x) {
    if (old[x.name] === undefined) return;
    if (x.type === "radio") x.checked = x.value === old[x.name]; else x.value = old[x.name];
  });
  f.addEventListener("input", function () {
    var v = DRAFTS[key] = {};
    fields().forEach(function (x) { if (x.type !== "radio" || x.checked) v[x.name] = x.value; });
  });
  var onKey = function (ev) {
    if (ev.isComposing) return;
    if (ev.key === "Escape") { ev.preventDefault(); close(); return; }
    if (ev.key !== "Tab") return;
    var fo = [].filter.call(f.querySelectorAll("input,textarea,button,a[href]"), function (x) {
      return !x.disabled && x.tabIndex >= 0 && x.offsetParent !== null && (x.type !== "radio" || x.checked); });
    var first = fo[0], last = fo[fo.length - 1], at = document.activeElement, out = !f.contains(at);
    if (ev.shiftKey && (out || at === first)) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && (out || at === last)) { ev.preventDefault(); first.focus(); }
  };
  function close(leaving) {
    document.removeEventListener("keydown", onKey); DLG_CLOSE = null; if (onClose) onClose();
    d.remove(); if (leaving !== true) opener.focus();
  }
  DLG_CLOSE = close;
  document.addEventListener("keydown", onKey); /* on the document: a click on plain text moves focus out of the form */
  d.addEventListener("click", function (ev) { if (ev.target === d || ev.target.closest("[data-x]")) close(); });
  document.body.appendChild(d);
  return { done: function () { delete DRAFTS[key]; } };
}
addEventListener("hashchange", function () { if (DLG_CLOSE) DLG_CLOSE(true); });
function openFix(kind, id, label, opener) {
  var target = { olay: "Olay", kurum: "Kurum profili", ozet: "Özet", genel: "Genel" }[kind] || "Genel";
  var d = document.createElement("div");
  d.id = "xfix"; d.className = "xfix"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-labelledby", "xfix-h");
  d.innerHTML = '<form class="xfix-f" data-lenis-prevent novalidate><h2 id="xfix-h">Bir olgu yanlış mı?</h2>' +
    '<p class="xsmall">Hedef: <b>' + esc(target) + "</b>" + (label ? " · " + esc(label) : "") + "</p>" +
    '<label>Ne yanlış? <span class="xsmall">(zorunlu)</span><textarea name="what" rows="4" maxlength="1200" required></textarea></label>' +
    '<label>Kanıt bağlantısı <span class="xsmall">(isteğe bağlı, https://)</span><input name="url" type="url" inputmode="url" placeholder="https://"></label>' +
    '<p class="xsmall"><b>Bu not kimseye gönderilmez.</b> Yalnızca bu tarayıcıda saklanır ve sitedeki kaydı değiştirmez.</p>' +
    '<p class="xfix-err" role="alert"></p><div class="xfix-b"><button type="button" class="chip" data-x>Vazgeç</button><button type="submit" class="xbtn">Bu tarayıcıya kaydet</button></div></form>';
  var f = d.querySelector("form"), err = d.querySelector(".xfix-err"), dlg = wireDialog(d, opener, "fix|" + kind + "|" + id);
  f.onsubmit = function (ev) {
    ev.preventDefault();
    var what = f.what.value.trim(), url = f.url.value.trim();
    if (what.length < 5) { err.textContent = "Neyin yanlış olduğunu birkaç kelimeyle yazın."; f.what.focus(); return; }
    if (url && !/^https:\/\/\S+\.\S+/.test(url)) { err.textContent = "Kanıt bağlantısı https:// ile başlamalı."; f.url.focus(); return; }
    var list = lsGet("cm2-fixes", []) || [];
    list.push({ kind: kind, id: id, label: label, what: what, url: url, at: new Date().toISOString(), status: "kaydedildi" });
    lsSet("cm2-fixes", list); dlg.done();
    f.innerHTML = '<h2 id="xfix-h">Notunuz bu tarayıcıya kaydedildi.</h2><p>Kimseye gönderilmedi.</p>' +
      '<div class="xfix-b"><button type="button" class="xbtn" data-x>Kapat</button></div>';
    f.querySelector("[data-x]").focus();
  };
  setTimeout(function () { f.what.focus(); }, 20);
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-fix]");
  if (!b) return;
  var p = b.getAttribute("data-fix").split("|");
  openFix(p[0], p[1], p.slice(2).join("|"), b);
});

/* -------------------------------------------------------------- method */
function exampleEvent() { return EV[wholeTotal("example", pickExample)]; }
function pickExample() {
  var c = D.E.filter(function (e) { var v = covOf(e); return v[0] >= 3 && v[2] >= 3 && e.sum && defaultPair(e); })
    .sort(function (a, b) { return b.p - a.p; });
  return (c[0] || leadEvent()).i;
}
function methodExtras() {
  var e = exampleEvent(), c = covOf(e), pair = defaultPair(e);
  var arts = e.a.map(function (i) { return ART[i]; });
  var lo = arts.slice().sort(function (x, y) { return x.v - y.v; })[0], hi = arts.filter(function (x) { return x.s !== lo.s; }).sort(function (x, y) { return y.v - x.v; })[0] || lo;
  var cmp = compareHeads(artOf(e, pair[0]), artOf(e, pair[1]));
  /* the steps of the worked example */
  var step = function (n, t, body) { return "<li><h3>" + t + "</h3>" + body + "</li>"; };
  var ex = '<section class="sec xwalk">' + "<h2 class=\"ym-h ym-h0\">Bir olayın yolculuğu</h2>" +
    '<p class="sub">Yöntem, kurallar listesinden önce bir örnekle: “' + evA(e) + "” olayı, toplamadan split karta kadar.</p><ol class=\"ym-steps\">" +
    step("01", "Toplama", "<p>Kurumların site haritalarından " + e.n + " başlık, " + e.s.length + " kurum. İlk haber " + fmtDT(e.f) + ", son haber " + fmtDT(e.l) + ".</p>") +
    step("02", "Kümeleme", "<p>Başlıklar ortak kelimeleriyle aynı olaya bağlandı: <span class=\"mono\">" + esc((e.c || []).join(" · ")) + "</span>. 48 saat içinde, en az beş kurum.</p>") +
    step("03", "Puanlama", "<p>En yalın başlık " + srcA(lo.s) + " (<span class=\"num\">" + lo.v + "</span>), en yüklü başlık " + srcA(hi.s) +
      " (<span class=\"num\">" + hi.v + "</span>): aralık <span class=\"num\">" + e.p + "</span> puan.</p>") +
    step("04", "Kapsama", "<p>Sol <span class=\"num\">" + c[0] + "</span>, merkez <span class=\"num\">" + c[1] + "</span>, sağ <span class=\"num\">" + c[2] + "</span> kurum. " +
      (e.bs ? "Kör nokta kuralını karşılıyor." : "Kör nokta kuralını karşılamıyor.") + "</p>") +
    step("05", "Split kart", "<p>Varsayılan çift en soldaki (" + srcA(pair[0]) + ") ve en sağdaki (" + srcA(pair[1]) + ") kurum. Ortak kelimeler: <b>" +
      esc(cmp.shared.join(" ") || "yok") + "</b>. İşaretli kelimeler ekler alınarak karşılaştırılır (İspanya’da = İspanya’nın).</p>" + splitCard(e) +
      '<p class="xsmall" style="margin-top:8px"><a class="lnk" href="#/olay?e=' + e.i + '">Olayın sayfası →</a></p>') + "</ol>" +
    '<p class="ym-promise"><b>Manşet bütün kalır.</b> Hiçbir başlık kısaltılmaz, hiçbir kelime silinmez.</p></section>';
  var fix = '<section class="sec" id="sfix"><h2>Hata notu</h2><p class="sub">Hatalı bir küme, yanlış bir yerleşim, yanlış bir işaret ya da yanlış bir özet gördüğünüzde not alın: ' +
    "ne yanlış, neye dayanarak. Not yalnızca bu tarayıcıda saklanır; bu sürümde kimseye gönderilmez.</p>" + fixLink("genel", "yontem", "Yöntem") + "</section>";
  return { walk: ex, fix: fix };
}

/* ============================================================ 5.0 views
   Analyses computed by the pipeline (D.V5, D.meta.validation; ADR-0002). The page only
   displays them; every number below is read from the data. */
var V5 = D.V5 || {};
var ACT5 = (V2.activeSet || []).slice();
var dec = function (x, n) { return x == null ? "—" : (+x).toFixed(n == null ? 1 : n).replace(".", ","); };
var pc5 = function (x) { return x == null ? "—" : "%" + dec(100 * x, 1); };
function dur5(m) { return m == null ? "—" : m < 60 ? m + " dk" : dec(m / 60, m < 600 ? 1 : 0) + " sa"; }
function median5(xs) { var s = xs.filter(function (x) { return x != null; }).sort(function (a, b) { return a - b; });
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null; }

/* Turkish suffixes. Numbers: possessive by how the number is read ("%37'si", "99,2" -> "…iki" -> "'si").
   Names: genitive by vowel harmony ("Sabah'ın", "Diken'in", "NTV'nin": an all-caps name is read letter by letter). */
var LETTER5 = { b: "be", c: "ce", ç: "çe", d: "de", f: "fe", g: "ge", ğ: "yumuşak ge", h: "he", j: "je", k: "ka", l: "le", m: "me", n: "ne", p: "pe", r: "re", s: "se", ş: "şe", t: "te", v: "ve", y: "ye", z: "ze" };
/* One row per active outlet: every 5.0 measure side by side. */
function rank5Rows() {
  var LL = (V5.leadLag || {}).outlets || {}, GP = (V5.gap || {}).outlets || {}, SM = V5.similarity || {};
  return ACT5.map(function (s) {
    var o = (D.OM || {})[s] || {}, l = LL[s] || {}, g = GP[s] || {};
    var own = D.E.filter(function (e) { return e.bs && e.bs === sideOf(s); });
    return { s: s, load: o.load, pol: o.pol, share: o.share, first: l.firstShare, lag: l.medLag,
      gap: g.mean, hot: g.hotter, bsOwn: own.length ? own.filter(function (e) { return e.s.indexOf(s) >= 0; }).length / own.length : null,
      nb: (SM.neighbours || {})[s] || [] };
  });
}
var RANK5 = [
  ["load", "Yüklü dil", "siyasi başlıklarda ortalama yoğunluk (0–100)", function (v) { return dec(v); }],
  ["share", "Olay payı", "dönemin olaylarından verdiklerinin payı", function (v) { return v == null ? "—" : "%" + v; }],
  ["first", "İlk veren", "verdiği olaylarda ilk yayınlayan olduğu pay", pc5],
  ["lag", "Gecikme", "ilk değilse, ilk habere göre medyan gecikme", dur5],
  ["gap", "Başlık–spot", "başlık puanı eksi kendi spotunun puanı, ortalama", function (v) { return dec(v); }],
  ["hot", "Sert başlık", "başlığı spotundan en az 15 puan yüklü haberlerin payı", pc5],
  ["bsOwn", "Kör noktayı kırma", "kendi bloğunun kör noktası sayılan olaylardan verdiği pay", pc5]
];
function pgRanking5(q) {
  var key = (q && q.o) || "load", col = RANK5.filter(function (c) { return c[0] === key; })[0] || RANK5[0];
  var rows = rank5Rows().sort(function (a, b) { return (b[col[0]] == null ? -1e9 : b[col[0]]) - (a[col[0]] == null ? -1e9 : a[col[0]]); });
  var h = '<div class="phead"><div class="eyebrow">Kurum sıralaması</div><h1>Bütün ölçüler, yan yana</h1>' +
    '<p class="lede">Dönemin en az ' + WIN.half + " gününde verisi olan " + rows.length + " kurum, " + WIN.range +
    ". Her sütun kurumun <b>kendi</b> haberlerinin payı ya da ortalamasıdır; toplanan haber sayısı kurumdan kuruma değiştiği için ham sayılar karşılaştırılmaz. " +
    "Sıralama bir kalite sıralaması değildir.</p></div>";
  h += '<div class="xtabs">' + RANK5.map(function (c) {
    return '<a class="xtab' + (c[0] === col[0] ? " on" : "") + '" href="#/kurumlar?t=liste&o=' + c[0] + '" title="' + esc(c[2]) + '">' + esc(c[1]) + "</a>"; }).join("") + "</div>";
  h += '<p class="xsmall" style="margin:8px 0 12px">Sıralayan ölçü: <b>' + esc(col[1]) + "</b> — " + esc(col[2]) + ".</p>";
  h += '<div class="scroller panel"><table><thead><tr><th>Kurum</th>' + RANK5.map(function (c) {
    return '<th class="r"' + (c[0] === col[0] ? ' style="color:var(--ink)"' : "") + ">" + esc(c[1]) + "</th>"; }).join("") +
    "<th>En benzer kurumlar</th></tr></thead><tbody>" + rows.map(function (r) {
      return '<tr><td><a class="xpm-s" style="--c:' + lean(SRC[r.s] ? SRC[r.s].lean : null) + '" href="#/kurum?s=' + r.s + '">' + esc(srcName(r.s)) + "</a></td>" +
        RANK5.map(function (c) { return '<td class="r num">' + c[3](r[c[0]]) + "</td>"; }).join("") +
        '<td class="xsmall">' + r.nb.map(srcA).join(", ") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
  return h + '<p class="xsmall" style="margin-top:8px">Tanımlar ve hesaplama: <a class="lnk" href="#/yontem?s=veri">Yöntem › Veri hattı ve analizler</a>.</p>';
}

/* Outlet profile: the same measures against the median active outlet. */
function v5Profile(k) {
  var r = rank5Rows().filter(function (x) { return x.s === k; })[0];
  if (!r) return "";
  var all = rank5Rows();
  return '<section class="sec" style="margin-top:18px"><h2>Kurumun ölçüleri</h2><p class="sub">Bu kurumun değeri ve etkin kurumların medyanı. ' +
    '<a class="lnk" href="#/kurumlar?t=liste">Bütün kurumlarla sıralama →</a></p><div class="scroller panel"><table><tbody>' +
    RANK5.map(function (c) {
      return "<tr><td>" + esc(c[1]) + '<div class="xsmall">' + esc(c[2]) + '</div></td><td class="r num"><b>' + c[3](r[c[0]]) +
        '</b></td><td class="r num xsmall">medyan ' + c[3](median5(all.map(function (x) { return x[c[0]]; }))) + "</td></tr>";
    }).join("") + (r.nb.length ? '<tr><td>En benzer kurumlar<div class="xsmall">aynı olayları seçme + başlıkta benzer sözcükler</div></td><td colspan="2" class="r">' +
      r.nb.map(function (s) { return '<a class="lnk" href="#/kurum?s=' + s + '">' + esc(srcName(s)) + "</a>"; }).join(", ") + "</td></tr>" : "") +
    "</tbody></table></div></section>";
}

/* Bulgular › Hız, spot, benzerlik */

/* Olaylar › Kör noktalar: which outlets break their own bloc's blind spots. */
function v5BlindTable() {
  var rows = rank5Rows().filter(function (r) { return r.bsOwn != null; }).sort(function (a, b) { return b.bsOwn - a.bsOwn; });
  if (!rows.length) return "";
  return '<section class="sec"><h2>Kendi bloğunun kör noktasını kim kırıyor</h2><p class="sub">Bir olay solun kör noktası sayıldığında sol kurumların çoğu onu vermemiştir. ' +
    "Aşağıdaki pay, kurumun kendi bloğunun kör noktası sayılan olaylardan kaçını yine de verdiğidir.</p>" +
    '<div class="scroller panel"><table><thead><tr><th>Kurum</th><th class="r">Blok</th><th class="r">Pay</th></tr></thead><tbody>' +
    rows.map(function (r) { return '<tr><td><a class="lnk" href="#/kurum?s=' + r.s + '">' + esc(srcName(r.s)) + '</a></td><td class="r">' + SIDE[sideOf(r.s)] + '</td><td class="r num">' + pc5(r.bsOwn) + "</td></tr>"; }).join("") +
    "</tbody></table></div></section>";
}

/* Anlatı › otomatik: per event, how differently the two blocs worded the same story. */

/* Yöntem › 5.0: the pipeline, its validation and the new measures. */
/* Limitations that depend on the data: written from it. */
function limits5() {
  var miss = (V2.missing || []).concat(LIVE.filter(function (s) { return V2.activeSet && V2.activeSet.indexOf(s) < 0; }));
  var mb = { left: 0, mid: 0, right: 0 }, none = 0; miss.forEach(function (s) { var b = sideOf(s); if (mb[b] != null && SRC[s] && SRC[s].lean != null) mb[b]++; else none++; });
  var big = Object.keys(mb).sort(function (a, b) { return mb[b] - mb[a]; });
  var T = ADV && ADV.topics, nT = T ? T.rho.length : 0, sigT = T ? T.rho.filter(function (r) { return r[1] < .05; }).length : 0;
  var nU = ADV && ADV.agenda ? ADV.agenda.order.length : ACT5.length;
  return "<li><b>Kapsama dengesizliği:</b> Verisi olmayan ya da dönemin yarısından azını kapsayan " + miss.length + " kurumun " + mb.left + "'" + CM3.trSuffix(mb.left) + " sol, " +
      mb.mid + "'" + CM3.trSuffix(mb.mid) + " merkez, " + mb.right + "'" + CM3.trSuffix(mb.right) + " sağ yerleşimli" + (none ? ", " + none + "'" + CM3.trSuffix(none) + " yerleşimsiz" : "") + (mb[big[0]] > mb[big[2]] ? " (ağırlık " + { left: "solda", mid: "merkezde", right: "sağda" }[big[0]] + ")" : "") +
      "; kör nokta ve gündem bulguları bundan etkilenebilir.</li>" +
    "<li><b>Küçük örneklem:</b> Kurum düzeyindeki testler " + nU + " birime dayanır; anlamlı olmayan sonuçlar “ilişki yok” değil “saptanamadı” biçiminde okunmalıdır.</li>" +
    (nT ? "<li><b>Çoklu karşılaştırma:</b> Tema–yerleşim ilişkileri " + nT + " ayrı test içerir ve düzeltme uygulanmamıştır; " +
      (sigT ? sigT + " tanesi %5 eşiğini geçiyor; " + (sigT > 1 ? "bunlar" : "bu sonuç") + " bu nedenle temkinle okunmalıdır." : "hiçbiri zaten %5 eşiğini geçmemiştir.") + "</li>" : "");
}
function v5Method() {
  var V = D.meta.validation || {}, C = V.classify || {}, K = V.cluster || {}, T = V.eventTopics || {}, P = D.meta.params || {}, c = D.meta.counts;
  return '<section class="sec" id="sv5"><h2>Veri hattı ve analizler</h2>' +
    "<p>Site, toplanan <b>bütün</b> haberleri kullanır: " + c.articles.toLocaleString("tr") + " haber (" + c.ledes.toLocaleString("tr") + " tanesinin spotuyla), " +
    D.meta.sources.length + " kurum, " + WIN.range + ". Örneklem alınmadı. Bütün analizler açık kaynaklı, yeniden üretilebilir bir veri hattıyla hesaplanır " +
    "(aylinunel/caprazmanset-oct26 · <span class=\"mono\">pipeline/</span>, ADR-0002): toplama çıktısı gün gün saklanır, yeni veri geldiğinde her aşama yalnızca değişen günleri yeniden hesaplar.</p>" +
    "<p><b>Toplama hacmi.</b> Kurumdan kuruma ve günden güne toplanan haber sayısı farklıdır. Bu yüzden kurumlar arasındaki bütün karşılaştırmalar kurumun kendi haberlerinin payı ya da ortalaması üzerinden yapılır; ham sayılar karşılaştırılmaz.</p>" +
    "<p><b>Puanlama.</b> Başlıklar ve spotlar, sitedeki çözümleyicinin <b>aynı</b> kural dosyasıyla puanlandı (shared/analysis/rules.cjs). Dosya, sağlanan referans derlemdeki " +
    (D.meta.rules.refHeadlines || 0).toLocaleString("tr") + " kayıtlı puanın tamamını birebir üretir. Kanıt gücü (güçlü / orta / zayıf), belirsiz sözcükleri (ör. “tarihi”, “rekor”) ayıran çözümleyici kuralıyla hesaplanır.</p>" +
    "<p><b>Bölüm ve siyasi etiketler.</b> Sağlanan referans derlemin etiketli " + (C.trainedOn || 0).toLocaleString("tr") + " başlığı üzerinde eğitilen TF-IDF + lojistik regresyon (kurum, adres yolu, başlık sözcükleri ve karakter n-gramları). " +
    P.cv_folds + " katlı çapraz doğrulama: bölüm doğruluğu <b>" + pc5((C.section || {}).accuracy) + "</b> (makro F1 " + dec((C.section || {}).macroF1, 2) + "; çok az örnekli bölümler düşürüyor), siyasi/siyasi değil <b>" +
    pc5((C.political || {}).accuracy) + "</b>. Referans etiketler de bir sınıflandırıcının çıktısı olduğu için bağımsız insan etiketi değildir; etiketli başlıklar kendi etiketlerini korur.</p>" +
    "<p><b>Olaylar.</b> Başlıklar karakter ve kelime n-gramlarının kosinüs benzerliğiyle kümelenir (eşik " + dec(P.cluster_threshold, 2) + ", " + P.cluster_window_hours + " saat, %" + Math.round(100 * P.cluster_merge_link_share) + " bağ koşulu, en çok " + P.cluster_max_size +
    " başlık, en az " + P.event_min_outlets + " kurum). Elle denetlenen " + c.eventsHand + " olay girdi olarak olduğu gibi korundu; " + c.eventsAuto.toLocaleString("tr") + " olay otomatik. Kural, elle denetlenmiş referans olaylarla çift düzeyinde doğrulandı: kesinlik " +
    dec(K.pair_precision, 3) + ", duyarlılık " + dec(K.pair_recall, 3) + ", F1 <b>" + dec(K.pair_f1, 3) + "</b>. Veri güncellendiğinde, önceki derlemedeki bir olayın en az yarısını sürdüren olay onun kimliğini taşır; dağılan bir olayın bağlantısı, başlıklarının en az yarısını alan olaya gider. " +
    "Olay konuları, referans olayların konularıyla eğitilen sınıflandırıcıyla atandı (mikro F1 " + dec(T.microF1, 3) + ").</p>" +
    "<p><b>Hız.</b> Her olayda kurumun ilk başlığının saati; ilk yayınlayan kurum ve diğerlerinin ilk habere göre gecikmesi. Blok geçişi: bir bloğun açtığı olayı öbür bloktan en az bir kurumun vermesi.</p>" +
    "<p><b>Başlık–spot farkı.</b> Başlık puanı eksi aynı haberin spot puanı; ≥ 15 puan “başlık spotundan sert” sayıldı. Spotu olmayan ya da başlıkla aynı olan haberler dışarıda. Örnek listesi yalnızca bir olaya giren haberlerden seçilir.</p>" +
    "<p><b>Benzerlik haritası.</b> Etkin ve en az " + P.similarity_min_events + " olaya giren kurumlar. İki bileşen: olay kapsamının phi korelasyonu (kurum büyüklüğüne duyarsız; örtüşme katsayısı en çok olay veren kurumu herkese en yakın gösterir) ve en az 10 ortak olayda başlıkların ortalama karakter n-gram kosinüsü. İkisi 0–1 aralığına ölçeklenip ortalandı; konum klasik çok boyutlu ölçeklemeyle, ilişki testi 9.999 permütasyonlu Mantel testiyle.</p>" +
    "<p><b>Konu modeli.</b> 40 konulu Dirichlet çok terimli karışım (GSDMM) siyasi başlıklara uygulandı; her konu, sözcükleri en çok örtüşen referans temanın adını alır. Temaların kelimeleri İleri analiz sayfasında, kontrol edilebilir.</p></section>";
}

/* ---------------------------------------------------------------- footer */
function footer2() {
  var m = D.meta.counts;
  return '<footer class="foot xfoot"><div class="wrap"><div class="xfoot-g">' +
    '<div><div class="xfoot-lg" data-m="foot">' + (LOGO.c || "") + '</div><p class="xfoot-d">Aynı olay, farklı manşet.</p>' +
    '<p class="xwm">Manşet bütün kalır.</p><p class="xsmall">Hiçbir başlık kısaltılmaz, hiçbir kelime silinmez.</p>' +
    '<a class="xv1" href="' + V1URL + '" target="_blank" rel="noopener">Çapraz Manşet v1 · değişmeden kalır →</a></div>' +
    '<div><h2>Site</h2><a href="#/olaylar">Olaylar</a><a href="#/olaylar?t=kor">Kör noktalar</a><a href="#/anlati">Anlatı haritası</a><a href="#/kurumlar">Kurumlar</a>' +
    '<a href="#/kurumlar?t=karsilastir">Karşılaştır</a><a href="#/oruntu?q=secim">Kim neyi haber yapıyor</a><a href="#/oruntu?q=dil">Nasıl anlatıyor</a><a href="#/yontem">Nasıl çalışır</a></div>' +
    '<div><h2>Veri</h2><p><span class="num">' + m.articles.toLocaleString("tr") + "</span> başlık · <span class=\"num\">" + D.nE.toLocaleString("tr") +
    '</span> olay · <span class="num">' + D.meta.sources.length + "</span> kurum<br>" + WIN.range + "</p>" +
    "<p>Yerleşim ve sahiplik: sağlanan kayıt defteri, doğrulanmamış. Site doğruluk denetimi yapmaz; çerçevelemeyi ölçer.</p>" +
    fixLink("genel", "site", "") + "</div></div>" +
    '<div class="xfoot-b"><span class="mono">' + SITE_VERSION + ' · statik anlık görüntü · ' + esc(D.meta.built || "") + '</span><a class="footlink-adm" href="#/yonetim">Yönetim →</a></div></div></footer>';
}

function v2cAfter(path, tab, params) {
  if (path === "/olay" && EV[params.e]) {
    var e = EV[params.e];
    var draw = function () {
      var a = $("#spA"), b = $("#spB"), box = $("#spcard"); if (!a || !b || !box) return;
      var was = SPLITPAIR[e.i] || introPair(e), pair = SPLITPAIR[e.i] = [a.value, b.value], same = pair[0] === pair[1];
      vsSwap(box, same ? '<p class="note">İki farklı kurum seçin.</p>' : vsBlock(e, pair, undefined, a.options.length > 2));
      $("#spsay").textContent = same ? "İki farklı kurum seçin." : pair.filter(function (s, i) { return s !== was[i]; }).map(function (s) {
        return srcName(s) + ", " + SIDE[bloc(s)] + ": " + vsArt(e, narrOf(e), s).t; }).join(". ");
      var old = $("#spwrap .xshare input"); if (old) { old.remove(); $("#spwrap .xshare [role=status]").textContent = ""; }   /* it holds the previous pair's link */
      setRoute(olayRoute(e)); $("#spwrap [data-share]").setAttribute("data-share", olayRoute(e));
    };
    var a = $("#spA"), b = $("#spB");
    if (a) a.onchange = draw; if (b) b.onchange = draw;
    /* Step one side to its previous or next outlet: buttons, arrow keys while focus is in that side, or a sideways swipe on it. */
    var card = $("#spcard"), from = null;
    var step = function (p, dir) {
      var s = p.previousElementSibling ? b : a, top = p.getBoundingClientRect().top, onLink = p.querySelector(".xvs-t").contains(document.activeElement);
      s.value = stepOutlet([].map.call(s.options, function (o) { return o.value; }), s.value, (s === a ? b : a).value, dir);
      s.dispatchEvent(new Event("change"));
      p.querySelector(".xvs-t").classList.add("in");
      if (onLink) (p.querySelector(".xvs-t a") || p.querySelector("button")).focus({ preventScroll: true });
      /* The title and note above can change height; the buttons stay under the pointer. A gap rather than a scroll when they shrink: the page may be at its top. */
      var moved = p.getBoundingClientRect().top - top;
      if (moved < 0) p.closest(".xvs").previousElementSibling.style.paddingBottom = -moved + "px"; else scrollBy({ top: moved, behavior: "instant" });
    };
    var side = function (ev) { var p = ev.target.closest(".xvs-p"); return p && p.querySelector(".xvs-nav") ? p : null; };
    if (card) {
      card.onclick = function (ev) { var k = ev.target.closest("[data-step]"); if (k) step(side(ev), +k.getAttribute("data-step")); };
      card.onkeydown = function (ev) {
        var dir = { ArrowLeft: -1, ArrowRight: 1 }[ev.key], p = side(ev);
        if (!dir || !p || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || String(getSelection())) return;
        ev.preventDefault(); step(p, dir);
      };
      card.onpointerdown = function (ev) { from = ev.pointerType === "touch" && ev.isPrimary && side(ev) ? { p: side(ev), x: ev.clientX, y: ev.clientY } : null; };
      card.onpointercancel = function () { from = null; };   /* the browser took the touch to scroll or zoom */
      card.onpointerup = function (ev) {
        var f = from, dx = f && ev.clientX - f.x; from = null;
        if (!f || Math.abs(dx) < 40 || Math.abs(dx) < 2 * Math.abs(ev.clientY - f.y) || String(getSelection())) return;
        step(f.p, dx < 0 ? 1 : -1);
      };
    }
    var mf = $("#markflag");
    if (mf) mf.onclick = function () {
      var l = lsGet("cm2-markflags", []) || [];
      if (!l.some(function (f) { return f.e === e.i; })) { l.push({ e: e.i, pair: SPLITPAIR[e.i] || introPair(e), at: new Date().toISOString() }); lsSet("cm2-markflags", l); }
      mf.textContent = "Bildirildi — teşekkürler"; mf.classList.add("on");
    };
  }
}

function pgAdmin(q) {
  if ((q || {}).t === "bilissel") return pgDesk(q);   /* AI denetim masası (v7/desk.js); the report is ?v=ozet */
  if (v3on("reviewDesk") && (q || {}).t === "dogrulama") return v3deskPage();
  var h = pgAdminV2(q);
  if (tabOf(ADMIN, q || {}) !== "ozet") return h;
  var fx = (lsGet("cm2-fixes", []) || []).slice().reverse();
  var blk = '<section class="sec"><h2>Hata notları</h2><p class="sub">“Hata notu al” formuyla kaydedilenler. Yalnızca bu tarayıcıda saklanır; ' +
    "kaydı kendiliğinden değiştirmez.</p>" + (fx.length ? '<div class="scroller panel"><table><thead><tr><th>Tarih</th><th>Hedef</th><th>Ne yanlış</th><th>Kanıt</th><th>Durum</th></tr></thead><tbody>' +
    fx.map(function (f) {
      return '<tr><td class="mono">' + esc(f.at.slice(0, 16).replace("T", " ")) + "</td><td>" + esc(f.kind) + (f.label ? " · " + esc(f.label) : "") + "</td><td>" + esc(f.what) +
        "</td><td>" + (f.url ? '<a class="lnk" href="' + esc(f.url) + '" target="_blank" rel="noopener">bağlantı</a>' : "—") + "</td><td>" + esc(f.status) + "</td></tr>";
    }).join("") + "</tbody></table></div>" : '<p class="xempty">Not yok.</p>') + "</section>";
  var j = h.lastIndexOf("</div>");
  return h.slice(0, j) + blk + h.slice(j);
}



/* First article of each outlet in an event, in e.a order (the order the old filter()[0] used). */
var FIRSTBY = {};
function firstBy(e) {
  var m = FIRSTBY[e.i]; if (m) return m;
  m = FIRSTBY[e.i] = {};
  e.a.forEach(function (i) { var a = ART[i]; if (!m[a.s]) m[a.s] = a; });
  return m;
}
/* =====================================================================
   Çapraz Manşet 3.0 — interface layer. Runs inside the 2.0 app scope and
   only displays what cm3-core.js computes. Every element it adds carries
   data-cm3, so tests can scan exactly the 3.0 text.

   Feature flags: CM3.FLAGS. A flag set to true shows the feature to every
   reader; anything else shows it only in the preview (?shadow=1).
   ===================================================================== */
var V3 = { shadow: false };
function t3(k, o) { return o ? CM3.fill(CM3.TR[k], o) : CM3.TR[k]; }
function v3readShadow() {
  var s = location.search + "&" + location.hash.replace(/^#[^?]*\?/, "");
  var on = /(^|[?&])shadow=1(&|$)/.test(s), off = /(^|[?&])shadow=0(&|$)/.test(s);
  try {
    if (on) sessionStorage.setItem("cm3-shadow", "1");
    if (off) sessionStorage.removeItem("cm3-shadow");
    V3.shadow = sessionStorage.getItem("cm3-shadow") === "1";
  } catch (e) { V3.shadow = on; }
}
function v3on(name) { var f = CM3.FLAGS[name]; return f === true || (V3.shadow && f !== true); }

/* ------------------------------------------------- F4 · notice split */
function v3N() { if (!STAGE.got.index) throw new StageMiss(["index"]); return CM3.notices(D); }
function v3isIlanEvent(e) { return v3on("noticeSplit") && !!(e.x ? e.x.il : v3N().events[e.i].isIlan); }
function v3isIlanArt(a) { return v3on("noticeSplit") && !!v3N().byArt[a.i]; }
function v3haberCount(s, n) { var o = v3on("noticeSplit") && v3N().byOutlet[s]; return o ? o.haber : n; }
function v3noticeBeside(s) {
  var o = v3on("noticeSplit") && v3N().byOutlet[s];
  return o && o.ilan ? ' <span class="cm3-sub" data-cm3>' + esc(t3("noticeShort", { n: o.ilan })) + "</span>" : "";
}
function v3noticeTag(a) { return v3isIlanArt(a) ? '<span class="tag cm3-ntag" data-cm3>' + esc(t3("notice")) + "</span>" : ""; }
function v3noticeLines() {
  return '<div class="cm3-lines" data-cm3><p>' + esc(t3("noticeLine1")) + "</p><p>" + esc(t3("noticeLine2")) + "</p><p>" +
    esc(t3("noticeLine3")) + "</p></div>";
}
/* Resmî ilanlar page: notices listed one by one, grouped by issuing body, site and day.
   Notices are never events; the old notice clusters are described, not shown. */
var V3_KIND = { asliyeHukuk: "kAsliyeHukuk", sulhHukuk: "kSulhHukuk", asliyeCeza: "kAsliyeCeza", agirCeza: "kAgirCeza", sulhCeza: "kSulhCeza",
  aile: "kAile", is: "kIs", ticaret: "kTicaret", tuketici: "kTuketici", kadastro: "kKadastro", idare: "kIdare", mahkeme: "kMahkeme",
  icra: "kIcra", belediye: "kBelediye", kurum: "kKurum", diger: "kDiger" };
var V3_FAM = { court: "famCourt", enforcement: "famEnforcement", public: "famPublic", other: "famOther" };
var V3_FAMS = ["court", "enforcement", "public", "other"];
V3.nl = { fam: "all", outlet: "", q: "", shown: 60 };
function v3noticeRows() {
  if (V3.nlRows) return V3.nlRows;
  var n = v3N();
  V3.nlRows = Object.keys(n.byArt).map(function (i) { return ART[i]; }).map(function (a) {
    var k = CM3.noticeKind(a.t);
    return { a: a, kind: k.kind, fam: k.family, place: CM3.noticePlace(a.t) };
  }).sort(function (x, y) { return CM3.cmp(y.a.d, x.a.d) || CM3.cmp(x.a.t, y.a.t); });
  return V3.nlRows;
}
/* Families (filled) with their kinds beneath (hollow), as shares of all notices on one axis. */
function v3bars(rows, total) {
  return vzRows(rows.map(function (r, i) {
    return { k: "k" + i, label: (r.sub ? "· " : "") + r.label, span: "zero", val: r.n.toLocaleString("tr"),
      pts: [{ v: 100 * r.n / total, c: r.sub ? "var(--ink2)" : "var(--ink)", hollow: !!r.sub, big: !r.sub }],
      tip: "<span class='k'>" + esc(r.label) + "</span>" + r.n.toLocaleString("tr") + " ilan · " + orP(r.n / total) };
  }), { min: 0, max: Math.min(100, Math.ceil(110 * Math.max.apply(null, rows.map(function (r) { return r.n; })) / total / 10) * 10), fmt: function (v) { return "%" + orN(v); }, lw: 230, vw: 64, axis: "Bütün ilanlar içindeki pay. Dolu nokta ilan ailesi, içi boş nokta o ailedeki tür." });
}
/* Resmî ilanlar overview (above the finder): who issues them, and how many per day. */
function v3ilanOverview() {
  var rows = v3noticeRows(), total = rows.length; if (!total) return "";
  var days = {}, fam = {}, kind = {};
  rows.forEach(function (r) {
    days[r.a.d.slice(0, 10)] = (days[r.a.d.slice(0, 10)] || 0) + 1;
    fam[r.fam] = (fam[r.fam] || 0) + 1; kind[r.kind] = (kind[r.kind] || 0) + 1;
  });
  var kr = [];
  V3_FAMS.forEach(function (f) {
    if (!fam[f]) return;
    kr.push({ label: t3(V3_FAM[f]), n: fam[f] });
    Object.keys(V3_KIND).filter(function (k) { return kind[k] && rows.some(function (r) { return r.kind === k && r.fam === f; }); })
      .sort(function (a, b) { return kind[b] - kind[a]; })
      .forEach(function (k) { kr.push({ label: t3(V3_KIND[k]), n: kind[k], sub: true }); });
  });
  var top = kr.filter(function (r) { return !r.sub; }).sort(function (a, b) { return b.n - a.n; })[0];
  var nd = Object.keys(days).sort(), d0 = nd[0] || "", d1 = nd[nd.length - 1] || "";
  var dk = DAYS.filter(function (d) { return d >= d0 && d <= d1; }), dvs = dk.map(function (d) { return days[d] || 0; });
  var dsum = dvs.reduce(function (a, b) { return a + b; }, 0);
  var pct = function (n) { return "%" + CM3.pct1(n / total); };
  var pctP = function (n) { var s = CM3.pct1(n / total), d = s.replace(/\D/g, ""); return "%" + s + "’" + CM3.trSuffix(parseInt(d.slice(-1), 10)); };
  var dayWord = function (d) { return d ? +d.slice(8, 10) + " " + V3MONTH[+d.slice(5, 7) - 1] : ""; };
  return findingBlock({ id: "ilan-makam",
    claim: "Resmî ilanların " + pctP(top.n) + " “" + esc(top.label) + "” ailesinden; toplam " + orN(total) + " ilan var.",
    viz: v3bars(kr, total),
    read: "Dolu nokta ilan ailesini, içi boş nokta o ailedeki türü gösterir; her nokta bütün ilanlar içindeki payıdır.",
    how: "<p>" + esc(t3("nlKindSub")) + "</p>",
    table: vzTable(["İlanı veren makam", "İlan", "Pay"], kr.map(function (r) { return [(r.sub ? "· " : "") + r.label, orN(r.n), pct(r.n)]; })) }) +
  findingBlock({ id: "ilan-gun",
    claim: dayWord(d0) + " ile " + dayWord(d1) + " arasında günde ortalama " + dec(dsum / Math.max(1, dk.length), 1) + " ilan yayımlandı.",
    viz: vzLine("ilan-gun", dk.map(function (d) { return fmtD(d + "T00:00"); }), [
      { k: "d", label: "Günlük ilan", vals: dvs, c: "var(--ink2)", thin: true },
      { k: "m", label: "7 günlük ortalama", vals: vzRoll(dvs, 7), c: "var(--ink)", area: true }],
      { label: t3("nlDayHead") }),
    read: "İnce çizgi her günün ilan sayısı, kalın çizgi ve dolgu 7 günlük ortalamadır.",
    how: "<p>Her ilan başlığı, yayımlandığı günün sayacına eklenir; ortalama son 7 günü kapsar.</p>",
    table: vzTable(["Gün", "İlan"], dk.map(function (d, i) { return [fmtD(d + "T00:00"), dvs[i]]; })) });
}
/* Notices are not news: with the split on, their clusters leave topic lists, and the notices carry the "İlan" section.
   Done once per page load; switching the flag off (preview) restores the originals. */
function v3scrub() {
  var on = v3on("noticeSplit");
  if (V3.scrubbed === on || !STAGE.got.index) return;
  V3.scrubbed = on;
  var n = v3N();
  if (!V3.topicOrig) { V3.topicOrig = {}; Object.keys(TPX).forEach(function (k) { V3.topicOrig[k] = TPX[k]; }); V3.secOrig = {}; }
  Object.keys(V3.topicOrig).forEach(function (k) {
    var t = V3.topicOrig[k];
    if (!on) { TPX[k] = t; return; }
    var c = {}; Object.keys(t).forEach(function (f) { c[f] = t[f]; });
    c.e = t.e.filter(function (i) { return !v3isIlanEvent(EV[i]); });
    TPX[k] = c;
  });
  Object.keys(n.byArt).forEach(function (i) {
    var a = ART[i];
    if (!(a.i in V3.secOrig)) V3.secOrig[a.i] = a.c;
    a.c = on ? "ilan" : V3.secOrig[a.i];
  });
}
function v3topicList() { return (D.TP || []).map(function (x) { return TPX[x.k] || x; }); }
function v3outletNoticeTabs(k) {
  var n = v3N(), o = n.byOutlet[k]; if (!o) return "";
  function row(a) {
    return '<li><a href="' + esc(artUrl(a)) + '" target="_blank" rel="noopener">' + esc(a.t) + '</a><span class="mono">' + v3time(a) + "</span></li>";
  }
  var get = function (i) { return ART[i]; }, news = (latestNews()[k] || []).map(get);
  var ilan = Object.keys(n.byArt).map(get).filter(function (a) { return a.s === k; }).sort(function (x, y) { return CM3.cmp(y.d, x.d); });
  return '<section class="sec cm3-nt" data-cm3 id="cm3nt"><div class="xtabs" role="tablist" aria-label="' + esc(t3("news") + " / " + t3("notice")) + '">' +
    '<button class="xtab on" role="tab" aria-selected="true" aria-controls="cm3nt-h" id="cm3nt-th" data-nt="h">' + esc(t3("news")) + '&nbsp;<span class="num">' + orN(o.haber) + "</span></button>" +
    '<button class="xtab" role="tab" aria-selected="false" aria-controls="cm3nt-i" id="cm3nt-ti" data-nt="i">' + esc(t3("notice")) + '&nbsp;<span class="num">' + orN(o.ilan) + "</span></button>" +
    '<span class="xsmall cm3-share">' + esc(t3("noticeShare", { x: CM3.pct1(o.all ? o.ilan / o.all : 0) })) + ' ' + v3est() + "</span></div>" +
    '<div role="tabpanel" id="cm3nt-h" aria-labelledby="cm3nt-th"><ul class="cm3-list">' + news.map(row).join("") + "</ul></div>" +
    '<div role="tabpanel" id="cm3nt-i" aria-labelledby="cm3nt-ti" hidden>' + v3noticeLines() +
    (ilan.length ? '<ul class="cm3-list">' + ilan.map(row).join("") + "</ul>" : '<p class="xempty">' + esc(t3("noNotices")) + "</p>") + "</div></section>";
}
function v3wireTabs(root) {
  var tabs = root.querySelectorAll("[data-nt]");
  [].forEach.call(tabs, function (b) {
    b.onclick = function () {
      [].forEach.call(tabs, function (o) {
        var on = o === b; o.classList.toggle("on", on); o.setAttribute("aria-selected", on ? "true" : "false");
        document.getElementById(o.getAttribute("aria-controls")).hidden = !on;
      });
    };
  });
}

/* ---------------------------------------------- F2 · panel health */
var V3_BLOC_KEY = { left: "blocLeft", mid: "blocMid", right: "blocRight" };
function v3chip(r, admitted) {
  if (r.noData) {
    return '<a class="cm3-chip ghost" href="' + v3ghostHref() + '"><span class="nm">' + esc(r.name) + '</span><span class="lb">' + esc(t3("noData")) + "</span></a>";
  }
  var w = Math.max(2, Math.round(r.eventShare * 100));
  return '<span class="cm3-chip' + (admitted ? "" : " thin") + '" title="' + esc(t3("eventShareTip", { x: CM3.pct1(r.eventShare), days: r.days, n: r.headlines })) + '">' +
    '<span class="nm">' + esc(r.name) + '</span><span class="bar" aria-hidden="true"><i style="width:' + w + '%"></i></span>' +
    '<span class="lb">' + (admitted ? "%" + CM3.pct1(r.eventShare) : esc(t3("thinData"))) + "</span></span>";
}
// Register outlets the site has no profile for: a fourth row of ghost chips, no placement.
function v3noneRow() {
  if (!v3on("register")) return "";
  var ex = CM3.registerExtras(D); if (!ex.length) return "";
  return '<div class="cm3-ph-row none"><div class="cm3-ph-h"><span class="xlean mid">' + esc(t3("blocNone")) + "</span>" +
    '<span class="num">' + esc(t3("activeOutlets", { a: 0, n: ex.length })) + '</span></div><div class="cm3-chips">' +
    ex.map(function (r) { return v3chip({ noData: true, name: r.name }, false); }).join("") + "</div></div>";
}
function v3ghostHref() { return v3on("register") ? "#/yontem?s=kayit" : "#/yontem?s=veri"; }
function v3panelRows(rule) {
  var rows = CM3.panel(D), key = rule === "new" ? "admittedNew" : "admittedOld";
  return ["left", "mid", "right"].map(function (b) {
    var rs = rows.filter(function (r) { return r.bloc === b; })
      .sort(function (x, y) { return (y[key] - x[key]) || (y.eventShare - x.eventShare) || (x.name < y.name ? -1 : 1); });
    var adm = rs.filter(function (r) { return r[key]; }).length;
    return '<div class="cm3-ph-row ' + b + '"><div class="cm3-ph-h"><span class="xlean ' + b + '">' + esc(t3(V3_BLOC_KEY[b])) + "</span>" +
      '<span class="num">' + esc(t3("activeOutlets", { a: adm, n: rs.length })) + "</span></div>" +
      '<div class="cm3-chips">' + rs.map(function (r) { return v3chip(r, r[key]); }).join("") + "</div></div>";
  }).join("") + v3noneRow();
}
function v3criteria(rule) {
  var P = CM3.PARAMS, o = { days: P.minDays, share: CM3.pct1(P.minEventShare), perDay: P.minPerDay };
  return esc(t3(rule !== "new" ? "criteriaDays" : P.minPerDay == null ? "criteriaShare" : "criteriaAll", o));
}
function v3panelHealth() {
  var adm = CM3.panel(D).filter(function (r) { return r.admittedOld; });
  var low = adm.slice().sort(function (a, b) { return a.eventShare - b.eventShare; })[0];
  var h = '<section class="cm3-ph" data-cm3 aria-labelledby="cm3ph-h"><div class="cm3-ph-top"><h2 id="cm3ph-h">' + esc(t3("panelHealth")) + "</h2>" +
    '<p class="xsmall mono">' + v3criteria("old") + "</p></div>" + v3panelRows("old") +
    (low ? '<p class="cm3-ph-low">' + esc(t3("lowestShare", { outlet: low.name, x: CM3.pct1(low.eventShare) })) + "</p>" : "");
  if (V3.shadow) {
    h += '<div class="cm3-ph-shadow"><div class="cm3-ph-top"><h3>' + esc(t3("shadowRule")) + '</h3><p class="xsmall mono">' + v3criteria("new") + "</p></div>" +
      v3panelRows("new") + "</div>";
  }
  return h + "</section>";
}
function v3panelLine() {
  var c = { left: 0, right: 0 };
  CM3.panel(D).forEach(function (r) { if (r.admittedOld && c[r.bloc] != null) c[r.bloc]++; });
  return '<span class="cm3-n mono" data-cm3>' + esc(t3("panelLine", { l: c.left, r: c.right })) + "</span>";
}

/* ---------------------------------------------- F1 · owner voices */

/* ---------------------------------------------- F5 · echo chain */
function v3time(a) {
  return CM3.timeQuality(a.d) === "real" ? fmtDT(a.d) : fmtD(a.d.slice(0, 10) + "T00:00") + " · " + esc(t3("noTime"));
}
function v3echo(e) {
  var cl = CM3.eventClusters(D, e);
  if (!cl.length) return "";
  return '<section class="cm3-echo" data-cm3><h2>' + esc(t3("similar")) + "</h2>" + cl.map(function (c) {
    var first = c.order[0];
    return '<div class="cm3-cl"><p class="eyebrow">' + esc(c.known ? t3("firstSeen") : t3("orderUnknown")) + "</p>" +
      (c.known ? '<div class="cm3-cl-h"><b>' + esc(srcName(first.s)) + '</b><span class="mono">' + v3time(first) + "</span>" +
        '<p><a href="' + esc(artUrl(first)) + '" target="_blank" rel="noopener">' + esc(first.t) + "</a></p></div>" :
        '<p class="cm3-cl-t">' + esc(c.members[0].t) + "</p>") +
      '<ul class="cm3-list">' + c.order.slice(c.known ? 1 : 0).map(function (a) {
        return '<li><a href="' + esc(artUrl(a)) + '" target="_blank" rel="noopener">' + esc(srcName(a.s)) + '</a><span class="mono">' + v3time(a) + "</span></li>";
      }).join("") + "</ul></div>";
  }).join("") + '<p class="xsmall">' + esc(t3("similarLine")) + "</p></section>";
}

/* ---------------------------------------------- F12 · marked-word appeal */
function v3decorateSplits(root) {
  if (!v3on("appeal") || !CM3.CONFIG.correctionEndpoint) return; /* no endpoint: do not collect an objection nobody receives */
  [].forEach.call((root || document).querySelectorAll(".xsplit, .xvs"), function (sp) {
    if (!sp.querySelector("mark.mw") || sp.closest(".v7-fc")) return;
    var nx = sp.nextElementSibling;
    if (nx && nx.classList.contains("cm3-appeal")) return;
    sp.insertAdjacentHTML("afterend", '<button type="button" class="cm3-appeal" data-cm3>' + esc(t3("appealBtn")) + "</button>");
  });
}
function v3openAppeal(btn) {
  var sp = btn.previousElementSibling; if (!sp || !sp.matches(".xsplit, .xvs")) return;
  var side = function (p) { return { outlet: (p.querySelector(".xsp-o, .xvs-o") || {}).textContent || "", title: (p.querySelector(".xsp-h, .xvs-t") || {}).textContent || "" }; };
  var ps = sp.querySelectorAll(".xsp-p, .xvs-p"), A = side(ps[0]), B = side(ps[1]);
  var words = [], seen = {};
  [].forEach.call(sp.querySelectorAll("mark.mw"), function (m) { if (!seen[m.textContent]) { seen[m.textContent] = 1; words.push(m.textContent); } });
  var d = document.createElement("div");
  d.className = "cm3-dlg"; d.setAttribute("data-cm3", ""); d.setAttribute("data-lenis-prevent", "");
  d.innerHTML = '<form role="dialog" aria-modal="true" aria-labelledby="cm3a-h" novalidate>' +
    '<h2 id="cm3a-h">' + esc(t3("appealTitle")) + "</h2>" +
    '<p class="xsmall">' + esc(t3("appealScope")) + "</p>" +
    '<div class="cm3-a-pair"><p><b>' + esc(A.outlet) + "</b> " + esc(A.title) + "</p><p><b>" + esc(B.outlet) + "</b> " + esc(B.title) + "</p></div>" +
    '<fieldset><legend>' + esc(t3("appealWords")) + "</legend>" + words.map(function (w, i) {
      return '<label class="cm3-wchip"><input type="radio" name="word" value="' + esc(w) + '"' + (i ? "" : " checked") + "> " + esc(w) + "</label>";
    }).join("") + "</fieldset>" +
    '<label>' + esc(t3("appealName")) + '<input name="name" autocomplete="name" maxlength="160" required></label>' +
    '<label>' + esc(t3("appealEmail")) + '<input name="email" type="email" autocomplete="email" maxlength="320" required></label>' +
    '<label>' + esc(t3("appealText")) + '<textarea name="text" rows="4" maxlength="12000" required aria-describedby="cm3a-c"></textarea></label>' +
    '<p class="xsmall mono" id="cm3a-c" aria-live="polite">' + esc(t3("appealCount", { n: 0 })) + "</p>" +
    '<label>' + esc(t3("appealLink")) + '<input name="link" type="url" inputmode="url" placeholder="https://"></label>' +
    '<label class="cm3-hp" aria-hidden="true">Web<input name="website" tabindex="-1" autocomplete="off"></label>' +
    '<label class="cm3-consent"><input type="checkbox" name="consent"> ' + esc(t3("appealConsent")) + "</label>" +
    '<p class="xsmall">' + esc(t3("appealNoPromise")) + "</p>" +
    '<p class="cm3-err" role="alert"></p>' +
    '<div class="cm3-a-b"><button type="button" class="chip" data-x>' + esc(t3("appealCancel")) + '</button><button type="submit" class="xbtn">' + esc(t3("appealSend")) + "</button></div></form>";
  var f = d.querySelector("form"), err = d.querySelector(".cm3-err"), cnt = d.querySelector("#cm3a-c");
  var dlg = wireDialog(d, btn, "appeal|" + sp.getAttribute("data-e") + "|" + A.outlet + "|" + B.outlet);
  f.text.oninput = function () { cnt.textContent = t3("appealCount", { n: f.text.value.trim().length }); };
  f.text.oninput();
  var ERR = { name: "errName", email: "errEmail", text: "errText", link: "errLink", consent: "errConsent", word: "errWord" };
  function failMessage(r, first) {
    if (first) return t3(ERR[first]);
    if (r.disabled) return t3("appealDisabled");
    if (r.cooldown) return t3("appealWait");
    if (r.errors) return "";
    return t3("appealFailed");
  }
  f.onsubmit = function (ev) {
    ev.preventDefault();
    var w = f.querySelector('input[name="word"]:checked');
    var inp = { name: f.name.value, email: f.email.value, text: f.text.value, link: f.link.value, consent: f.consent.checked,
      word: w ? w.value : "", honeypot: f.website.value, eventId: sp.getAttribute("data-e"), a: A, b: B };
    var storage = null; try { storage = window.localStorage; } catch (e) {}
    CM3.appeal.submit(inp, { fetch: window.fetch && window.fetch.bind(window), endpoint: CM3.CONFIG.correctionEndpoint, storage: storage }).then(function (r) {
      if (r.ok) {
        dlg.done();
        f.innerHTML = '<h2 id="cm3a-h">' + esc(t3("appealOk", { id: r.id })) + '</h2><div class="cm3-a-b"><button type="button" class="xbtn" data-x>' + esc(t3("close")) + "</button></div>";
        f.querySelector("[data-x]").focus();
        return;
      }
      var first = r.errors && r.errors.filter(function (k) { return ERR[k]; })[0];
      err.textContent = failMessage(r, first);
      if (first && f[first] && f[first].focus) f[first].focus();
    });
  };
  setTimeout(function () { f.name.focus(); }, 20);
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest(".cm3-appeal");
  if (b) v3openAppeal(b);
});

/* ------------------------------------------- evidence gate and reading list */
var V3_GRADE = { A: "gradeA", B: "gradeB", C: "gradeC", D: "gradeD", E: "gradeE" };
function v3gate() {
  var L = CM3.literature(); if (!L.length) return "";
  var by = {}; L.forEach(function (x) { by[x.grade] = (by[x.grade] || 0) + 1; });
  var ok = L.filter(function (x) { return x.eligible; }).length;
  return '<div class="cm3-gate" data-cm3><h3>' + esc(t3("gateHead")) + '</h3><p class="sub">' + esc(t3("gateSub")) + "</p>" +
    '<div class="cm3-ladder" role="list">' + ["A", "B", "C", "D", "E"].map(function (g) {
      var n = by[g] || 0, el = L.filter(function (x) { return x.grade === g && x.eligible; }).length;
      return '<div class="cm3-rung g' + g + '" role="listitem"><span class="lb">' + esc(t3(V3_GRADE[g])) + '</span>' +
        '<span class="bar" aria-hidden="true"><i style="width:' + Math.round(100 * n / L.length) + '%"></i><i class="ok" style="width:' + Math.round(100 * el / L.length) + '%"></i></span>' +
        '<span class="num">' + esc(t3("gateSources", { n: n })) + "</span></div>";
    }).join("") + '</div><p class="cm3-gate-n num">' + esc(t3("gateCount", { a: ok, n: L.length })) + "</p></div>";
}
function v3pipeline() {
  var cited = CM3.ownerGroups(D).some(function (g) { return g.source; });
  var st = function (flag) { return flag == null ? "stFixed" : v3on(flag) ? "stOn" : "stOff"; };
  var main = [["p1", null], ["p2", "noticeSplit"], ["p3", null], ["p4", "shadow"], ["p5", "echoChain"], ["p6", "echoChain"], ["p7", "stemMatch"], ["p8", "owner"]];
  var side = [["p9", "audit"], ["p10", "audit"]];
  var state = function (k) { return k === "shadow" ? "stShadow" : k === "owner" ? (cited ? (v3on("ownerVoices") ? "stOn" : "stOff") : "stPending") : k === "audit" ? "stOn" : st(k); };
  var box = function (s) {
    var sk = state(s[1]);
    return '<li class="cm3-step ' + sk + '"><b>' + esc(t3(s[0])) + "</b><span>" + esc(t3(s[0] + "d")) + '</span><em>' + esc(t3(sk)) + "</em></li>";
  };
  return '<div class="cm3-pipe" data-cm3><p class="sub">' + esc(t3("pipeSub")) + "</p>" +
    '<p class="eyebrow">' + esc(t3("pipeMain")) + '</p><ol class="cm3-steps">' + main.map(box).join("") + "</ol>" +
    '<p class="eyebrow">' + esc(t3("pipeSide")) + '</p><ul class="cm3-steps side">' + side.map(box).join("") + "</ul></div>";
}
function v3methodSection() {
  return '<section class="sec cm3-method" data-cm3 id="cm3method"><h2>' + esc(t3("pipeHead")) + "</h2>" + v3pipeline() + v3gate() + "</section>";
}

/* ------------------------------------------- review desk (ADR-001) */
var V3_COLL = { ilan: "review/ilan/items", yanki: "review/yanki/items", isaret: "review/isaret/items",
  registry: "decisions/registry/items", owners: "decisions/owners/items" };
V3.store = { ilan: {}, yanki: {}, isaret: {}, registry: {}, owners: {} };
V3.storeState = "pending"; V3.desk = "ilan"; V3.onlyOpen = false; V3.queue = {};
// The "tahmini" tag stays until the notice review passes.
function v3est() { return v3gates().ilan.pass ? "" : '<span class="cm3-tag">' + esc(t3("estimated")) + "</span>"; }
function v3withStem(on, fn) {
  var keep = CM3.FLAGS.stemMatch, keepShadow = V3.shadow;
  CM3.FLAGS.stemMatch = on; V3.shadow = false;
  try { return fn(); } finally { CM3.FLAGS.stemMatch = keep; V3.shadow = keepShadow; }
}
function v3marks(a, b) { var c = compareHeads(a, b); return c.markA.concat(c.markB); }
function v3sets(withMarks) {
  if (withMarks && !V3.setsM) {
    V3.setsM = CM3.reviewSets(D, { old: function (a, b) { return v3withStem(false, function () { return v3marks(a, b); }); },
      "new": function (a, b) { return v3withStem(true, function () { return v3marks(a, b); }); } });
    V3.sets = V3.setsM;
  }
  return V3.sets || (V3.sets = CM3.reviewSets(D));
}
function v3answers(k) { var m = {}, st = V3.store[k]; Object.keys(st).forEach(function (id) { m[id] = k === "isaret" ? st[id] : st[id].answer; }); return m; }
function v3gates() {
  /* scoring needs only which items the rule flagged; the items themselves need every headline */
  var sets = wholeTotal("gates", function () {
    var s = v3sets(), flags = function (it) { return { id: it.id, flagged: it.flagged }; };
    return { ilan: s.ilan.map(flags), yanki: s.yanki.map(flags) };
  });
  var ilan = CM3.scoreIlan(sets.ilan, v3answers("ilan")), yanki = CM3.scoreYanki(sets.yanki, v3answers("yanki"));
  var isaret = Object.keys(V3.store.isaret).length ? CM3.scoreIsaret(v3sets(true).isaret, v3answers("isaret")) : { total: 100, done: 0, pass: false };
  return { ilan: ilan, yanki: yanki, isaret: isaret };
}
function v3bindStore() {
  if (V3.bound) return; V3.bound = true;
  var cl = window.claude;
  if (!cl || typeof cl.use !== "function") { V3.storeState = "none"; return; }
  Promise.all([cl.use("db"), cl.use("user")]).then(function (r) {
    V3.db = r[0]; V3.user = r[1];
    if (!V3.db) { V3.storeState = "none"; v3storeChanged(); return; }
    V3.storeState = "ok";
    if (V3.user) {
      V3.user.id().then(function (id) { V3.uid = id; });
      V3.user.can("data.write").then(function (v) { V3.canWrite = v; v3deskSync(); });
      V3.user.canEdit().then(function (v) { V3.canEdit = v; v3deskSync(); });
    }
    Object.keys(V3_COLL).forEach(function (k) {
      V3.db.collection(V3_COLL[k]).onSnapshot(function (snap) {
        var m = {}; snap.docs.forEach(function (d) { if (d.exists) m[d.id] = d.data(); });
        V3.store[k] = m; v3storeChanged();
      }, function () { V3.storeState = "none"; v3storeChanged(); });
    });
    v3storeChanged();
  }, function () { V3.storeState = "none"; v3storeChanged(); });
}
function v3sig() {
  return JSON.stringify([v3gates().ilan.pass, Object.keys(CM3.OWNER_SOURCES).sort()]);
}
function v3storeChanged() {
  CM3.applyOwnerSources(D, V3.store.owners);
  var sig = v3sig(), path = location.hash.replace(/^#/, "").split("?")[0];
  if (V3.lastSig != null && sig !== V3.lastSig && !document.getElementById("cm3desk")) { V3.lastSig = sig; route(); return; }
  V3.lastSig = sig;
  v3deskSync();
  var st = document.getElementById("cm3status"); if (st) st.outerHTML = v3statusTable();
}
function v3write(coll, id, body) {
  if (!V3.db) return Promise.resolve(false);
  var b = {}; Object.keys(body).forEach(function (k) { b[k] = body[k]; });
  b.by = V3.uid || null; b.at = new Date().toISOString();
  V3.store[coll] = Object.assign({}, V3.store[coll]); V3.store[coll][id] = b; v3deskSync();
  var key = coll + "/" + id, prev = V3.queue[key] || Promise.resolve();
  // One write at a time per document.
  var p = prev.then(function () { return V3.db.doc(V3_COLL[coll] + "/" + id).set(b); }).then(function () { return true; }, function (e) {
    var code = e && e.code;
    if (code === "invalid_argument") V3.readOnly = true;
    v3deskMsg(code === "invalid_argument" ? "deskSaveDenied" : code === "quota_exceeded" ? "deskQuota" : "deskSaveFail");
    return false;
  });
  V3.queue[key] = p;
  return p;
}
function v3deskMsg(k) { var m = document.getElementById("cm3desk-msg"); if (m) m.textContent = k ? t3(k) : ""; }
function v3stateWord(sc) { return sc.pass ? "stPass" : sc.done === 0 ? "stNotStarted" : sc.done < sc.total ? "stRunning" : "stFail"; }
function v3pctOrDash(x) { return x == null ? "—" : CM3.pct1(x); }
function v3scoreLine(k) {
  var g = v3gates()[k];
  if (!g.done) return t3("noScore");
  if (k === "ilan") return t3("scoreIlan", { p: v3pctOrDash(g.precision), m: v3pctOrDash(g.miss) });
  if (k === "yanki") return t3("scoreYanki", { a: g.flaggedSame, b: g.flagged, c: g.plainSame, d: g.plain });
  return t3("scoreIsaret", { o: v3pctOrDash(g.oldShare), n: v3pctOrDash(g.newShare) });
}
function v3passLine(k) {
  return t3("passLine", { line: k === "ilan" ? t3("lineIlan", { x: CM3.pct1(CM3.PARAMS.noticePrecisionPass) }) : k === "yanki" ? t3("lineYanki") :
    k === "isaret" ? t3("lineIsaret", { x: CM3.pct1(CM3.PARAMS.markRealPass) }) : k === "kayit" ? t3("lineRegistry") : t3("lineOwner") });
}
function v3deskCounts() {
  var sets = v3sets(), aud = CM3.registryAudit(D).filter(function (r) { return r.agrees === false; }), groups = CM3.ownerGroups(D);
  return { ilan: [v3gates().ilan.done, sets.ilan.length], yanki: [v3gates().yanki.done, sets.yanki.length],
    isaret: [Object.keys(V3.store.isaret).filter(function (id) { var a = V3.store.isaret[id]; return a.realX != null && a.realY != null; }).length, 100],
    kayit: [aud.filter(function (r) { return V3.store.registry[r.slug]; }).length, aud.length],
    sahip: [groups.filter(function (g) { return g.source; }).length, groups.length] };
}
function v3deskPage() {
  v3bindStore();
  var panels = [["ilan", "panelIlan"], ["yanki", "panelYanki"], ["isaret", "panelIsaret"], ["kayit", "panelKayit"], ["sahip", "panelSahip"]];
  return '<div class="wrap page cm3-desk" id="cm3desk" data-cm3><div class="phead"><div class="eyebrow">' + esc(t3("deskTab")) + "</div><h1>" + esc(t3("deskHead")) + "</h1>" +
    '<p class="lede">' + esc(t3("deskLede")) + "</p></div>" +
    '<p class="cm3-desk-state" id="cm3desk-state" role="status"></p><p class="cm3-err" id="cm3desk-msg" role="alert"></p>' +
    '<div class="xtabs cm3-desk-tabs" role="tablist">' + panels.map(function (p) {
      return '<button class="xtab' + (V3.desk === p[0] ? " on" : "") + '" role="tab" aria-selected="' + (V3.desk === p[0]) + '" data-desk="' + p[0] + '">' + esc(t3(p[1])) +
        ' <span class="num" data-count="' + p[0] + '"></span></button>';
    }).join("") + '</div><section id="cm3desk-panel"></section></div>';
}
function v3ansButtons(coll, id, cur) {
  return '<div class="cm3-ans" role="group">' + [["e", "yes"], ["h", "no"]].map(function (o) {
    return '<button type="button" data-ans="' + coll + "|" + id + "|" + o[0] + '" aria-pressed="' + (cur === o[0]) + '">' + esc(t3(o[1])) + "</button>";
  }).join("") + "</div>";
}
function v3headline(a) {
  return '<p class="cm3-q-h"><b>' + esc(srcName(a.s)) + '</b> <a href="' + esc(artUrl(a)) + '" target="_blank" rel="noopener">' + esc(a.t) + "</a></p>";
}
function v3deskPanel() {
  var k = V3.desk, h = "";
  if (k === "ilan" || k === "yanki" || k === "isaret") {
    var items = k === "isaret" ? v3sets(true).isaret : v3sets()[k];
    h += '<div class="cm3-score" data-score="' + k + '"></div><p class="xsmall">' + esc(t3("deskBlind")) + "</p>" +
      '<label class="xcheck"><input type="checkbox" id="cm3open"' + (V3.onlyOpen ? " checked" : "") + "> " + esc(t3("onlyOpen")) + "</label>" +
      '<p class="eyebrow" style="margin-top:12px">' + esc(t3(k === "ilan" ? "qIlan" : k === "yanki" ? "qYanki" : "qIsaret")) + '</p><ol class="cm3-qs">';
    items.forEach(function (it) {
      var st = V3.store[k][it.id];
      if (k === "ilan") h += '<li class="cm3-q" data-q="' + it.id + '"><span class="mono">' + it.id + "</span>" + v3headline(it.a) + v3ansButtons("ilan", it.id, st && st.answer) + "</li>";
      else if (k === "yanki") h += '<li class="cm3-q" data-q="' + it.id + '"><span class="mono">' + it.id + "</span>" + v3headline(it.a) + v3headline(it.b) + v3ansButtons("yanki", it.id, st && st.answer) + "</li>";
      else {
        var box = function (lab, list, f) {
          return '<div class="cm3-set"><span class="eyebrow">' + esc(t3(lab)) + "</span><span>" + (list.length ? list.map(esc).join(" · ") : esc(t3("noMarks"))) + "</span>" +
            (list.length ? '<label class="cm3-num"><input type="number" min="0" max="' + list.length + '" inputmode="numeric" data-mark="' + it.id + "|" + f + '" value="' +
              (st && st[f] != null ? st[f] : "") + '" aria-label="' + esc(t3(lab)) + '"> / ' + list.length + "</label>" : "") + "</div>";
        };
        h += '<li class="cm3-q" data-q="' + it.id + '"><span class="mono">' + it.id + "</span>" + v3headline(it.a) + v3headline(it.b) +
          box("setX", it.X, "realX") + box("setY", it.Y, "realY") + "</li>";
      }
    });
    h += "</ol>";
  } else if (k === "kayit") {
    var B = { left: "blocLeft", mid: "blocMid", right: "blocRight" };
    h += '<div class="cm3-score" data-score="kayit"></div><p class="xsmall">' + esc(t3("deskAdminOnly")) + " " + esc(t3("regNoEffect")) + "</p>";
    CM3.registryAudit(D).filter(function (r) { return r.agrees === false; }).forEach(function (r) {
      var st = V3.store.registry[r.slug] || {};
      h += '<div class="cm3-card" data-reg="' + r.slug + '"><h3>' + esc(r.name) + '</h3><p class="xsmall mono">' +
        esc(t3("regRow", { label: r.label, p: r.placement, rule: t3(B[r.blocByRule]), lbl: t3(B[r.blocByLabel]) })) + "</p>" +
        '<fieldset><label><input type="radio" name="reg-' + r.slug + '" value="placement"' + (st.decision === "placement" ? " checked" : "") + "> " + esc(t3("regKeep")) + "</label>" +
        '<label><input type="radio" name="reg-' + r.slug + '" value="label"' + (st.decision === "label" ? " checked" : "") + "> " + esc(t3("regLabel")) + "</label></fieldset>" +
        '<label class="cm3-field">' + esc(t3("regNote")) + '<textarea rows="2" maxlength="1000" id="reg-note-' + r.slug + '">' + esc(st.note || "") + "</textarea></label>" +
        '<button type="button" class="xbtn" data-savereg="' + r.slug + '">' + esc(t3("save")) + "</button>" +
        (st.at ? '<p class="xsmall">' + esc(t3("savedAt", { at: st.at.slice(0, 16).replace("T", " ") })) + "</p>" : "") + "</div>";
    });
  } else {
    var lit = CM3.literature().filter(function (x) { return x.eligible; });
    h += '<div class="cm3-score" data-score="sahip"></div><p class="xsmall">' + esc(t3("deskAdminOnly")) + "</p>";
    CM3.ownerGroups(D).forEach(function (g) {
      var sid = CM3.safeId(g.key), st = V3.store.owners[sid] || {};
      h += '<div class="cm3-card" data-own="' + sid + '"><h3>' + esc(g.label) + '</h3><p class="xsmall">' + esc(t3("ownMembers", { m: g.members.map(srcName).join(", ") })) + "</p>" +
        (g.source ? '<p class="cm3-ok">' + esc(t3("ownAccepted", { title: g.source.title })) + "</p>" : "") +
        '<label class="cm3-field">' + esc(t3("ownPick")) + '<select id="own-lit-' + sid + '"><option value="">' + esc(t3("ownNone")) + "</option>" +
        lit.map(function (x) { return '<option value="' + x.src.n + '"' + (+st.lit === +x.src.n ? " selected" : "") + ">" + esc(x.src.authors + " · " + x.src.year + " · " + x.src.title) + "</option>"; }).join("") +
        "</select></label><p class=\"xsmall\">" + esc(t3("ownManual")) + "</p>" +
        '<div class="cm3-grid3"><label class="cm3-field">' + esc(t3("ownTitle")) + '<input id="own-title-' + sid + '" value="' + esc(st.title || "") + '"></label>' +
        '<label class="cm3-field">' + esc(t3("ownUrl")) + '<input id="own-url-' + sid + '" type="url" inputmode="url" value="' + esc(st.url || "") + '"></label>' +
        '<label class="cm3-field">' + esc(t3("ownDate")) + '<input id="own-date-' + sid + '" value="' + esc(st.date || "") + '"></label></div>' +
        '<button type="button" class="xbtn" data-saveown="' + sid + '">' + esc(t3("save")) + '</button><p class="cm3-err" id="own-err-' + sid + '"></p></div>';
    });
  }
  var box2 = document.getElementById("cm3desk-panel"); if (box2) box2.innerHTML = h;
  v3deskSync();
}
function v3deskSync() {
  var desk = document.getElementById("cm3desk"); if (!desk) return;
  var st = document.getElementById("cm3desk-state");
  if (st) st.textContent = V3.storeState === "pending" ? t3("deskConnecting") : V3.storeState === "none" ? t3("deskNoStore") :
    (V3.readOnly || V3.canWrite === false) ? t3("deskReadOnly") : "";
  var counts = v3deskCounts();
  [].forEach.call(desk.querySelectorAll("[data-count]"), function (n) { var c = counts[n.getAttribute("data-count")]; n.textContent = t3("progress", { d: c[0], n: c[1] }); });
  var sc = desk.querySelector("[data-score]");
  if (sc) {
    var k = sc.getAttribute("data-score"), word;
    if (k === "kayit" || k === "sahip") word = counts[k][0] === counts[k][1] ? "stDecided" : "stAwait";
    else word = v3stateWord(v3gates()[k]);
    sc.innerHTML = '<p><span class="cm3-state ' + word + '">' + esc(t3(word)) + '</span> <span class="num">' + esc(t3("progress", { d: counts[k][0], n: counts[k][1] })) + "</span></p>" +
      (k === "kayit" || k === "sahip" ? "" : "<p>" + esc(v3scoreLine(k)) + "</p>") + '<p class="xsmall">' + esc(v3passLine(k)) + "</p>";
  }
  [].forEach.call(desk.querySelectorAll("[data-ans]"), function (b) {
    var p = b.getAttribute("data-ans").split("|"), cur = V3.store[p[0]][p[1]];
    b.setAttribute("aria-pressed", cur && cur.answer === p[2] ? "true" : "false");
  });
  var lockAll = V3.storeState !== "ok" || V3.readOnly || V3.canWrite === false, lockAdmin = lockAll || V3.canEdit === false;
  [].forEach.call(desk.querySelectorAll("[data-ans],[data-mark]"), function (b) { b.disabled = lockAll; });
  [].forEach.call(desk.querySelectorAll("[data-savereg],[data-saveown],[data-reg] input,[data-reg] textarea,[data-own] input,[data-own] select"), function (b) { b.disabled = lockAdmin; });
  [].forEach.call(desk.querySelectorAll(".cm3-q"), function (li) {
    var id = li.getAttribute("data-q"), coll = V3.desk, cur = V3.store[coll] && V3.store[coll][id];
    var done = coll === "isaret" ? cur && cur.realX != null && cur.realY != null : cur && cur.answer;
    li.classList.toggle("done", !!done); li.hidden = V3.onlyOpen && !!done;
  });
}
function v3deskWire() {
  var desk = document.getElementById("cm3desk"); if (!desk) return;
  desk.addEventListener("click", function (ev) {
    var t = ev.target.closest("button"); if (!t) return;
    if (t.hasAttribute("data-desk")) {
      V3.desk = t.getAttribute("data-desk"); v3deskMsg("");
      [].forEach.call(desk.querySelectorAll("[data-desk]"), function (o) { var on = o === t; o.classList.toggle("on", on); o.setAttribute("aria-selected", on); });
      v3deskPanel(); return;
    }
    if (t.hasAttribute("data-ans")) { var p = t.getAttribute("data-ans").split("|"); v3write(p[0], p[1], { answer: p[2] }); return; }
    if (t.hasAttribute("data-savereg")) {
      var slug = t.getAttribute("data-savereg"), r = desk.querySelector('input[name="reg-' + slug + '"]:checked');
      if (!r) return;
      v3write("registry", slug, { decision: r.value, note: (document.getElementById("reg-note-" + slug).value || "").trim() }).then(function (ok) { if (ok) v3deskPanel(); });
      return;
    }
    if (t.hasAttribute("data-saveown")) {
      var sid = t.getAttribute("data-saveown"), err = document.getElementById("own-err-" + sid);
      var litv = document.getElementById("own-lit-" + sid).value, ref;
      if (litv) ref = { lit: +litv };
      else ref = { title: document.getElementById("own-title-" + sid).value.trim(), url: document.getElementById("own-url-" + sid).value.trim(),
        date: document.getElementById("own-date-" + sid).value.trim() };
      var bad = ref.lit != null ? !CM3.citation(ref) : !(ref.title && /^https:\/\/\S+\.\S+/.test(ref.url) && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(ref.date));
      err.textContent = bad ? t3(ref.lit != null ? "ownRefusedLit" : "ownRefusedDoc") : "";
      if (!bad) v3write("owners", sid, ref).then(function (ok) { if (ok) v3deskPanel(); });
    }
  });
  desk.addEventListener("change", function (ev) {
    var t = ev.target;
    if (t.id === "cm3open") { V3.onlyOpen = t.checked; v3deskSync(); return; }
    if (t.hasAttribute("data-mark")) {
      var p = t.getAttribute("data-mark").split("|"), cur = V3.store.isaret[p[0]] || {};
      var v = t.value === "" ? null : Math.max(0, Math.min(+t.max, Math.round(+t.value)));
      if (v != null && isNaN(v)) return;
      var body = { realX: cur.realX != null ? cur.realX : null, realY: cur.realY != null ? cur.realY : null };
      body[p[1]] = v;
      v3write("isaret", p[0], body);
    }
  });
}
function v3adminTabs(tabs) { return v3on("reviewDesk") ? tabs.concat([["dogrulama", t3("deskTab")]]) : tabs; }
function v3tabsOf(sec) { return sec === ADMIN ? v3adminTabs(sec.tabs) : sec.tabs; }

/* -------------------------------------------- Yöntem: verification status */
function panelFlips() { return wholeTotal("flips", function () { return CM3.sensitivity(D).flips.length; }); }
function v3statusTable() {
  var g = v3gates(), known = V3.storeState === "ok";
  var aud = CM3.registryAudit(D).filter(function (r) { return r.agrees === false; });
  var regDone = aud.filter(function (r) { return V3.store.registry[r.slug]; }).length;
  var flips = panelFlips();
  var row = function (chk, line, word, res) {
    return "<tr><td>" + esc(chk) + '</td><td class="xsmall">' + esc(line) + '</td><td><span class="cm3-state ' + word + '">' + esc(t3(word)) + "</span></td><td class=\"num\">" + esc(res || "") + "</td></tr>";
  };
  var rv = function (k) { return known || g[k].done ? v3stateWord(g[k]) : "stUnknown"; };
  var h = row(t3("chkIlan"), t3("lineIlan", { x: CM3.pct1(CM3.PARAMS.noticePrecisionPass) }), rv("ilan"), t3("progress", { d: g.ilan.done, n: g.ilan.total })) +
    row(t3("chkYanki"), t3("lineYanki"), rv("yanki"), t3("progress", { d: g.yanki.done, n: g.yanki.total })) +
    row(t3("chkIsaret"), t3("lineIsaret", { x: CM3.pct1(CM3.PARAMS.markRealPass) }), rv("isaret"), t3("progress", { d: g.isaret.done, n: g.isaret.total })) +
    row(t3("chkRegistry"), t3("lineRegistry"), known ? (regDone === aud.length ? "stDecided" : "stAwait") : "stUnknown", t3("resRegistry", { d: regDone, n: aud.length })) +
    CM3.ownerGroups(D).map(function (gr) { return row(t3("chkOwner", { g: gr.label }), t3("lineOwner"), gr.source ? "stPass" : known ? "stAwait" : "stUnknown", gr.source ? gr.source.title : ""); }).join("") +
    row(t3("chkPanel"), t3("linePanel"), flips ? "stFail" : "stPass", t3("resPanel", { n: flips })) +
    row(t3("chkReaders"), t3("lineReaders"), "stNotRun", "");
  return '<section class="sec" data-cm3 id="cm3status"><h2>' + esc(t3("statusHead")) + '</h2><p class="sub">' + esc(t3("statusSub")) + "</p>" +
    '<div class="scroller panel"><table><thead><tr><th>' + esc(t3("stCheck")) + "</th><th>" + esc(t3("stLine")) + "</th><th>" + esc(t3("stState")) +
    "</th><th>" + esc(t3("stResult")) + "</th></tr></thead><tbody>" + h + "</tbody></table></div></section>";
}

/* -------------------------------------------- Yöntem: register and collection */
var V3_NOTE = { noSitemap: "noteNoSitemap", host: "noteHost", extraSitemap: "noteExtraSitemap", listing: "noteListing" };
function v3coverage() {
  var rows = CM3.coverage(D); if (!rows.length) return "";
  var has = rows.filter(function (r) { return r.state === "data"; }).length, placed = rows.filter(function (r) { return r.profiled; }).length;
  var order = { data: 0, noData: 1, pending: 2 };
  rows = rows.slice().sort(function (a, b) { return order[a.state] - order[b.state] || b.headlines - a.headlines || a.name.localeCompare(b.name, "tr"); });
  return '<section class="sec" data-cm3 id="skayit"><h2>' + esc(t3("covHead")) + '</h2><p class="sub">' + esc(t3("covSub", { n: rows.length, range: WIN.range })) + "</p>" +
    '<p class="cm3-gate-n num">' + esc(t3("covSummary", { a: has, p: placed, n: rows.length })) + "</p>" +
    '<div class="scroller panel"><table><thead><tr><th>' + esc(t3("covOutlet")) + "</th><th>" + esc(t3("covWindow")) + '</th><th class="r">' + esc(t3("covPlace")) +
    '</th><th class="r">' + esc(t3("covFeeds")) + "</th><th>" + esc(t3("covNote")) + "</th></tr></thead><tbody>" + rows.map(function (r) {
      var w = r.state === "data" ? t3("covHas", { n: r.headlines.toLocaleString("tr") }) : r.state === "noData" ? t3("noData") : t3("covPending");
      return '<tr><td><a class="lnk" href="' + esc(r.website) + '" target="_blank" rel="noopener">' + esc(r.name) + "</a></td>" +
        '<td><span class="cm3-state ' + (r.state === "data" ? "stPass" : r.state === "noData" ? "stAwait" : "stNotRun") + '">' + esc(w) + "</span></td>" +
        '<td class="r num">' + (r.placement == null ? "—" : r.placement) + '</td><td class="r num">' + r.feeds + "</td>" +
        '<td class="xsmall">' + r.notes.map(function (n) { return esc(t3(V3_NOTE[n.k], n.h ? { h: n.h } : null)); }).join(" ") + "</td></tr>";
    }).join("") + "</tbody></table></div></section>";
}

/* ------------------------------------------- attention: iridescent foil sticker
   Port of the IridescentFoil component (React + CSS module) to this page: the same layers
   (foil, film, pearl, content, shine, glare) and the same custom properties, updated from
   scroll and pointer in one requestAnimationFrame. Yellow is left out of the foil, because
   on this site yellow only ever marks a differing word. */

/* ------------------------------------------- attention: home hero */

/* ------------------------------------------- attention: differing words on event cards */
/* The share of all headlines that hold a word (by its root). Needs the whole archive, so only the build asks: rows carry the answer (e.x.df). */
var WORDN;
function wordShare(stem) {
  if (!WORDN) {
    var known = new Map(), n = WORDN = new Map(); /* each spelling is read once */
    D.A.forEach(function (a) {
      var seen = new Set();
      a.t.split(/\s+/).forEach(function (raw) {
        if (!known.has(raw)) { var t = htoks(raw)[0]; known.set(raw, t && t.content ? t.stem : ""); }
        if (known.get(raw)) seen.add(known.get(raw));
      });
      seen.forEach(function (s) { n.set(s, (n.get(s) || 0) + 1); });
    });
  }
  return (WORDN.get(stem) || 0) / D.A.length;
}
/* The telling words that differ between an event's default pair: [outlet, words, outlet, words], or 0. */
function diffOf(e) {
  var pair = defaultPair(e); if (!pair) return 0;
  var a = artOf(e, pair[0]), b = artOf(e, pair[1]), A = htoks(a.t), B = htoks(b.t), common = {};
  olayCommon(e).forEach(function (w) { common[htoks(w)[0].stem] = 1; });
  var pick = function (x, mine, other) { return tellingWords(mine, other, { common: common, share: wordShare, loaded: loadedIn(x) }); };
  var ma = pick(a, A, B), mb = pick(b, B, A);
  return ma.length || mb.length ? [pair[0], ma, pair[1], mb] : 0;
}
function v3diffLine(e) {
  if (!v3on("attention")) return "";
  var d = e.x ? e.x.df : diffOf(e); if (!d) return "";
  var side = function (s, marks) {
    return marks.length ? '<span class="cm3-diff-s"><b>' + srcA(s) + "</b> " + marks.map(function (w) { return '<mark class="mw">' + esc(w) + "</mark>"; }).join(" ") + "</span>" : "";
  };
  return '<p class="cm3-diff" aria-label="' + esc(t3("diffLabel")) + '">' + side(d[0], d[1]) + side(d[2], d[3]) + "</p>";
}

/* ------------------------------------------------- after each render */
// Re-decorate the split view after 2.0's own onchange handler on a pair selector has run.
function v3redecorateOnChange(sel, view) {
  var s = $(sel); if (!s) return;
  var old = s.onchange;
  s.onchange = function () { if (old) old(); v3decorateSplits(view); };
}
/* ---------- Extended data (ADR-002). Present only when the page carries pipeline/extend.py's
   output (D.meta.v3); with 2.0's data nothing below draws. */
var V3MONTH = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
function v3day(d, add) {
  var t = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10) + (add || 0)));
  return t.getUTCDate() + " " + V3MONTH[t.getUTCMonth()];
}
function v3ext() { return D.meta && D.meta.v3 && D.meta.v3.storedEnd ? D.meta.v3 : null; }
function v3extFeedNote() {
  var x = v3ext(); if (!x) return "";
  var auto = D.E.filter(function (e) { return e.auto; }).length;
  return '<div class="note" data-cm3 style="margin-top:14px">' + v3day(D.meta.v2.target.start) + " – " + v3day(x.storedEnd) +
    " arası olaylar 2.0'da kaydedildiği gibi duruyor; " + v3day(x.storedEnd, 1) + " – " + v3day(D.meta.v2.target.end) + " arası <b>" +
    auto.toLocaleString("tr") + " olay otomatik</b> kümelendi. " + v3day(x.storedEnd) + " sonrasında kurum başına günde en çok " +
    x.perDayCap + " haber toplandı ve spor, magazin, yaşam bölümleri alınmadı: günlük olay sayıları önceki günlerle bire bir karşılaştırılamaz.</div>";
}
function v3extMethod() {
  var x = v3ext(); if (!x) return "";
  var v = x.validation || {}, pct = function (r) { return r ? r[0].toLocaleString("tr") + " / " + r[1].toLocaleString("tr") : "—"; };
  var c = v.clustering || {}, un = x.unplaced || [];
  var got = {}; D.meta.sources.forEach(function (s) { got[s] = 1; });
  var zero = (D.R || []).filter(function (r) { return !got[r[0]]; }).map(function (r) { return r[1]; });
  var dec = function (n, k) { return n.toLocaleString("tr", { minimumFractionDigits: k, maximumFractionDigits: k }); };
  var rows = [["Başlık puanı ve kural eşleşmeleri (2.0'ın kendi kodu)", pct(v.headlineScore)],
    ["Olay başlığı: en az yüklü başlık, eşitlikte kısa olan", pct(v.eventTitle)],
    ["Olay anahtar kelimeleri", pct(v.eventWords)], ["Olay yük ortalaması", pct(v.eventLoad)],
    ["Neredeyse aynı başlık eşleşmeleri", pct(v.repeats)], ["Sol/sağ payları", pct(v.sideShares)], ["Kör nokta işareti", pct(v.blindSpot)],
    ["Bölüm (çapraz doğrulama)", v.sectionCV ? "%" + dec(100 * v.sectionCV, 1) : "—"],
    ["Siyasi haber işareti (çapraz doğrulama)", v.politicalCV ? "%" + dec(100 * v.politicalCV, 1) : "—"],
    ["Konu: tahmin kayıtlı konulardan biri (çapraz doğrulama)", v.topicCV ? "%" + dec(100 * v.topicCV, 1) : "—"],
    ["Kümeleme, başlık çifti F1 (eşik " + dec(x.threshold, 2) + ")", c.pair_f1 != null ? dec(c.pair_f1, 3) + " (kesinlik " + dec(c.pair_precision, 3) + ", duyarlılık " + dec(c.pair_recall, 3) + ")" : "—"]];
  return '<section class="sec" data-cm3><h3>2.4 Verinin ' + v3day(D.meta.v2.target.end) + "'e genişletilmesi</h3>" +
    "<p>2.0'ın verisi " + v3day(D.meta.v2.target.start) + " – " + v3day(x.storedEnd) + " arasını kapsıyordu. Bu sürümde toplayıcının güncel kaydındaki " +
    "kurumlar " + v3day(D.meta.v2.target.end) + "'e kadar eklendi. 2.0'ın olayları, özetleri, anlatı kodlaması ve konuları değiştirilmedi. " +
    "2.0'da verisi olmayan kurumların başlıkları ve " + v3day(x.storedEnd, 1) + "–" + v3day(x.seamEnd) + " başlıkları kayıtlı olaylara yalnızca " +
    "kümelemenin bağ kuralıyla katılabildi (" + x.joined.toLocaleString("tr") + " başlık). " + v3day(x.storedEnd, 1) + " sonrası, 2.0'ın belgelenmiş " +
    "kümeleme yönteminin yeniden kurulmuş hâliyle kümelendi (" + x.newEvents.toLocaleString("tr") + " olay). Belgelenmemiş bağ eşiği, yeniden kurulumun 2.0'ın " +
    "kayıtlı olaylarını en iyi verdiği değere ayarlandı.</p>" +
    '<div class="scroller panel"><table><thead><tr><th>Yeniden kurulan kural · 2.0\'ın kayıtlı değerleriyle uyum</th><th class="r">Uyum</th></tr></thead><tbody>' +
    rows.map(function (r) { return "<tr><td>" + esc(r[0]) + '</td><td class="r num">' + esc(r[1]) + "</td></tr>"; }).join("") +
    '</tbody></table></div><p class="xsmall" style="margin-top:8px">Tablo 2. Her kural, 2.0\'ın kayıtlı verisinde, hiçbir şey eklenmeden önce sınandı.</p>' +
    "<p>Kayıt defterinin yerleştirmediği " + un.length + " kurum (" + un.map(srcA).join(", ") + ") olay sayılarına girer ama hiçbir bloğa " +
    "konmaz: sol/merkez/sağ sayımlarına, kör nokta testine ve blok karşılaştırmalarına alınmaz. " +
    (zero.length ? "Kayıttaki " + zero.length + " kurumdan bu dönem için hiç başlık alınamadı (" + esc(zero.join(", ")) + "): sunucu toplayıcının " +
    "isteklerini reddetti, site haritası bulunamadı ya da yalnızca dönem dışı günleri listeliyor (kurum kurum durum: <a class=\"lnk\" href=\"#/yontem?s=kayit\">kayıt tablosu</a>). " : "") +
    "Yük ve kural değerleri her başlık için 2.0'ın sayfadaki kodu çalıştırılarak hesaplandı; İleri analiz ve anlatı kodlaması " +
    v3day(D.meta.v2.target.start) + " – " + v3day(x.storedEnd) + " verisine aittir.</p></section>";
}

function v3After(path, tab, params) {
  var view = document.getElementById("view"); if (!view) return;
  if (V3.foilStop && path !== "/") V3.foilStop();
  document.body.classList.toggle("cm3-attn", v3on("attention"));
  function add(node, where, html) { if (node && html) node.insertAdjacentHTML(where, html); }

  if (v3on("panelHealth")) {
    if (path === "/olaylar" && tab === "kor") add(view.querySelector(".note"), "afterend", v3panelHealth());
    if (path === "/") add(view.querySelector(".xink .sub"), "beforeend", " " + v3panelLine());
    if (path === "/olay" && EV[params.e]) add(view.querySelector(".xpanel .xsmall"), "beforeend", " " + v3panelLine());
    if (path === "/yontem") add(document.getElementById("s5"), "afterend", "<p>" + v3panelLine() + "</p>");
  }

  if (v3on("noticeSplit") && path === "/kurum" && params.s && v3N().byOutlet[params.s]) {
    var g = view.querySelector(".grid.g3");
    if (g) { add(g, "afterend", v3outletNoticeTabs(params.s)); v3wireTabs(view.querySelector("#cm3nt")); }
  }

  if (v3ext()) {
    if (path === "/olaylar" && (!tab || tab === "liste")) add(view.querySelector(".phead"), "beforeend", v3extFeedNote());
    if (path === "/yontem") add(document.getElementById("s3"), "beforebegin", v3extMethod());
  }

  if (path === "/olay" && EV[params.e]) {
    var e = EV[params.e];
        if (v3on("echoChain")) {
      add(view.querySelector(".divg"), "afterend", '<p class="xsmall" data-cm3>' + esc(t3("countedOnce")) + "</p>");
    }
    if (v3on("appeal")) {
      var mf = document.getElementById("markflag"); if (mf) mf.hidden = true;
      v3redecorateOnChange("#spA", view); v3redecorateOnChange("#spB", view);
    }
  }
  if (v3on("evidence") && path === "/yontem") add(view.querySelector("section.xwalk"), "afterend", v3methodSection());
  if (v3on("register") && path === "/yontem") {
    add(document.getElementById("cm3status") || document.getElementById("cm3method") || view.querySelector("section.xwalk"), "afterend", v3coverage());
    if (params.s === "kayit") { var kt = document.getElementById("skayit"); if (kt) setTimeout(function () { kt.scrollIntoView({ block: "start" }); }, 40); }
  }
  if (v3on("reviewDesk")) {
    v3bindStore();
    if (path === "/yontem") add(document.getElementById("cm3method") || view.querySelector("section.xwalk"), "afterend", v3statusTable());
    if (path === "/yonetim" && params.t === "dogrulama") {
      // The 2.0 admin banner says notes stay in this browser; on the desk that is not true.
      var bar = document.querySelector(".admbar .wrap"); if (bar) bar.textContent = t3("deskBar");
      v3deskWire(); v3deskPanel();
    }
  }
  v3decorateSplits(view);

  // The artifact link cannot carry ?shadow=1, so the footer offers the preview as an in-page link.
  var fb = document.querySelector(".xfoot-b");
  if (fb && !V3.shadow && CM3.CONFIG.previewLink) fb.insertAdjacentHTML("beforeend", '<a class="footlink-adm" data-cm3 href="#/?shadow=1">' + esc(t3("previewOn")) + "</a>");
  var bar = document.getElementById("cm3pv");
  if (V3.shadow && !bar) {
    document.body.insertAdjacentHTML("beforeend", '<div id="cm3pv" class="cm3-pv" data-cm3 role="status">' + esc(t3("preview")) +
      ' <a href="#/?shadow=0">' + esc(t3("previewOff")) + "</a></div>");
  } else if (!V3.shadow && bar) bar.remove();
}

/* Back/forward return to where the reader was: the scroll position is kept on the current history entry (links open new entries
   with no state, so they still start at the top). */
var SCROLL_T = 0;
addEventListener("scroll", function () {
  clearTimeout(SCROLL_T);
  SCROLL_T = setTimeout(function () { if (document.querySelector("#view > [data-cm-wait]")) return; /* still loading: keep the place to return to */ try { history.replaceState({ y: Math.round(scrollY) }, ""); } catch (e) {} }, 150);
}, { passive: true });
/* While the phone menu or the quick search is open the page behind it must not scroll (smooth scroll paused, document locked). */
function menuLock(on) {
  document.documentElement.classList.toggle("menu-lock", !!on);
  if (MOTION.lenis) { if (on) MOTION.lenis.stop(); else MOTION.lenis.start(); }
}
/* Keyboard focus across a redraw. Drawing replaces #app, so focus falls to <body>. LAND says what to do once the real content is there:
   move: the reader opened another address; focus goes to its heading, which also announces the page. keep: the control that had focus.
   It is found again when the same address is drawn again, or when it is a tab or picker (SWITCH) that changed the view of the same page.
   setRoute() and replaceState() draw nothing and never come here. On the first load nothing had focus, so nothing moves. */
var LAND = null, SHOWN = "", REDIR = false, SWITCH = ".subtab,.xtab,.admtab,.chip";
function focusSig(el) { return [el.id, el.classList[0], el.getAttribute("href"), JSON.stringify(el.dataset)].join("|"); }
function focusLike(tag, sig) { return [].filter.call(document.querySelectorAll("#app " + tag), function (x) { return focusSig(x) === sig; }); }
function focusKeep() {
  var el = document.activeElement; if (!el || !el.closest("#app")) return null;
  var sig = focusSig(el); return { tag: el.localName, sig: sig, n: focusLike(el.localName, sig).indexOf(el) };
}
function land(path, params) {
  var L = LAND, at = document.activeElement, page = [path, params.e, params.s, params.k].join("|"), same = page === SHOWN, el = null, kept;
  LAND = null; SHOWN = page;
  if (!L || at && at !== document.body) return; /* the page itself or an open dialog took the focus */
  if (L.keep && (!L.move || same)) el = focusLike(L.keep.tag, L.keep.sig)[L.keep.n];
  kept = !!el;
  if (!el && L.move) {
    /* an address that scrolls to a chapter or finding: that place, or the next Tab would jump back to the top */
    el = path === "/yontem" ? (params.s || params.k) && $(".ym-panel:not([hidden]) h2") : params.f && document.getElementById(params.f);
    el = el && el.querySelector(".v7-claim") || el || $("#view h1") || $("#view");
    el.tabIndex = -1; el.setAttribute("data-land", "");
  }
  if (el) el.focus({ preventScroll: !kept || !!(history.state && history.state.y) }); /* a kept control may sit below the first screen */
}
function route() {
  var turn = ++STAGE.turn;
  if (!LAND) LAND = { keep: focusKeep() };
  stageDo(function () { return $("#view") || $("#app"); }, drawRoute, function () { return turn === STAGE.turn; });
}
function drawRoute() {
  menuLock(false);
  var backY = history.state && typeof history.state.y === "number" ? history.state.y : 0;
  motionUnmount();
  v3readShadow();
  v3scrub();
  var raw = location.hash.replace(/^#/, "") || "/", shared = shareRoute(raw);
  if (shared) { setRoute(shared); raw = shared; }
  var qi = raw.indexOf("?"), params = {}, path = raw;
  if (qi >= 0) {
    path = raw.slice(0, qi);
    raw.slice(qi + 1).split("&").forEach(function (pair) {
      var kv = pair.split("=");
      if (kv[0]) params[safeDecode(kv[0])] = safeDecode(kv[1] || "");
    });
  }
  /* a placeholder opened directly (middle-click, new tab, copied link): wait for the URLs, then go to the story */
  if (path === "/git" && /^[a-z][0-9a-f]+$/.test(params.a) && STAGE.lost !== params.a) {
    var gone = function () {
      document.getElementById("app").innerHTML = '<section class="wrap page" role="status" style="padding:48px 0"><h1 style="font-size:var(--fs-h2)">Haber bağlantısı açılamadı</h1>' +
        '<p class="lede">Bağlantılar şu anda yüklenemiyor. Sayfayı yenileyip yeniden deneyin ya da <a class="lnk" href="#/">ana sayfaya dönün</a>.</p></section>';
    };
    document.getElementById("app").innerHTML = '<section class="wrap page" data-cm-wait style="padding:48px 0"><p class="lede" role="status">Haber bağlantısı açılıyor…</p></section>';
    stageUrlOf(params.a, params.b).then(function (u) { if (u) location.replace(u); else { STAGE.lost = params.a; route(); } }, gone);
    return;
  }
  var rd = redirectRoute(path, params) || movedEvent(path, params);
  if (rd) { REDIR = true; location.replace("#" + rd); return; }
  var det = DETAIL[path];
  /* a name without a slash (#view, #bu-hafta) is an anchor inside a page, not an address: it keeps showing the home page */
  var sec = secFor(path) || (path === "/git" ? NO_STORY : path.charAt(0) === "/" ? NO_PAGE : SECTIONS[0]);
  var fn = det ? det.fn : sec.fn;
  var tab = det ? null : tabOf(sec, params);
  var home = false;
  var admin = path === ADMIN.p;
  document.body.classList.toggle("admin", admin);
  document.title = pageTitle(path, sec, tab, params);

  var skip = '<a class="skip visually-hidden focusable" href="#view">İçeriğe atla</a>';
  var frame = function (main) {
    document.getElementById("app").innerHTML = skip + (admin
      ? adminShell(tab) + '<main id="view" tabindex="-1">' + main + "</main>" + adminFoot()
      : navHTML(path, home, tab || (path === "/oruntu" ? params.q || "genel" : path === "/anlati" ? anPage(params) : null)) + '<main id="view" tabindex="-1">' + main + "</main>" + footer2());
    closeModal(); wireHeader();
    if (MOTION.lenis) MOTION.lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0);
    if (!admin) layoutPills();
  };
  var main;
  try {
    var need = stageLeft(stageFor(path, tab, params)); if (need.length) throw new StageMiss(need);
    main = fn(params);
  } catch (err) { if (err instanceof StageMiss) frame(""); throw err; } /* the header works while route() loads the data */
  frame(main);
  var onTab = document.querySelector(".subrow .subtab.on"); /* not scrollIntoView: in Chrome 153 the first Tab would then start from here, past the skip link */
  if (onTab) { var row = onTab.parentElement, tb = onTab.getBoundingClientRect(), rb = row.getBoundingClientRect(); row.scrollLeft += tb.left + tb.width / 2 - rb.left - rb.width / 2; }

  var put = function (id, node) { var t = document.getElementById(id); if (t && node) { t.appendChild(node); if (node.querySelector("a")) node.setAttribute("role", "group"); } };

  if (path === "/olaylar" && tab === "liste") {
    renderEvents();
    var es = $("#esort"); if (es) es.onchange = renderEvents;
    var eq = $("#esearch"); if (eq) eq.oninput = renderEvents;
    [].forEach.call(document.querySelectorAll("[data-ev]"), function (b) {
      b.onclick = function () {
        EVVIEW = b.getAttribute("data-ev");
        [].forEach.call(document.querySelectorAll("[data-ev]"), function (o) {
          o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        renderEvents();
      };
    });
  }

  if (path === "/kurumlar" && tab === "liste" && params.v !== "harita") {
    var KM = kuMean(), cmRows = KM.rows;
    vzPut("cmean", vzKey([{ c: "var(--left)", t: "sola yerleşik" }, { c: "var(--mid)", t: "merkez" }, { c: "var(--right)", t: "sağa yerleşik" }].concat(noneKey(cmRows.map(function (r) { return r.k; })), [{ kind: "ci", t: "%95 aralık" }, { kind: "al", t: "bütün siyasi haberler" }])) +
      vzRows(cmRows, { min: Math.floor(Math.min.apply(null, cmRows.map(function (r) { return r.pts[0].lo; })) * .9), max: Math.ceil(Math.max.apply(null, cmRows.map(function (r) { return r.pts[0].hi; })) * 1.1 / 5) * 5, refAll: { v: KM.all, label: "tümü " + dec(KM.all, 1) },
        lw: 140, vw: 48, fmt: orN, axis: "Aralıkları örtüşen kurumlar arasındaki fark şansla açıklanabilir; en az 20 siyasi haberi olan kurumlar." }));
    var KK = kuKeys(), kRows = KK.rows;
    vzPut("ckeys", vzKey(KK.bks.map(function (b) { return { c: "var(--" + b + ")", t: SIDE[b] + " bloğu" }; })) +
      vzRows(kRows, { log: true, min: .01, max: Math.max(1, Math.pow(10, Math.ceil(Math.log10(Math.max.apply(null, kRows.map(function (r) { return Math.max.apply(null, r.pts.map(function (p) { return p.v; })); })))))),
        ticks: null, fmt: function (v) { return v < 1 ? dec(v, 2) : orN(v); }, lw: 270, vw: 60,
        axis: "100 siyasi başlıkta görülme sayısı, bloklara göre (logaritmik ölçek: her çizgi bir öncekinin 10 katı). Sağdaki sayı bütün başlıklardaki toplam. Uzun çizgi, yapının bir blokta belirgin biçimde daha sık olduğunu gösterir." }));
    put("cheat", topicHeat());
    put("cspread", spreadChart(spreadEvents()));
  }
  /* The coverage matrix answers a collection question, not a framing one, so it
     sits with the rest of the collection evidence on the method page. */
  if (path === "/yontem") {
    put("cmat", matrixChart(LIVE.slice().sort(function (x, y) { return STAT[y].n - STAT[x].n; })));
  }
  if (path === "/kurumlar" && tab === "liste" && params.v !== "harita") {
    renderSources();
    $("#ssearch").oninput = renderSources; $("#ssort").onchange = renderSources;
  }
  if (path === "/kurumlar" && tab === "karsilastir") renderCompare();
  if (path === "/kurumlar" && tab === "kayit") {
    /* One figure, not two. The polarisation gap is a DISTANCE between two
       numbers, so it is drawn as one: the left dot is what the general public
       gives the outlet, the right dot what its own readers give it, and the
       line between them is the gap itself. Two bar charts made the reader hold
       one ranking in memory while scanning the other. */
    var wt = D.S.filter(function (x) { return x.risj && x.risj.trustUsed != null &&
      x.risj.trust != null; }).sort(function (x, y) {
        return (y.risj.trustUsed - y.risj.trust) - (x.risj.trustUsed - x.risj.trust); });
    put("ctrust", dumbbellChart(wt.map(function (x, i) {
      return { label: x.n, focal: i === 0,
        a: { v: x.risj.trust, c: "var(--muted)" },
        b: { v: x.risj.trustUsed, c: lean(x.lean) },
        gapLabel: "+" + dec(x.risj.trustUsed - x.risj.trust, 2),
        href: srcHref(x.s),
        tip: "<span class='k'>" + esc(x.n) + "</span>Herkesin verdiği güven " +
          dec(x.risj.trust, 2) + " · kendi okurunun verdiği " + dec(x.risj.trustUsed, 2) +
          "<br>Aradaki fark " + dec(x.risj.trustUsed - x.risj.trust, 2) + " puan" };
    }), { min: 4, max: 8, ticks: [4, 5, 6, 7, 8], padL: 128, padR: 88,
      axis: "eksen 4–8 arasına kırpıldı — tam ölçek 0–10" }));
  }

  if (path === "/kurum") {
    var st2 = STAT[params.s];
    if (st2) {
      var fpv = kuFp(params.s).filter(function (x) { return x.value > 0; }), k0 = params.s, lc = lean(SRC[k0] ? SRC[k0].lean : null);
      /* Ratios are multiplicative, so they sit on a log axis centred on 1×: 2× and ½× are the same distance from average. */
      if (fpv.length) {
        var flo = Math.min(.5, Math.min.apply(null, fpv.map(function (x) { return x.value; })) * .8), fhi = Math.max(2, Math.max.apply(null, fpv.map(function (x) { return x.value; })) * 1.2);
        vzPut("cfp", vzKey([{ c: "var(--seq4)", t: "ortalamadan sık" }, { c: "var(--muted)", t: "ortalamadan seyrek" }]) +
          vzRows(fpv.map(function (x) { return { k: x.label, label: x.label, ref: 1, span: "ref", val: x.display, tip: x.tip,
            pts: [{ v: x.value, c: x.value >= 1 ? "var(--seq4)" : "var(--muted)" }] }; }),
          { log: true, min: flo, max: fhi, from: 1, ticks: [.125, .25, .5, 1, 2, 4, 8, 16].filter(function (t) { return t >= flo && t <= fhi; }),
            fmt: function (v) { return (v < 1 ? "1/" + Math.round(1 / v) : orN(v)) + "×"; }, refAll: { v: 1, label: "ortalama" }, lw: 200, vw: 50,
            axis: "Logaritmik ölçek: 2× ve ½× ortalamaya eşit uzaklıkta. Çizgi ortalamadan sapmayı gösterir." }));
      }
      var dd = kuDil(k0);
      if (dd) vzPut("cdil", vzKey([{ c: lc, t: "bu kurum" }].concat(dd.bl != null ? [{ kind: "t", t: "kendi bloğunun ortalaması" }] : [])) +
        vzRows([{ k: k0, label: srcName(k0), sw: lc, ref: dd.bl, span: dd.bl != null ? "ref" : false, val: dec(dd.row.mean, 1), pts: [{ v: dd.row.mean, c: lc, big: true }],
          tip: "<span class='k'>" + esc(srcName(k0)) + "</span>Ortalama " + dec(dd.row.mean, 1) + (dd.bl != null ? "<br>Kendi bloğu " + dec(dd.bl, 1) : "") }],
        { min: 0, max: Math.max(20, Math.ceil(Math.max(dd.row.mean, dd.bl || 0) * 1.4 / 5) * 5), lw: 120, vw: 40, fmt: orN,
          axis: "Siyasi başlıklarda ortalama yüklü dil puanı (0–100)." }));
      var rr = kuRespect(k0);
      if (rr.length) vzPut("cunvan", vzKey([{ c: lc, t: "bu kurum" }, { kind: "t", t: "kurumların ortancası" }]) +
        vzRows(rr.map(function (r) { return { k: r.name, label: r.name, sw: lc, ref: 100 * r.med, span: "ref", val: orPc(r.v), pts: [{ v: 100 * r.v, c: lc, big: true }],
          tip: "<span class='k'>" + esc(r.name) + "</span>Unvanla " + orPc(r.v) + " (" + orN(r.n) + " başlık)<br>Kurumların ortancası " + orPc(r.med) }; }),
        { min: 0, max: 100, lw: 120, vw: 40, fmt: function (v) { return "%" + orN(v); }, axis: "Kişiyi anan başlıklarda adın önünde unvan olma payı." }));
      var gg = kuGrammar(k0);
      if (gg.length) vzPut("cgram", vzKey([{ c: lc, t: "bu kurum" }, { kind: "t", t: "kurumların ortancası" }]) +
        vzRows(gg.map(function (r) { return { k: r.f, label: r.name, sw: lc, ref: 100 * r.med, span: "ref", val: orPc(r.v), pts: [{ v: 100 * r.v, c: lc, big: true }],
          tip: "<span class='k'>" + esc(r.name) + "</span>" + orPc(r.v) + " (" + orN(r.hit) + " / " + orN(r.n) + " başlık)<br>Kurumların ortancası " + orPc(r.med) }; }),
        { min: 0, max: Math.max(10, Math.ceil(100 * Math.max.apply(null, gg.map(function (r) { return Math.max(r.v, r.med || 0); })) * 1.4 / 5) * 5), lw: 140, vw: 40,
          fmt: function (v) { return "%" + orN(v); }, axis: "Başlıkların bu kalıbı taşıma payı." }));
      var ff = kuFirst(k0);
      if (ff) vzPut("cfirst", vzKey([{ c: lc, t: "bu kurum" }, { kind: "t", t: "kurumların ortancası" }]) +
        vzRows([{ k: k0, label: srcName(k0), sw: lc, ref: 100 * ff.med, span: "ref", val: orPc(ff.v), pts: [{ v: 100 * ff.v, c: lc, big: true }],
          tip: "<span class='k'>" + esc(srcName(k0)) + "</span>İlk veren payı " + orPc(ff.v) + "<br>Kurumların ortancası " + orPc(ff.med) }],
        { min: 0, max: Math.max(10, Math.ceil(100 * Math.max(ff.v, ff.med) * 1.4 / 5) * 5), lw: 120, vw: 40, fmt: function (v) { return "%" + orN(v); },
          axis: "Verdiği olaylarda ilk veren olma payı." }));
      var dv = DAYS.map(function (d) { return st2.days[d] || 0; });
      vzPut("sdays", vzLine("sdays-" + params.s, DAYS.map(function (d) { return fmtD(d + "T00:00"); }), [
        { k: "d", label: "Günlük haber", vals: dv, c: "var(--ink2)", thin: true },
        { k: "m", label: "7 günlük ortalama", vals: vzRoll(dv, 7), c: "var(--ink)", area: true }],
        { label: "Günlük toplanan haber, 7 günlük ortalamayla", legend: "Çizgi" }));
    }
  }

  if (path === "/olay") { var vw = $("#view"); if (vw) wireDevices(vw); }

  if (path === "/kurumlar" && tab === "liste" && params.v === "harita") renderAtlas();
  if (path === "/kurumlar" && tab === "siyaset") { if (siMuni(params)) wireOruntu("belediye", params.f); else wireParti(); }
  if (path === "/anlati") {
    var keysN = narrWeekKeys(params);
    var cur = params.n && D.N[params.n] ? params.n : keysN[0];
    NARRVIEW = "flow";
    narrBox(cur);
    [].forEach.call(document.querySelectorAll("[data-narr]"), function (bt) {
      bt.setAttribute("aria-pressed", bt.getAttribute("data-narr") === cur ? "true" : "false");
      bt.onclick = function () {
        cur = bt.getAttribute("data-narr");
        [].forEach.call(document.querySelectorAll("[data-narr]"), function (o) {
          o.setAttribute("aria-pressed", o === bt ? "true" : "false"); });
        narrBox(cur);
      };
    });
    [["#vflow", "flow"], ["#vcard", "cards"], ["#vtable", "table"]].forEach(function (pair) {
      var bt = $(pair[0]); if (!bt) return;
      bt.onclick = function () {
        NARRVIEW = pair[1];
        ["#vflow", "#vcard", "#vtable"].forEach(function (sel) {
          var o = $(sel); if (o) o.setAttribute("aria-pressed", sel === pair[0] ? "true" : "false");
        });
        narrBox(cur);
      };
    });
    var bch = blameChart(); if (bch) put("cblame", bch);
    else { var cb = $("#cblame");
      if (cb) cb.innerHTML = '<p style="color:var(--muted);font-size:var(--fs-m)">' +
        "Kodlanmış olaylarda sorumluluk atfı yeterince az; grafik çizilmedi.</p>"; }
  }

  if (path === "/yonetim" && tab === "inceleme") {
    renderQueue();
    ["#qsearch", "#qstat", "#qpri"].forEach(function (sel) {
      var e2 = $(sel); if (!e2) return;
      e2[sel === "#qsearch" ? "oninput" : "onchange"] = renderQueue;
    });
  }

  v2After(path, tab, params); v2bAfter(path, tab, params); v2cAfter(path, tab, params); v3After(path, tab, params);
  /* must run before motionMount, which reads [data-m] */
  if (path === "/yontem") { ymPlain(document.getElementById("view")); wireYontem(params); }
  motionMount(document.getElementById("view"));
  if (backY > 0) { var goBack = function () { if (MOTION.lenis) MOTION.lenis.scrollTo(backY, { immediate: true, force: true }); else scrollTo(0, backY); };
    goBack(); setTimeout(goBack, 400); }
  land(path, params);
  stagePrefetch();
}
function wireHeader() {
  var b3 = document.getElementById("burger"), mm = document.getElementById("mobmenu");
  if (b3) b3.onclick = function () {
    var open = mm.classList.toggle("open");
    b3.setAttribute("aria-expanded", open ? "true" : "false");
    menuLock(open);
  };
  [].slice.call(document.querySelectorAll("#theme, .theme-t")).forEach(function (th) { th.onclick = function () {
    var cur2 = document.documentElement.getAttribute("data-theme");
    var next = cur2 === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("yh-theme", next); } catch (e) {}
  }; });
}

/* ============================================================ 7.0 views
   BiasGuard event reviews (D.BG, biasguard/news.py) and the tool's own 2026-10-28 simulation
   (D.BGS). Experimental: verdicts come from two reviewer agents and pass the engine's quote,
   condition and evidence-type gates; nothing here is a human-checked label. An event that was not
   reviewed, or whose review did not finish, is never shown as "no bias". */
var BG7ST = { pattern_supported: "desteklendi", needs_context: "bağlam gerekli", reviewer_disagreement: "inceleyiciler ayrıştı",
  contextual_effect_consensus: "bağlamsal etki", review_complete: "tamamlandı", analysis_incomplete: "tamamlanmadı",
  not_attempted: "çalıştırılmadı" };
function bg7() { return D.BG && D.BG.summary ? D.BG : null; }
function bg7ev(id) { var B = bg7(); if (!B) return null; for (var i = 0; i < B.events.length; i++) if (B.events[i].event === id) return B.events[i]; return null; }
/* Medyanın oyunları: the media-technique pass (key BGM), same shape as BG; absent until cards pass the lab. */
function bgm7() { return D.BGM && D.BGM.summary ? D.BGM : null; }
function bgm7ev(id) { var B = bgm7(); if (!B) return null; for (var i = 0; i < B.events.length; i++) if (B.events[i].event === id) return B.events[i]; return null; }
function bgm7Cards() { var B = bgm7(); return B && B.summary.cardIds || []; }
function bg7tag(st) {
  return '<span class="cm3-state ' + (st === "review_complete" || st === "pattern_supported" ? "stPass" : st === "analysis_incomplete" ? "stFail" :
    st === "not_attempted" ? "stNotRun" : "stUnknown") + '">' + esc(BG7ST[st] || st) + "</span>";
}
function bg7finding(f, ev0) {
  var ev = (f.evidence || []).filter(aiQuote).map(function (x) {
    return "<li>“" + esc(aiQuote(x)) + "”" + ((x.o || []).length ? " — " + x.o.map(function (o) { return esc(srcName(o)); }).join(", ") : "") +
      (x.kind === "behavioral" ? ' <span class="yz-badge">karşılaştırmalı</span>' : "") + "</li>";
  }).join("");
  var mech = (f.mechanisms || []).map(function (m) {
    return "<li><b>" + (m.role === "advocate" ? "Savunan" : "Sorgulayan") + ":</b> " + esc(m.text) + "</li>"; }).join("");
  var alt = (f.alternatives || []).map(function (m) {
    return "<li><b>" + (m.role === "advocate" ? "Savunan" : "Sorgulayan") + ":</b> " + esc(m.text) + "</li>"; }).join("");
  return '<details class="cm3-voices"><summary>' + esc(f.name) + " · " + esc(BG7ST[f.status] || f.status) + "</summary><div>" +
    (ev0 ? rev7Note(ev0 + "__" + f.id) : "") +
    '<p class="xsmall">' + esc(f.definition) + ' <a class="lnk" href="#/yontem?s=kavramlar&k=' + encodeURIComponent(bg7k(f.id)) + '">Yöntem →</a></p>' +
    (ev ? "<p><b>Doğrulanmış alıntılar</b></p><ul>" + ev + "</ul>" : "") + (mech ? "<p><b>Gerekçe</b></p><ul>" + mech + "</ul>" : "") +
    (alt ? "<p><b>Yanlılık dışı açıklama</b></p><ul>" + alt + "</ul>" : "") +
    ((f.missing || []).length ? "<p><b>Eksik bağlam</b></p><ul>" + f.missing.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul>" : "") +
    "</div></details>";
}
function bg7caveat() {
  return '<div class="note warn"><b>Deneysel, otomatik.</b> Bilişsel inceleme, BiasGuard’ın 116 kavramlık kataloğunu olayın bütün başlık ve spotlarına uygular: ' +
    "bir seçici olası kavramları seçer, birbirini görmeyen iki inceleyici (savunan ve sorgulayan) her kavramın zorunlu koşullarını tek tek değerlendirir, " +
    "ardından motor her alıntının metinde birebir geçtiğini ve her koşulun kanıtlandığını denetler. Yalnızca iki inceleyicinin de desteklediği ve " +
    "denetimden geçen kavram “desteklendi” sayılır. Bu bir teşhis, niyet iddiası ya da insan tarafından doğrulanmış etiket değildir; " +
    "incelenmemiş ya da incelemesi tamamlanmamış bir olay “yanlılık yok” anlamına gelmez.</div>";
}
function pgBG7() {
  var B = bg7(), S = B && B.summary;
  var h = '<div class="wrap page"><p style="margin-bottom:12px"><a class="lnk" href="#/yonetim?t=bilissel">← AI denetim masası</a></p><div class="phead"><div class="eyebrow">Yönetim · bilişsel inceleme ' + bg7AiTag() + '</div>' +
    "<h1>" + (S ? "En çok kurumun verdiği " + S.planned + " olayda bilişsel yanlılık incelemesi" : "Bilişsel yanlılık incelemesi") + "</h1>" +
    '<p class="lede">Yüklü dil puanı kelimeye bakar; bu inceleme başlıkların <b>akıl yürütmesine</b> bakar: bir olayı veren kurumların başlık ve ' +
    "spotları yan yana konduğunda, çerçeveleme, kaynak seçimi ya da genelleme gibi bilişsel örüntülerin kanıtı metinde var mı?</p></div>" + bg7caveat();
  h += '<div class="note ' + (REV7OWNER ? "" : "warn") + '" style="margin-top:12px">' + (REV7OWNER ?
      "<b>Editör görünümü.</b> Bir YZ sonucunu reddettiğinizde kamu sayfalarından kalkar; düzelttiğinizde notunuz sonucun yanında “Editör düzeltmesi” olarak görünür. Kararlar paylaşılan kayda yazılır." :
      "<b>Salt okunur.</b> Sonuçları yalnızca site sahibi reddedebilir ya da düzeltebilir.") + (REV7MSG ? " " + esc(REV7MSG) : "") + "</div>";
  if (!S) return h + '<p class="lede" style="margin-top:18px">Bu yapıda inceleme henüz çalıştırılmadı.</p>' + bg7sim() + "</div>";
  var pct = function (a, b) { return b ? "%" + Math.round(100 * a / b) : "—"; };
  h += '<div class="mh-stats" style="background:var(--line);border-color:var(--line);margin-top:22px">' + [
    [S.completed + " / " + S.planned, "tamamlanan inceleme (" + pct(S.completed, S.planned) + ")"],
    [S.incomplete + S.notAttempted, "tamamlanmayan ya da çalıştırılmayan"],
    [S.supported, "desteklenen bulgu"], [S.eventsWithSupported, "desteklenen bulgulu olay"],
    [S.uncertain, "bağlam gerekli / ayrışma"], [S.quotesVerified, "doğrulanmış alıntı"]
  ].map(function (x) { return '<div class="mh-stat" style="background:var(--surface)"><div class="v" style="color:var(--ink)">' + x[0] +
    '</div><div class="l" style="color:var(--muted)">' + esc(x[1]) + "</div></div>"; }).join("") + "</div>";
  // Every AI finding is a hypothesis: "Hipotez" = no reviewer rejected it; none has been confirmed by a person.
  if (S.aiConfident != null) h += '<p class="xsmall" style="margin-top:10px">İnceleme durumu: ' + S.aiConfident + " hipotezi iki inceleme de reddetmedi, " + S.needsHuman +
    " hipotez insan kontrolü bekliyor" + (S.hiddenRejected ? "; bir incelemenin reddettiği " + S.hiddenRejected + " hipotez yayımlanmadı" : "") +
    (S.auditSample ? "; " + S.auditSample + " hipotez rastgele denetim örneğinde" : "") + ". Hiçbiri insan tarafından doğrulanmadı.</p>";
  if (REV7OWNER) h += '<p style="margin-top:10px"><button class="chip" data-revexport="1">İncelemeleri indir</button> ' +
    '<span class="xsmall">Onay, düzeltme ve retleri bir dosya olarak indirir; bu dosya öğrenme döngüsünün verisidir.</span></p>';
  if (S.breakerTripped) h += '<div class="note warn" style="margin-top:12px">Art arda 5 inceleme grubu başarısız olduğu için çalışma durduruldu; kalan olaylar “çalıştırılmadı” olarak işaretlendi.</div>';
  h += '<section class="sec"><h2>Kavramlar</h2><p class="sub">Tamamlanan incelemelerde bir kavramın kaç olayda desteklendiği ya da bağlam istediği. ' +
    "Kavram adları ve tanımları kaynak katalogdaki gibidir (The Decision Lab’den uyarlama).</p>";
  h += S.cards.length ? '<div class="scroller panel"><table><thead><tr><th>Kavram</th><th class="r">Desteklendi</th><th class="r">Bağlam gerekli / ayrışma</th></tr></thead><tbody>' +
    S.cards.map(function (c) { return "<tr><td>" + esc(c.name) + '</td><td class="r num">' + c.supported + '</td><td class="r num">' + c.uncertain + "</td></tr>"; }).join("") +
    "</tbody></table></div>" : '<p class="xsmall">Tamamlanan incelemelerde hiçbir kavram desteklenmedi ya da bağlam istemedi.</p>';
  h += "</section>";
  var rows = B.events.slice().sort(function (a, b) {
    var w = function (x) { return (x.supported || []).length * 10 + (x.uncertain || []).length; };
    return w(b) - w(a) || b.outlets - a.outlets; });
  h += '<section class="sec"><h2>Olaylar</h2><p class="sub">İncelenen her olay; tamamlanmayanlar ve çalıştırılmayanlar da listede. ' +
    "Bir kavramı açınca doğrulanmış alıntılar, iki inceleyicinin gerekçesi ve yanlılık dışı açıklamalar görünür.</p><div class=\"cm3-qs\">" +
    rows.map(function (x) {
      var e = EV[x.event];
      return '<div class="cm3-q' + (x.status === "review_complete" ? "" : " done") + '"><div class="cm3-q-h">' +
        (e ? '<a href="#/olay?e=' + x.event + '"><b>' + esc(storyLabel(e)) + "</b></a>" : "<b>" + esc(x.title) + "</b>") + "</div>" +
        '<div class="cm3-set">' + bg7tag(x.status) + '<span class="cm3-sub">' + x.outlets + " kurum</span>" +
        (x.status === "review_complete" ? '<span class="cm3-sub">' + (x.supported || []).length + " desteklendi · " + (x.uncertain || []).length + " bağlam gerekli</span>" : "") +
        (x.error ? '<span class="cm3-sub">' + esc(x.error.message || "") + "</span>" : "") + "</div>" +
        bg7AdminFindings(x) + "</div>";
    }).join("") + "</div></section>";
  return h + bg7NarrAdmin() + bgm7Pending() + bg7sim() + "</div>";
}
/* Media cards the lab has not passed yet (D.BGM.pending, biasguard/news.py apply): their findings wait here, off the public pages. */
function bgm7Pending() {
  var P = D.BGM && D.BGM.pending; if (!P || !P.cards.length) return "";
  var by = {};
  P.events.forEach(function (x) { (x.supported || []).concat(x.uncertain || []).forEach(function (f) {
    var c = by[f.id] = by[f.id] || { ev: [] }; if (c.ev[c.ev.length - 1] !== x) c.ev.push(x); }); });
  return '<section class="sec"><h2>Karar bekleyen medya teknikleri</h2><p class="sub">' + P.cards.length + " medya tekniği kartı laboratuvar sınamasını geçemedi; " +
    "bulguları kamu sayfalarında görünmüyor. Hiçbir kart kontrol vakasında yanlış cevap vermedi: kontrol vakalarının bir kısmında kart hiç incelenmediği için sınama " +
    "“tamamlanmadı” sayıldı. Kart yeniden sınanıp geçerse ya da kapı değişirse bulgular canlıya çıkar.</p>" +
    P.cards.map(function (card) {
      var id = card.id, evs = by[id] ? by[id].ev : [];
      return '<details class="cm3-voices"><summary>' + esc(card.name) + " · " + evs.length + " olayda bulgu</summary><div>" +
        evs.map(function (x) {
          var e = EV[x.event];
          return '<div class="yz" style="margin-top:6px"><b>' + esc(e ? storyLabel(e) : x.title) + "</b>" +
            (x.supported || []).concat(x.uncertain || []).filter(function (f) { return f.id === id; }).map(function (f) { return bg7finding(f); }).join("") + "</div>";
        }).join("") + "</div></details>";
    }).join("") + "</section>";
}
function bg7Ctl(key) {
  var r = rev7(key);
  var st = r ? (r.status === "rejected" ? "Reddedildi — kamu sayfalarında görünmüyor" : r.status === "verified" ? "İnsan doğruladı" : "Düzeltildi: " + esc(r.note)) : "Yayında (insan kontrolünden geçmedi)";
  return '<div class="rev-ctl"><span class="cm3-sub">' + st + "</span>" + (REV7OWNER ?
    '<input id="rn-' + esc(key) + '" placeholder="Düzeltme notu" aria-label="Düzeltme notu" value="' + esc(r && r.note || "") + '">' +
    (key.indexOf("narr__") === 0 ? "" : '<label class="rev-np"><input type="checkbox" id="rp-' + esc(key) + '"' + (r && r.new_pattern ? " checked" : "") +
      "> Kartlarda olmayan bir örüntü</label>" + '<button class="chip" data-rev="' + esc(key) + '" data-act="approve">Onayla</button>') +
    '<button class="chip" data-rev="' + esc(key) + '" data-act="correct">Düzelt</button>' +
    '<button class="chip" data-rev="' + esc(key) + '" data-act="reject">Reddet</button>' +
    (r ? '<button class="chip" data-rev="' + esc(key) + '" data-act="undo">Geri al</button>' : "") : "") + "</div>";
}
function bg7AdminFindings(x) {
  return (x.supported || []).concat(x.uncertain || []).map(function (f) {
    return '<div class="yz" style="margin-top:6px">' + rev7Badge(x, f) + bg7finding(f, x.event) + bg7Ctl(x.event + "__" + f.id) + "</div>"; }).join("");
}
function bg7NarrAdmin() {
  var ks = Object.keys(D.N).filter(function (k) { return D.N[k].status === "agent_coded"; });
  if (!ks.length) return "";
  return '<section class="sec"><h2>YZ ile kodlanan anlatılar</h2><p class="sub">Anlatı haritasında YZ ile kodlanan ' + ks.length +
    " olay. Reddedilen olay haritadan ve anasayfadan kalkar.</p><div class=\"cm3-qs\">" + ks.map(function (k) {
      var n = D.N[k], e = EV[n.ev];
      return '<div class="cm3-q"><div class="cm3-q-h"><a href="#/anlati?n=' + k + '"><b>' + esc(e ? storyLabel(e) : k) + "</b></a></div>" +
        '<p class="yz-line">' + esc(n.q.differ || "") + "</p>" + bg7Ctl("narr__" + k) + "</div>"; }).join("") + "</div></section>";
}
function bg7sim() {
  var M = D.BGS; if (!M) return "";
  var row = function (a, b) { return "<tr><td>" + a + '</td><td class="r num">' + b + "</td></tr>"; };
  var KIND = { adversarial_positive: "Yanıltıcı ifadeli pozitif", missing_evidence: "Belirleyici kanıtı eksik", benign_effect: "Yararlı öğrenme etkisi",
    mixed_positive: "Çok yanlılıklı karmaşık", rational_control: "Gerekçeli (kontrol)" };
  return '<section class="sec"><h2>Aracın kendi sınaması</h2><p class="sub">BiasGuard 28 Ekim 2026’da, bu siteden bağımsız ' + M.cases +
    " kurgusal karar senaryosu üzerinde sınandı. Sonuç bir üretim onayı değil: incelemelerin yarısından azı tamamlandı.</p>" +
    '<div class="grid g2"><div class="scroller panel"><table><thead><tr><th>Senaryo türü</th><th class="r">Tamamlanan / planlanan</th></tr></thead><tbody>' +
    M.byKind.map(function (k) { return row(esc(KIND[k.k] || k.k), k.completed + " / " + k.planned); }).join("") +
    row("<b>Toplam</b>", "<b>" + M.primaryCompleted + " / " + M.cases + "</b>") + "</tbody></table></div>" +
    '<div class="scroller panel"><table><thead><tr><th>Tamamlananlarda ölçü</th><th class="r">Sonuç</th></tr></thead><tbody>' +
    row("Beklenen etiketlerden yakalanan", M.recall.captured + " / " + M.recall.of) +
    row("Bütün etiketleri yakalanan pozitif senaryo", M.fullCapture.cases + " / " + M.fullCapture.of) +
    row("Bütün planlı hedeflerden teslim edilen", M.yield.delivered + " / " + M.yield.of) +
    row("İşaretlenen gerekçeli kontrol", M.rationalFlagged.n + " / " + M.rationalFlagged.of) +
    row("Belirsiz senaryoda yasak etiket", M.ambiguousForbidden.n + " / " + M.ambiguousForbidden.of) +
    row("Kapsanan kavram", M.conceptsCovered.n + " / " + M.conceptsCovered.of) + "</tbody></table></div></div>" +
    '<div class="note" style="margin-top:14px"><b>Neden tamamlanmadı:</b> ' + (M.failures.noChoice + M.failures.schema + M.failures.length) +
    " başarısız görevin " + M.failures.noChoice + "’ü sağlayıcıdan yanıt gelmemesi (nedeni kaydedilmemiş), 1’i şema ihlali, 1’i uzunluk sınırı. " +
    "Senaryolar ve etiketler yapay zekâ tarafından yazılıp yapay zekâ tarafından gözden geçirildi; insan doğrulaması yok. " +
    "<b>7.0’daki düzeltmeler:</b> kanıt türü (karşılaştırmalı/ifade) artık alanın adından bağımsız; sağlayıcı hataları ayrıntısıyla kaydediliyor; " +
    "art arda " + 5 + " başarısızlıkta çalışma duruyor ve kalan olaylar “çalıştırılmadı” sayılıyor; her inceleme en çok 6 kavramla sınırlı (uzunluk hatasına karşı).</div></section>";
}
/* Concept-level view of the reviews: card ids mapped onto the Çerçeveleme library keys (some cards use
   older library keys), counted over completed reviews only. */
var BG7ALIAS = D.BRA || {};  /* biasguard/data/concept_alias.json */
function bg7k(id) { return BG7ALIAS[id] || id; }
var BG7S = null;
function bg7Stats() {
  if (BG7S) return BG7S;
  BG7S = {}; var B = bg7(); if (!B) return BG7S;
  B.events.forEach(function (x) {
    if (x.status !== "review_complete") return;
    (x.selected || []).forEach(function (id) { var k = bg7k(id), r = BG7S[k] || (BG7S[k] = { sel: 0, sup: 0, unc: 0, ev: [], name: id });
      r.sel++; });
    bg7Live(x).forEach(function (f) { var r = BG7S[bg7k(f.id)]; if (f.status === "pattern_supported") r.sup++; else r.unc++; r.name = f.name; r.ev.push(x.event); });
  });
  return BG7S;
}
/* "150’sinde": possessive suffix from the shared Turkish layer, then the locative by vowel harmony. */
function bg7loc(n) { var x = CM3.trSuffix(n); return "’" + x + (/[ıu]$/.test(x) ? "nda" : "nde"); }
function bg7AiTag() { return yzBadge(); }
/* Editor review (Yönetim › Bilişsel inceleme). AI results stay public until the owner rejects or corrects
   them; decisions live in the artifact's shared store ("reviews"), readable by all, writable by the owner. */
var REV7 = {}, REV7OWNER = false, REV7DB = null, REV7MSG = "";
function rev7(key) { return REV7[key] || null; }
/* A finding's human review, only if it was made on this data pack and this event text. */
function rev7For(x, f) { var r = rev7(x.event + "__" + f.id); return reviewValid(r, D.meta.built, x.text) ? r : null; }
function rev7State(x, f) { return reviewState(f, rev7(x.event + "__" + f.id), D.meta.built, x.text); }
function rev7Badge(x, f) {
  var s = rev7State(x, f);
  return '<span class="rv-badge rv-' + s.state + '" title="' + esc(s.tip) + '">' + esc(s.label) + "</span>";
}
function rev7Sorted(x) {
  return bg7Live(x).slice().sort(function (a, b) { return reviewOrder(rev7State(x, a).state) - reviewOrder(rev7State(x, b).state); });
}
function bg7Live(x) {
  return (x.supported || []).concat(x.uncertain || []).filter(function (f) { var r = rev7For(x, f); return !(r && r.status === "rejected"); });
}
function narrOk(k) { var r = rev7("narr__" + k); return !(r && r.status === "rejected"); }
function rev7Note(key) {
  var r = rev7(key); return r && r.status === "corrected" && r.note ? '<span class="yz-ed"><b>Editör düzeltmesi:</b> ' + esc(r.note) + "</span>" : "";
}
async function rev7Init() {
  if (!window.claude || !window.claude.use) return;
  try {
    var u = await window.claude.use("user"); REV7OWNER = u ? await u.isOwner() : false;
    var db = await window.claude.use("db"); if (!db) { if (REV7OWNER) route(); return; }
    REV7DB = db;
    db.collection("reviews").onSnapshot(function (snap) {
      REV7 = {}; snap.docs.forEach(function (d) { REV7[d.id] = d.data(); }); BG7S = null; AN_CACHE = null; route();
    }, function () { REV7MSG = "İnceleme kayıtları okunamadı; YZ sonuçları düzeltmesiz gösteriliyor."; });
  } catch (e) {}
}
function rev7Save(key, status, note, newPattern, extra) {
  if (!REV7DB || !REV7OWNER) return;
  var ref = REV7DB.collection("reviews").doc(key);
  var doc = { status: status, note: note || "", at: new Date().toISOString(), pack: D.meta.built };
  ["verdict", "conditions", "reason", "card", "ms", "answers"].forEach(function (k) { if (extra && extra[k] != null && extra[k] !== "") doc[k] = extra[k]; });   /* AI denetim masası */
  var x = key.indexOf("narr__") === 0 || key.indexOf("blind__") === 0 ? null : bg7ev(key.split("__")[0]);
  if (x && x.text) doc.text = x.text;   // the review binds to this event text
  if (newPattern) doc.new_pattern = true;   // the reviewer saw a pattern no card covers (learning loop)
  (status ? ref.set(doc) : ref.delete())
    .catch(function (e) { REV7MSG = "Kaydedilemedi: " + ((e && e.message) || "bilinmeyen hata"); route(); });
}
document.addEventListener("click", function (ev) {
  var x = ev.target.closest && ev.target.closest("[data-revexport]"); if (!x || !REV7OWNER) return;
  ev.preventDefault();
  var out = reviewsExport(REV7, D.meta.built);
  out.reviews.forEach(function (r) { if (r.text == null && r.key.indexOf("narr__") !== 0 && r.key.indexOf("blind__") !== 0) { var e = bg7ev(r.key.split("__")[0]); r.text = e && e.text || null; } });
  var blob = new Blob([JSON.stringify(out, null, 1)], { type: "application/json" });
  var name = "reviews-" + String(D.meta.built || "").slice(0, 10) + ".json";
  var plain = function () {   // a normally hosted copy of the site: an ordinary download link
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(a.href);
  };
  // Inside a claude.ai artifact a page cannot start a download itself; it asks the viewer through "downloads".
  if (!window.claude || !window.claude.use) return plain();
  window.claude.use("downloads").then(function (dl) { return dl ? dl.save({ filename: name, data: blob }) : plain(); })
    .catch(function (e) { if (e && e.code !== "declined") { REV7MSG = "İncelemeler indirilemedi: " + ((e && e.message) || "bilinmeyen hata"); route(); } });
});
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-rev]"); if (!b) return;
  ev.preventDefault();
  var key = b.getAttribute("data-rev"), act = b.getAttribute("data-act");
  var inp = document.getElementById("rn-" + key);
  if (act === "correct" && !(inp && inp.value.trim())) { if (inp) inp.focus(); return; }
  var np = document.getElementById("rp-" + key);
  rev7Save(key, act === "undo" ? null : act === "reject" ? "rejected" : act === "approve" ? "verified" : "corrected", inp ? inp.value.trim() : "", !!(np && np.checked));
});
function bg7CardLine(e) {
  var x = bg7ev(e.i); if (!x || x.status !== "review_complete") return "";
  var fs = bg7Live(x); if (!fs.length) return "";
  return '<p class="yz-line">' + bg7AiTag() + " dikkat çektiği kavramlar (kesin değil): " + fs.map(biasChip).join(", ") + "</p>";
}
function bg7Concept(key) {
  var r = bg7Stats()[key]; if (!r) return "";
  var n = yzSel(key);
  return '<div class="mdl-s yz"><h4>Bilişsel inceleme ' + bg7AiTag() + "</h4><p>BiasGuard bu kavramı incelenen " + bg7().summary.completed +
    " olayın " + n + bg7loc(n) + " seçti. Seçilmek, kavramın o olayda bulunduğu anlamına gelmez.</p>" +
    (r.ev.length ? "<ul>" + r.ev.slice(0, 6).map(function (i) { var e = EV[i];
      return e ? '<li><a class="lnk" href="#/olay?e=' + i + '">' + esc(storyLabel(e)) + "</a></li>" : ""; }).join("") + "</ul>" : "") +
    '<p class="xsmall"><a class="lnk" href="#/oruntu?q=dil">YZ eğilimleri</a> · <a class="lnk" href="#/yontem?s=yz">Yöntem › Bilişsel inceleme</a></p></div>';
}
/* ---- 7.0 public views built on the reviews ---- */
document.addEventListener("click", function (ev) {
  var r = ev.target.closest && !ev.target.closest(".gl,.gl-pop,a[href]") && ev.target.closest("[data-bias7]"); if (r) openBias(r.getAttribute("data-bias7"));
});
/* Outlet rates: events where this outlet's headline was quoted as AI evidence, over reviewed events it covered. */
function bg7Rates() {
  var B = bg7(); if (!B) return {};
  var cov = {}, hit = {}, byC = {};
  B.events.forEach(function (x) {
    if (x.status !== "review_complete" || !EV[x.event]) return;
    EV[x.event].s.forEach(function (s) { cov[s] = (cov[s] || 0) + 1; });
    var seen = {};
    bg7Live(x).forEach(function (f) { (f.evidence || []).forEach(function (q) { (q.o || []).forEach(function (o) {
      if (!seen[o]) { seen[o] = 1; hit[o] = (hit[o] || 0) + 1; }
      var c = byC[o] || (byC[o] = {}); c[f.name] = (c[f.name] || 0) + 1; }); }); });
  });
  var R = {}; Object.keys(cov).forEach(function (s) { R[s] = { cov: cov[s], hit: hit[s] || 0, rate: (hit[s] || 0) / cov[s], c: byC[s] || {} }; });
  return R;
}
function wk7(d) { var t0 = Date.parse(DAYS[0] + "T00:00Z"); return Math.floor((Date.parse(d.slice(0, 10) + "T00:00Z") - t0) / 864e5 / 7); }
/*@@V7@@*/
if (window.CM_STAGE) { window.CM_STAGE(stageBuild()); return; }
rev7Init();
/* The measures are exposed for inspection. This is a research tool: anyone
   who wants to check a published number should be able to recompute it in the
   console against the same data the page used, rather than take it on trust. */
window.CM = { data: D, actorMatrix: actorMatrix, actorsOf: actorsOf,
  valueProfile: valueProfile, valueHits: valueHits, VALUES: VALUES,
  yanatmaTest: yanatmaTest, deviationProfile: deviationProfile,
  timingProfile: timingProfile, registerCheck: registerCheck,
  blameStats: blameStats, runRules: runRules,
  loadAll: function () { return stageLoad(["index"].concat(stageAll())); } }; /* the measures above read every headline: await CM.loadAll() first */

/* Intro zoom: once per session, pure CSS from first paint; the class sits on #app so fragment (artifact) mode needs no <body> hook. */
try {
  var introEl = document.getElementById("app");
  if (!sessionStorage.getItem("cm-intro")) {
    sessionStorage.setItem("cm-intro", "1");
    introEl.classList.add("intro");
    var introDone = function () { if (!introEl.classList.contains("intro")) return; introEl.classList.remove("intro"); window.ScrollTrigger && ScrollTrigger.refresh(); };
    setTimeout(introDone, 6000); /* unconditional backstop: the class can never stick */
    introEl.addEventListener("animationend", function (e) { if (e.target === introEl) introDone(); });
    /* fallback if animationend never fires (hidden tab / animation cancelled): armed when the animation starts, so a slow first load cannot cut the zoom short */
    introEl.addEventListener("animationstart", function (e) { if (e.target === introEl) setTimeout(introDone, 2000); });
  }
} catch (err) {}
addEventListener("hashchange", function () {
  var el = document.activeElement;
  if (REDIR) REDIR = false; /* our own redirect: still the reader's first move, or still the first load */
  else LAND = { move: true, keep: el && el.matches(SWITCH) && (!el.hash || el.hash === location.hash) ? focusKeep() : null };
  route();
});
/* "İçeriğe atla" moves focus without touching the address, which would draw the home page over the current one */
document.addEventListener("click", function (ev) {
  if (ev.target.closest && ev.target.closest("a.skip")) { ev.preventDefault(); $("#view").focus(); }
});
addEventListener("resize", function () { clearTimeout(window._lt); window._lt = setTimeout(layoutPills, 120); });
route();
})();
