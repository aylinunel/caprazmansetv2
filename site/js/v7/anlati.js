/* v7 Anlatı: the homepage. A map of how outlets told one event: rows = outlets, columns = narrative dimensions. */
/* Header of each /anlati page: the dotted band holds only eyebrow + title. */
var AN_HEAD = {
  nasil: ["Anlatı haritası", "Harita nasıl okunur?"],
  sezon: ["Anlatı haritası · sezon", "Kim hangi hikâyeyi tekrarlıyor?"],
  olay: ["Anlatı haritası · olay", "Bir olayı kim nasıl anlattı?"]
};
function v7Head(page) { var h = AN_HEAD[page]; return '<div class="phead"><div class="eyebrow">' + h[0] + "</div><h1>" + h[1] + "</h1>" + v7CodedNote() +
  (page === "nasil" ? "" : '<p class="an-help"><a class="lnk" href="#/anlati?t=nasil">Harita nasıl okunur? →</a></p>') + "</div>"; }
// The coded weeks lag the headline data: say which period the narratives cover.
function v7CodedNote() {
  var w = NW.filter(function (x) { return x.k !== "v1"; });
  return w.length ? '<p class="v7-note v7-period">Kodlanmış haftalar: ' + esc(w[0].l) + " – " + esc(w[w.length - 1].l) +
    ". Başlık verisi: " + WIN.range + ". Yeni haftalar her cumartesi kodlanır.</p>" : "";
}

function v7Weeks() {
  return NW.filter(function (w) { return w.k !== "v1"; }).map(function (w) {
    return { k: w.k, l: w.l, coded: w.coded, keys: weekEvents(D.N, NW, w.k, narrOk) };
  });
}

function v7Dims(n) {
  var f = (n.focus && n.focus.length ? n.focus : ["frame", "blame", "sol"]);
  return NORD.filter(function (d) { return f.indexOf(d) >= 0; });
}

/* Colour of each value within a dimension: most common value first. */
function v7Colors(rows, dims) {
  var col = {};
  dims.forEach(function (d) {
    var c = {};
    rows.forEach(function (r) { var v = String(r[d] || "").trim(); if (v && !UNSET(v)) c[v] = (c[v] || 0) + 1; });
    col[d] = {};
    Object.keys(c).sort(function (a, b) { return c[b] - c[a] || trCmp(a, b); })
      .forEach(function (v, i) { col[d][v] = NPAL[i % NPAL.length]; });
  });
  return col;
}

function v7Lean(s) { return SRC[s] && SRC[s].lean != null ? SRC[s].lean : null; }

function v7Cell(r, d, col, active) {
  var v = String(r[d] || "").trim();
  if (!v || UNSET(v)) return '<td class="v7-e"><span class="v7-none">başlıkta yok</span></td>';
  return '<td><span class="v7-pill' + (active === d ? " v7-on" : "") + '" role="note" aria-label="' + esc(srcName(r.s) + ": " + NDL[d] + " — " + v) + '" tabindex="0" data-d="' + d + '" data-v="' + esc(v) +
    '" style="--c:' + col[d][v] + '">' + esc(v) + "</span></td>";
}

function v7Row(r, dims, col, opts) {
  var open = (opts.open || []).indexOf(r.s) >= 0, b = bloc(r.s);
  return '<tr class="v7-row ' + b + '"><th scope="row" class="v7-o" style="--c:' + lean(v7Lean(r.s)) + '">' +
    '<button type="button" class="v7-out" data-s="' + esc(r.s) + '" aria-expanded="' + open + '">' + esc(srcName(r.s)) + "</button></th>" +
    dims.map(function (d) { return v7Cell(r, d, col, opts.active); }).join("") + "</tr>" +
    '<tr class="v7-hlr"' + (open ? "" : " hidden") + '><td colspan="' + (dims.length + 1) + '"><q class="v7-hl">' +
    (r.hl ? esc(r.hl) : "<i>Başlık metni kaydedilmemiş</i>") + "</q></td></tr>";
}

