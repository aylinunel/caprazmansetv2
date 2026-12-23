/* v7 press: broadsheet component markup. Every helper takes plain text and escapes it; data-m="<kind>" hooks the
   matching MOTION_K timeline in motion.js. Without the motion libraries each component already reads in its final state. */

function pHead(kicker, title, id) {
  return '<header class="p-head" data-m="head"' + (id ? ' id="' + esc(id) + '"' : "") + '><i class="p-rule" aria-hidden="true"></i><p class="p-kick">' + esc(kicker) + '</p><h2 class="p-title">' + esc(title) + "</h2></header>";
}

/* Lead paragraph; the first letter (with any opening quote) becomes a 3-line drop cap. */
function pLead(text) {
  var t = String(text == null ? "" : text).trim(), m = t.match(/^[\s"'“‘(]*./u) || [""];
  return '<p class="p-lead" data-m="lead"><span class="p-cap">' + esc(m[0]) + "</span>" + esc(t.slice(m[0].length)) + "</p>";
}

function pTickets(nums) {
  if (!nums || !nums.length) return "";
  return '<div class="p-tix" data-m="tickets">' + nums.map(function (x) {
    var t = (+x.n).toLocaleString("tr");
    return '<div class="tix"><b class="tix-n" data-n="' + (+x.n) + '" style="--d:' + t.length + '">' + t + '</b><span class="tix-l">' + esc(x.label) + "</span></div>";
  }).join("") + "</div>";
}

/* Left sentence · frosted shared band · right sentence; empty sides are left out. */
function pCommon(leftText, sharedText, rightText) {
  var side = function (t, c) { return t ? '<p class="pc-side ' + c + '">' + esc(t) + "</p>" : ""; };
  return '<div class="p-common" data-m="common">' + side(leftText, "pc-l") + '<p class="pc-band">' + esc(sharedText) + "</p>" + side(rightText, "pc-r") + "</div>";
}

/* "Ayrışan nokta" from pSplitPoints output; outlets: every outlet on the event. A stage shows the chosen point, the cards below hold all of them
   (styles.css .ayn). Under 860px the cards stack and each folds its own outlets. Nothing to choose (one point, or no outlet named): plain cards. */
var P_QUOTE = '<svg class="ayn-q" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.58341 17.3211C3.55316 16.2274 3 15 3 13.0103C3 9.51086 5.45651 6.37366 9.03059 4.82318L9.92328 6.20079C6.58804 8.00539 5.93618 10.346 5.67564 11.822C6.21263 11.5443 6.91558 11.4466 7.60471 11.5105C9.40908 11.6778 10.8312 13.159 10.8312 15C10.8312 16.933 9.26416 18.5 7.33116 18.5C6.2581 18.5 5.23196 18.0095 4.58341 17.3211ZM14.5834 17.3211C13.5532 16.2274 13 15 13 13.0103C13 9.51086 15.4565 6.37366 19.0306 4.82318L19.9233 6.20079C16.588 8.00539 15.9362 10.346 15.6756 11.822C16.2126 11.5443 16.9156 11.4466 17.6047 11.5105C19.4091 11.6778 20.8312 13.159 20.8312 15C20.8312 16.933 19.2642 18.5 17.3312 18.5C16.2581 18.5 15.232 18.0095 14.5834 17.3211Z"/></svg>';
/* a tick for every placed outlet, a dot for each one the point names; W: the narrowest width the line gets */
function pSplitLine(p, outlets, gap, W) {
  var lean = function (s) { return SRC[s].lean; }, at = function (cls, s, y) { return '<i class="' + cls + '" data-o="' + esc(s) + '" style="left:' + lean(s) + "%" + (y ? ";margin-top:" + y + "px" : "") + '"></i>'; };
  var placed = function (s) { return bloc(s) !== "none"; }, dots = p.outlets.filter(placed), ys = pStack(dots.map(lean), gap, W), up = -Math.min.apply(null, ys.concat(0));
  return '<span class="ayn-ax" aria-hidden="true" style="height:' + (up + Math.max.apply(null, ys.concat(0)) + 14) + "px;--y:" + (up + 7) + 'px">' +
    outlets.filter(placed).map(function (s) { return at("ayn-t", s); }).join("") + dots.map(function (s, i) { return at("ayn-d " + bloc(s), s, ys[i]); }).join("") + "</span>";
}
function pSplits(points, outlets) {
  var n = points.length, any = points.some(function (p) { return p.outlets.length; }), first = Math.max(0, points.findIndex(function (p) { return p.word; }));
  var big = function (p, text) {
    var w = p.word, long = Math.max.apply(null, w.split(/\s+/).map(function (x) { return x.length; }));
    return (w ? '<div class="ayn-v">' + P_QUOTE + '<b class="' + (w.length > 26 || long > 13 ? "ayn-l" : w.length > 10 ? "ayn-m" : "") + '">' + esc(w) + "</b></div>" : "") +
      '<p class="ayn-s' + (w ? "" : " ayn-big" + (text.length > 110 ? " ayn-x" : "")) + '">' + esc(text) + "</p>";
  };
  var where = function (p, loose) {
    return '<div class="ayn-ln" aria-hidden="true"><div>' + pSplitLine(p, outlets, 11, loose.length ? 190 : 300) + '<div class="ayn-ends"><span>sol</span><span>sağ</span></div></div>' +
      (loose.length ? '<div><div class="ayn-lo">' + loose.map(function (s) { return '<i class="ayn-d none" data-o="' + esc(s) + '"></i>'; }).join("") + '</div><div class="ayn-ends">yerleşimsiz</div></div>' : "") + "</div>" +
      '<ul class="ayn-nm" aria-label="Kurumlar">' + p.outlets.map(function (s) { return '<li class="' + bloc(s) + '" data-o="' + esc(s) + '">' + esc(srcName(s)) + "</li>"; }).join("") + "</ul>";
  };
  var plain = !any || n === 1, cards = points.map(function (q, i) {
    var text = q.text.charAt(0).toLocaleUpperCase("tr") + q.text.slice(1).replace(/([^.])\.$/, "$1"), key = function (s) { return bloc(s) === "none" ? 999 : SRC[s].lean; };
    var p = { word: q.word, outlets: q.outlets.slice().sort(function (a, b) { return key(a) - key(b) || srcName(a).localeCompare(srcName(b), "tr"); }) };
    var loose = p.outlets.filter(function (s) { return bloc(s) === "none"; }), k = p.outlets.length, id = "ayn" + i;
    if (plain) return '<li class="ayn-c ' + q.bloc + '">' + big(p, text) + (k ? '<div class="ayn-f">' + where(p, loose) + "</div>" : "") + "</li>";
    return '<li class="ayn-c ' + q.bloc + (i === first ? " on" : "") + '"><button type="button" class="ayn-k" style="--i:' + (i + 1) + '" aria-pressed="' + (i === first) + '" aria-controls="' + id + '">' +
      (p.word ? '<span class="ayn-w">“' + esc(p.word) + '”</span><span class="ayn-kt">' : '<span class="ayn-kt ayn-alone">') + esc(text) + '</span><span class="ayn-kf">' +
      (k ? pSplitLine(p, outlets, 9, 116) + k + " kurum" + (loose.length ? ', <span class="ayn-nb">' + loose.length + " yerleşimsiz</span>" : "") : "Özette kurum adı yok") + "</span></button>" +
      '<div class="ayn-o" id="' + id + '"><div>' + big(p, text) + '</div><div class="ayn-f">' + (k ? '<button type="button" class="ayn-fold" aria-expanded="false" aria-controls="' + id + 'k">' + k + ' kurum<i aria-hidden="true"></i></button>' +
      '<div class="ayn-m1" id="' + id + 'k"><div class="ayn-m2">' + where(p, loose) + "</div></div>" : '<p class="ayn-no">Özette kurum adı yok.</p>') + "</div></div></li>";
  }).join("");
  return '<div class="ayn" data-m="splits"><ul class="' + (plain ? "ayn-p" : "ayn-r") + '" style="--n:' + n + ";--b:" + (n === 4 ? 40 : n > 1 ? 30 : 100) + '%">' + cards + "</ul>" +
    (any ? "" : '<p class="ayn-note">Özet bu ' + (n > 1 ? "noktalarda" : "noktada") + " kurum adı vermiyor.</p>") + "</div>";
}
/* Delegated, so it also works when the motion libraries are off. The mouse opens a card after 110 ms: crossing the row should not flip every card. */
(function () {
  var timer;
  function show(k) {
    var c = k.parentNode;
    [].forEach.call(c.parentNode.children, function (x) { x.classList.toggle("on", x === c); x.querySelector(".ayn-k").setAttribute("aria-pressed", x === c); });
  }
  document.addEventListener("click", function (ev) {
    var k = ev.target.closest(".ayn-k"), f = ev.target.closest(".ayn-fold");
    if (k) { clearTimeout(timer); show(k); }
    if (f) f.setAttribute("aria-expanded", f.closest(".ayn-c").classList.toggle("open"));
  });
  document.addEventListener("pointerover", function (ev) {
    if (ev.pointerType !== "mouse") return;
    var k = ev.target.closest(".ayn-k"), x = ev.target.closest(".ayn-nm li,.ayn-o .ayn-d"), o = x && x.getAttribute("data-o");
    clearTimeout(timer);
    if (k && !k.parentNode.classList.contains("on")) timer = setTimeout(function () { show(k); }, 110);
    /* pointing at an outlet lights it in every card */
    [].forEach.call(document.querySelectorAll(".ayn"), function (b) {
      if (!o && !b.classList.contains("hot")) return;
      b.classList.toggle("hot", !!o);
      [].forEach.call(b.querySelectorAll("[data-o]"), function (y) { y.classList.toggle("same", y.getAttribute("data-o") === o); });
    });
  });
})();

/* n frosted squares, side-tinted, at fixed spots (decorative). */
function pGlass(n) {
  var c = ["left", "right"], h = "";
  for (var i = 0; i < n; i++) h += '<i style="--x:' + (i * 37 % 100) + "%;--y:" + (i * 53 % 90) + "%;--s:" + (16 + i * 13 % 34) + "px;--c:var(--" + c[i % 2] + ')"></i>';
  return '<div class="p-glass" data-m="glass" aria-hidden="true">' + h + "</div>";
}