/* Colour key under the map, the network and the flow of one event. */
function v7Leg(rows) {
  return '<p class="v7-leg"><span class="left">sola yerleşik</span><span class="mid">merkez</span><span class="right">sağa yerleşik</span>' +
    noneKey(rows.map(function (r) { return r.s; })).map(function (k) { return '<span class="none">' + k.t + "</span>"; }).join("") + "</p>";
}
/* The map for one narrative entry. opts: {active: dim to group by, open: [outlet slugs with headline shown]} */
function narrMap(key, opts) {
  opts = opts || {};
  var n = D.N[key];
  if (!n || !(n.rows || []).length) return '<p class="v7-note">Bu olay için kurum satırı yok.</p>';
  var dims = v7Dims(n), col = v7Colors(n.rows, dims), act = dims.indexOf(opts.active) >= 0 ? opts.active : null;
  var o = { active: act, open: opts.open };
  var head = '<tr><th scope="col" class="v7-o">Kurum</th>' + dims.map(function (d) {
    return '<th scope="col" data-dim="' + d + '"><button type="button" class="v7-dh" aria-pressed="' + (act === d) + '">' + esc(NDL[d]) +
      (act === d ? " ✕" : "") + "</button></th>";
  }).join("") + "</tr>";
  var body;
  if (act) {
    var by = {};
    n.rows.forEach(function (r) { by[r.s] = r; });
    body = narrGroups(n.rows, act).map(function (g) {
      var rs = orderOutlets(g.outlets.map(function (s) { return by[s]; }), v7Lean);
      return '<tr class="v7-group"><th scope="colgroup" colspan="' + (dims.length + 1) + '"><span class="v7-gh"><b>' +
        (g.value && !UNSET(g.value) ? esc(g.value) : "başlıkta yok") + "</b> · " + g.outlets.length + " kurum</span></th></tr>" +
        rs.map(function (r) { return v7Row(r, dims, col, o); }).join("");
    }).join("");
  } else {
    body = orderOutlets(n.rows, v7Lean).map(function (r) { return v7Row(r, dims, col, o); }).join("");
  }
  return '<div class="v7-scroll"><table class="v7-map" data-key="' + esc(key) + '"><thead>' + head + "</thead><tbody>" + body + "</tbody></table></div>" +
    v7Leg(n.rows);
}

var V7_BL = { left: "sol", mid: "merkez", right: "sağ", none: "yerleşimsiz" };
function v7Vals(n, d) {
  var m = {};
  n.rows.forEach(function (r) {
    var v = String(r[d] || "").trim(); if (UNSET(v)) return;
    var o = m[v] = m[v] || { v: v, n: 0, b: { left: 0, mid: 0, right: 0, none: 0 }, s: [] };
    o.n++; o.b[bloc(r.s)]++; o.s.push(r.s);
  });
  return Object.keys(m).map(function (k) { return m[k]; }).sort(function (x, y) { return y.n - x.n; });
}
function v7BlocTxt(b) {
  return ["left", "mid", "right", "none"].filter(function (k) { return b[k]; })
    .map(function (k) { return b[k] + " " + V7_BL[k]; }).join(", ");
}
function v7Sub(t) { return '<div class="an-subh"><h3>' + t + "</h3></div>"; }
/* First on the page: which event, the coded summary (AI mark when agent-made) and how sure the coding is. */
function v7Brief(n, title, e) {
  var ai = n.status === "agent_coded", q = n.q || {}, nql = ai ? narrQualityLine(D.NQ) : "";
  var pts = [["Ortak nokta", q.agree], ["Ayrışan nokta", q.differ], ["Okuyucu için ne değişiyor", q.care]].filter(function (x) { return x[1]; });
  return '<section class="an-brief"><div class="an-bk"><p class="an-h4">Kısaca</p>' + (ai ? yzBadge() : "") + '</div><h2 class="v7-evt">' + nameA(e && "#/olay?e=" + e.i, title) + "</h2>" +
    (q.happened ? '<p class="an-lead">' + esc(q.happened) + "</p>" : "") +
    (pts.length ? '<dl class="an-pts">' + pts.map(function (x) { return '<div><dt class="an-h4">' + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("") + "</dl>" : "") +
    (nql ? '<p class="v7-note">' + esc(nql) + "</p>" : "") + "</section>";
}
/* Where outlets split: one question per dimension, one dot per outlet under each answer; a question opens to the outlets' names. */
var V7_ASK = { frame: "Haber neyi öne çıkarıyor?", hero: "Merkezde kim var?", blame: "Kim sorumlu tutuluyor?", cause: "Neden olarak ne gösteriliyor?", cons: "Hangi sonuç öne çıkıyor?",
  aff: "Kim etkileniyor?", sol: "Hangi çözüm haklı gösteriliyor?", moral: "Hangi ahlaki ölçü kullanılıyor?", start: "Hikâye nereden başlıyor?" };
function v7Split(n) {
  var dot = function (s) { return '<i class="an-dt ' + bloc(s) + '" aria-hidden="true"></i>'; };
  var li = v7Dims(n).map(function (d) {
    var vs = v7Vals(n, d), gap = n.rows.length;
    if (vs.length < 2) return "";
    vs.forEach(function (x) { gap -= x.n; x.s = orderOutlets(x.s.map(function (s) { return { s: s }; }), v7Lean).map(function (r) { return r.s; }); });
    /* answers of three or more outlets get their own strip (two to four of them); the rest share the last one */
    var k = vs.length <= 3 ? vs.length : Math.max(2, Math.min(4, vs.filter(function (x) { return x.n > 2; }).length));
    var rest = orderOutlets([].concat.apply([], vs.slice(k).map(function (x) { return x.s; })).map(function (s) { return { s: s }; }), v7Lean).map(function (r) { return r.s; });
    var strips = vs.slice(0, k).map(function (x) { return ["“" + x.v + "”", x.s]; }).concat(rest.length ? [[vs.length - k + " yanıt daha", rest]] : []);
    return '<details class="an-q"><summary><span class="an-qh"><b>' + (V7_ASK[d] || esc(NDL[d] || d)) + '</b><span class="an-qn">Kurum adları</span></span><span class="an-seg">' +
      strips.map(function (x) {
        return '<span><b>' + esc(x[0]) + '</b> <span class="an-dts">' + x[1].map(dot).join("") + "</span> <small>" + x[1].length + " kurum</small></span>";
      }).join("") + '</span></summary><dl class="an-ans">' + vs.map(function (x) {
        return "<div><dt>“" + esc(x.v) + "”<small>" + v7BlocTxt(x.b) + "</small></dt><dd>" + x.s.map(function (s) { return "<span>" + dot(s) + srcA(s) + "</span>"; }).join("") + "</dd></div>";
      }).join("") + "</dl>" + (gap ? '<p class="v7-note">' + gap + " kurumun başlığı bu konuda bir şey söylemiyor.</p>" : "") + "</details>";
  }).join("");
  return li && '<section class="an-split">' + v7Sub("Kurumlar nerede ayrışıyor") + '<p class="v7-leg an-key"><span class="left">sola yerleşik</span><span class="mid">merkez</span><span class="right">sağa yerleşik</span>' +
    (n.rows.some(function (r) { return bloc(r.s) === "none"; }) ? '<span class="none">yerleşimsiz</span>' : "") + "</p>" + li + "</section>";
}

/* Newest week first; NW itself stays oldest first for the season charts. */
function v7WeekBar(weeks, cur) {
  return '<div class="v7-weeks" role="group" aria-label="Hafta">' + weeks.slice().reverse().map(function (w) {
    return '<button type="button" class="chip" data-w="' + w.k + '" aria-pressed="' + (w.k === cur) + '"' + (w.keys.length ? "" : " disabled") + ">" +
      esc(w.l) + ' <span class="v7-cnt">' + w.keys.length + "</span></button>";
  }).join("") + "</div>";
}

/* One route, three pages (anPage in logic.js): nasil = the explainer, sezon = season overview + timeline, olay = one event's maps. */
function pgAnlati(q) {
  q = q || {};
  var page = anPage(q);
  if (page === "nasil") return '<div class="wrap page v7-an">' + v7Head("nasil") + anRoom() + "</div>";
  if (page === "sezon") return '<div class="wrap page v7-an">' + v7Head("sezon") + anSeason() + anTimeline() + "</div>";
  return pgAnlatiOlay(q);
}

function pgAnlatiOlay(q) {
  var weeks = v7Weeks(), full = weeks.filter(function (w) { return w.keys.length; });
  var purpose = v7Head("olay");
  if (!full.length) return '<div class="wrap page v7-an">' + purpose + '<h1 class="v7-emptyh">Bu hafta için gösterilecek olay yok.</h1></div>';
  var latest = full[full.length - 1];
  var byN = q.n && D.N[q.n] ? full.filter(function (w) { return w.k === D.N[q.n].w; })[0] : null;
  var pk = pickWeek(NW, D.N, narrOk, byN ? byN.k : q.w);
  var wk = weeks.filter(function (w) { return w.k === pk.week; })[0];
  if (pk.empty) {
    var coded = (NW.filter(function (w) { return w.k === wk.k; })[0] || { keys: [] }).keys.length;
    return '<div class="wrap page v7-an">' + purpose + '<h1 class="v7-emptyh">Bu hafta için gösterilecek olay yok.</h1><p class="v7-note">' +
      (coded ? "Bu haftanın kodlanmış olaylarının hepsi editör incelemesinde kaldırıldı." : "Bu hafta için kodlanmış olay yok.") + "</p>" +
      v7WeekBar(weeks, wk.k) + "</div>";
  }
  /* events by the time of their first headline, newest first; an event no longer in the data has no time and goes last */
  var first = function (k) { return (EV[D.N[k].ev] || {}).f || ""; };
  var evs = wk.keys.slice().sort(function (a, b) { return first(a) < first(b) ? 1 : first(a) > first(b) ? -1 : 0; });
  var key = q.n && evs.indexOf(q.n) >= 0 ? q.n : leadEvent(D.N, evs), n = D.N[key], e = EV[n.ev], tab = q.v === "tablo", net = q.v === "ag";
  V7VIEW = tab ? "tablo" : net ? "ag" : "";
  var title = narrName(key), ai = n.status === "agent_coded";
  var h = '<div class="wrap page v7-an">' + purpose + '<section class="an-sec an-evs an-pick" id="an-event"><h2 class="an-h4">Hafta ve olay seçin</h2>';
  h += v7WeekBar(weeks, wk.k);
  h += '<div class="v7-events" role="group" aria-label="Olay">' + evs.map(function (k) {
    return '<button type="button" class="chip" data-w="' + wk.k + '" data-n="' + k + '" aria-pressed="' + (k === key) + '">' + esc(narrName(k)) + "</button>";
  }).join("") + "</div>";
  h += "</section>" + v7Brief(n, title, e);
  var asked = v7Dims(n).filter(function (d) { return v7Vals(n, d).length > 1; }).length, review = e ? olayReview(e) : "";
  /* the index names only the sections this event has: most events have no AI review */
  h += '<nav class="an-ix" aria-label="Bu olayda">' + [["an-cmp", "Karşılaştırma"], ["an-paths", "Anlatı yolları"], ["an-nine", "Dokuz boyut"], review && ["an-ai", "AI incelemesi"], ["an-week", "Bu hafta"]].filter(Boolean)
    .map(function (x) { return '<button type="button" data-go-id="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</nav>";
  h += pHead("Karşılaştırma", "Kim farklı söylüyor?", "an-cmp") + '<p class="an-sub">' + (asked ? n.rows.length + " kurum " + asked + " soruya farklı yanıtlar veriyor. " : "") + "Önce birbirine en uzak iki anlatı, sonra bütün kurumlar.</p>";
  var pair = introPair(e, n);
  if (pair) h += '<section class="an-vs">' + vsBlock(e, pair, n) + (e ? '<p><a class="lnk" href="#/olay?e=' + e.i + '">Olayın bütün başlıkları →</a></p>' : "") + "</section>";
  h += v7Split(n);
  h += '<section class="an-sec an-maps">' + pHead("Anlatı yolları", "Kurumlar hikâyeyi nasıl kuruyor?", "an-paths") + v7Sub("Kurum kurum");
  h += '<div class="v7-body"><div class="v7-mapbox"><p class="v7-meta">' + (ai ? yzBadge() + " Başlıklardan yapay zekâ ile kodlandı. " : "Başlıklardan elle kodlandı. ") +
    '<a class="lnk" href="#/yontem">Yöntem</a></p>' + v7ViewBar(wk.k, key, tab) +
    (tab ? '<div id="v7-map" data-key="' + esc(key) + '">' + narrMap(key) + "</div>" : net ? g6Box("narr", key, "Kurumlar ve seçtikleri anlatılar ağı") +
      '<p class="v7-note">Daireler kurum, kareler bir boyuttaki seçim (çerçeve, sorumlu, çözüm…). Aynı kareye bağlanan kurumlar aynı seçimi yaptı; çok seçimi paylaşan kurumlar birbirine yakın durur. Kare büyüklüğü seçimi yapan kurum sayısı.</p>' +
      v7Leg(n.rows) :
      '<div class="v7-scroll"><div id="v7-flow" data-key="' + esc(key) + '"></div></div><p class="v7-note">Her çizgi bir kurum; rengi kurumun yerleşimini gösterir. ' +
      "Aynı kutudan geçen çizgiler aynı seçimi yapmıştır. Bir çizgiye " + orTap() + ": kurumun seçimleri görünür.</p>" +
      v7Leg(n.rows)) +
    "</div></div>" + v7Sub("Yerleşime göre") + anSankey(key) + pHead("Dokuz boyut", "Hangi kurum ne seçti?", "an-nine") + anMatrix(key) + "</section>" + (review && pHead("AI incelemesi", "Başlıklarda hangi teknikler var?", "an-ai") + review);
  var top = latest.keys.map(function (k) { return EV[D.N[k].ev]; }).filter(Boolean)
    .sort(function (a, b) { return b.s.length - a.s.length; }).slice(0, 3);
  h += '<section class="v7-weekstrip">' + pHead("Bu hafta · " + latest.l, "En çok kurumun verdiği olaylar", "an-week") + "<div class=\"v7-wk\">" + top.map(function (x) {
    return '<a class="v7-wc" href="#/olay?e=' + x.i + '"><b>' + esc(storyLabel(x)) + "</b><span>" + x.s.length + " kurum</span></a>";
  }).join("") + "</div></section>";
  return h + "</div>";
}

var V7VIEW = "";
/* Graph is the primary view; the table is one click away for reading every outlet's choice. */
function v7ViewBar(w, key, tab) {
  var u = "#/anlati?w=" + w + "&n=" + encodeURIComponent(key);
  return '<div class="v7-view" role="group" aria-label="Görünüm"><a class="chip" href="' + u + '" aria-pressed="' + (V7VIEW === "") + '">Akış</a>' +
    '<a class="chip" href="' + u + '&v=ag" aria-pressed="' + (V7VIEW === "ag") + '">Ağ</a>' +
    '<a class="chip" href="' + u + '&v=tablo" aria-pressed="' + tab + '">Tablo</a></div>';
}
/* Week and event rows, the ribbon chart and the nine-dimension table scroll sideways. Open on the pressed chip (as .subrow
   does in route(): not scrollIntoView, which in Chrome 153 moves the first Tab past the skip link), fade only an edge that
   hides something, and keep a focused chip out of the fade. */
var V7FADE = 40;
function v7ChipRows(root) {
  [].forEach.call(root.querySelectorAll(".v7-weeks,.v7-events,.an-mbox,.an-skbox"), function (row) {
    var edge = function () {
      row.classList.toggle("is-l", row.scrollLeft > 2);
      row.classList.toggle("is-r", row.scrollLeft < row.scrollWidth - row.clientWidth - 2);
    };
    var bring = function (el, center) {
      var r = row.getBoundingClientRect(), b = el.getBoundingClientRect();
      if (center) row.scrollLeft += b.left + b.width / 2 - r.left - r.width / 2;
      else if (b.left < r.left + V7FADE) row.scrollLeft -= r.left + V7FADE - b.left;
      else if (b.right > r.right - V7FADE) row.scrollLeft += b.right - r.right + V7FADE;
    };
    var on = row.querySelector('[aria-pressed="true"]');
    if (on) bring(on, true);
    edge();
    row.addEventListener("scroll", edge, { passive: true });
    row.addEventListener("focusin", function (ev) { if (ev.target !== row) bring(ev.target, false); });
  });
}
function wireAnlati(root) {
  if (!root) return;
  anWire(root);
  czMount(root);
  v7ChipRows(root);
  var fl = root.querySelector("#v7-flow");
  if (fl && !fl.firstChild) {
    var nf = D.N[fl.getAttribute("data-key")], keep = NFOC;
    NFOC = nf.focus; fl.appendChild(narrativeFlow(nf.rows)); NFOC = keep;
  }
  var box = root.querySelector("#v7-map");
  var openList = function () { return [].map.call(box.querySelectorAll(".v7-out[aria-expanded=true]"), function (b) { return b.getAttribute("data-s"); }); };
  var same = function (el) {
    [].forEach.call(root.querySelectorAll(".v7-same"), function (x) { x.classList.remove("v7-same"); });
    if (!el) return;
    [].forEach.call(root.querySelectorAll(".v7-pill"), function (x) {
      if (x.getAttribute("data-d") === el.getAttribute("data-d") && x.getAttribute("data-v") === el.getAttribute("data-v")) x.classList.add("v7-same");
    });
  };
  root.addEventListener("click", function (ev) {
    var t = ev.target, b;
    if ((b = t.closest("[data-w]"))) {
      if (b.disabled) return;
      var nn = b.getAttribute("data-n");
      location.hash = "#/anlati?w=" + b.getAttribute("data-w") + (nn ? "&n=" + encodeURIComponent(nn) : "") + (V7VIEW ? "&v=" + V7VIEW : "");
    } else if ((b = t.closest("th[data-dim]")) && box) {
      var d = b.getAttribute("data-dim"), cur = box.getAttribute("data-active");
      var next = cur === d ? "" : d, open = openList();
      box.setAttribute("data-active", next);
      box.innerHTML = narrMap(box.getAttribute("data-key"), { active: next, open: open });
      var nb = box.querySelector('th[data-dim="' + d + '"] button'); if (nb) nb.focus();
    } else if ((b = t.closest(".v7-out"))) {
      var on = b.getAttribute("aria-expanded") !== "true", hr = b.closest("tr").nextElementSibling;
      b.setAttribute("aria-expanded", on);
      if (hr) hr.hidden = !on;
    }
  });
  var over = function (ev) { var p = ev.target.closest && ev.target.closest(".v7-pill"); if (p) same(p); };
  var out = function (ev) { if (ev.target.closest && ev.target.closest(".v7-pill")) same(null); };
  root.addEventListener("mouseover", over); root.addEventListener("focusin", over);
  root.addEventListener("mouseout", out); root.addEventListener("focusout", out);
}
