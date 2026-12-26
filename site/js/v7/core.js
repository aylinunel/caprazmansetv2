/* v7 core: navigation, YZ marker and the finding block (inlined into app.js IIFE after logic.js). */

/* Subresource Integrity for the CDN fallbacks (local vendor/ copies load first): a changed CDN file is refused,
   which fires onerror, so each loader moves on exactly as for a network failure. Hashes are of the files each URL served on 2026-12-17. */
var CDN_SRI = {
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js": "sha384-g4NTh/Iv5PPU4xPyhEWqPcwtNXOvdaDI8LLnyYfyNZOjKJeYQyjzQ9X5275eBjpt",
  "https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/ScrollTrigger.min.js": "sha384-Z3REaz79l2IaAZqJsSABtTbhjgOUYyV3p90XNnAPCSHg3EMTz1fouunq9WZRtj3d",
  "https://unpkg.com/lenis@1.1.13/dist/lenis.min.js": "sha384-B2WBjDzEjJpYvhmi2UyEn7rektqkf5suS6sNoyyrf0EBAwBHdkiXxIlU0V5Ru2ed",
  "https://cdn.jsdelivr.net/npm/@antv/g6@5.0.51/dist/g6.min.js": "sha384-cNgRJSlusGfDcSg9+Rtd5bQ8dSAXyR8uZJ7c6UA+gecmFmsa1ZB7erB5CrJXeaWK",
  "https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js": "sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i"};
function scriptTag(src) {
  var s = document.createElement("script");
  s.src = src;
  if (CDN_SRI[src]) { s.integrity = CDN_SRI[src]; s.crossOrigin = "anonymous"; }
  return s;
}

/* ---------- Page name, address and "Bağlantıyı kopyala" ---------- */
var SITE_TITLE = document.title;
var SITE_VERSION = "8.2"; /* the site's release, shown in the footer and the editor bar; D.meta.version is the data format's */
FEEDF = feedFrom();
function pageTitle(path, sec, tab, params) {
  var e = path === "/olay" && EV[params.e], nv = NAV.filter(function (n) { return n[0] === sec.p; })[0], tb = tab && sec.tabs.filter(function (t) { return t[0] === tab; })[0];
  var t = e ? e.t : path === "/kurum" && STAT[params.s] ? srcName(params.s) : path === "/konu" && TPX[params.k] ? TPX[params.k].n : path === "/ara" ? "Arama" :
    sec.p === "/" ? "" : tb && tb !== sec.tabs[0] ? tb[1] : nv ? nv[1] : sec.label;
  return (t ? t + " · " : "") + SITE_TITLE;
}
/* Same page, new address: no history entry, scroll position kept. Browsers refuse very frequent calls; the page itself is right either way. */
function setRoute(r) { try { history.replaceState(history.state, "", "#" + r); } catch (e) {} }
function olayRoute(e, pair) {
  var p = pair || SPLITPAIR[e.i], d = introPair(e);
  return "/olay?e=" + e.i + (p && p[0] !== p[1] && p.join() !== d.join() ? "&a=" + p[0] + "&b=" + p[1] : "");
}
/* The only place that knows about the claude.ai frame: that build sets CM_PACK_SUFFIX, and there our own location is not the reader's address. */
var CM_PUBLIC = window.CM_PUBLIC || "https://claude.ai/artifact/SYxpvVVEu1xAq3PPcE8m2U";
function shareLink(route) {
  if (window.CM_PACK_SUFFIX) { var n = shareName(route); return CM_PUBLIC + (n ? "#" + n : ""); }
  return location.href.replace(/#[^]*$/, "") + "#" + route;
}
function shareBtn(route) {
  return '<span class="xshare"><button type="button" class="chip" data-share="' + esc(route) + '">Bağlantıyı kopyala</button><span class="xsmall" role="status"></span></span>';
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-share]"); if (!b) return;
  var box = b.parentNode, st = box.querySelector("[role=status]"), url = shareLink(b.getAttribute("data-share")), old = box.querySelector("input");
  if (old) old.remove();
  st.textContent = "";
  var done = function () { st.textContent = "Kopyalandı"; setTimeout(function () { if (st.textContent === "Kopyalandı") st.textContent = ""; }, 4000); };
  var refused = function () {
    var i = document.createElement("input");
    i.readOnly = true; i.value = url; i.setAttribute("aria-label", "Bu görünümün bağlantısı");
    box.appendChild(i); i.focus(); i.select();
    st.textContent = "Tarayıcı izin vermedi; bağlantıyı buradan kopyalayın:";
  };
  try { navigator.clipboard.writeText(url).then(done, refused); } catch (e) { refused(); }
});

/* Navigation: five headers and the method. Gündem, Anlatım and Siyaset hold question pages (orPage in oruntu.js); a tab is
   [address key, menu name, the page's question, one line under it]. Old addresses: redirectRoute in logic.js. */
NAV = [["/olaylar", "Olaylar", ["/olay", "/konu", "/anlati"]], ["/gundem", "Gündem", []], ["/anlatim", "Anlatım", ["/oruntu"]], ["/siyaset", "Siyaset", []],
  ["/kurumlar", "Kurumlar", ["/kurum"]], ["/yontem", "Nasıl çalışır", []]];
[["/gundem", "Gündem", [
  ["kor", "Kör noktalar", "Hangi olayları bir taraf az verdi?", "Sol ya da sağ kurumların, kendi sayılarına göre belirgin biçimde az haber yaptığı olaylar."],
  ["ortak", "Ortak gündem", "Kimler aynı olayları seçiyor?", "Kurumların seçtiği konular ve olaylar ne kadar örtüşüyor?"],
  ["once", "İlk verenler", "Bir olayı kim ilk veriyor?", "Kim önce haber yapıyor, kim ardından geliyor, karşı taraf ne zaman veriyor?"]]],
["/anlatim", "Anlatım", [
  ["yuklu", "Yüklü dil", "Kimin başlıkları daha yüklü?", "Aynı olay sakin ya da yüklü sözcüklerle anlatılabilir. Puan 0 ile 100 arasındadır."],
  ["teknik", "Teknikler", "Başlıklarda hangi teknikler var?", "Sözcük kurallarının ve yapay zekânın bulduğu anlatım teknikleri. AI sonuçları hipotezdir."],
  D.HC && ["sozcuk", "Sözcük seçimi", "Aynı şeye kim ne diyor?", "Aynı tür haberde sol ve sağ kurumlar hangi sözcüğü seçiyor?"],
  ["sorumlu", "Sorumlu tutulanlar", "Başlıklar kimi sorumlu tutuyor?", "Aynı olayda kurumlar sorumluluğu kime yüklüyor, hikâyeyi nerede farklı kuruyor?"]]],
["/siyaset", "Siyaset", [
  ["parti", "Partiler", "Hangi kurum hangi partiye yakın?", "Kurumların ve partilerin yeri, partilerin başlıklarda anılışı. Yakın olmak, bağlı olmak değildir."],
  D.MC && ["belediye", "Belediyeler", "Hangi belediyeler el değiştirdi?", "31 Mart 2024 seçiminden sonraki değişiklikler ve soruşturma haberlerinin dili."]]]
].forEach(function (s) {
  var tabs = s[2].filter(Boolean);
  SUB[s[0]] = tabs.map(function (t) { return [s[0], t[0], t[1]]; });
  SECTIONS.push({ p: s[0], label: s[1], tabs: tabs, fn: function (q) { return orPage(s[0], q); } });
});
SECTIONS[0].fn = pgHome7;
DETAIL["/oruntu"] = { fn: orYZDetail, of: "/anlatim" }; /* one AI concept's findings; every other /oruntu address redirects */

/* A bias the AI named: link to the concept library plus an optional short explanation that opens in place. */
function biasChip(f) {
  var b = biasBrief(f.id, BREG, bg7k), link = '<a class="lnk" href="#/yontem?s=kavramlar&k=' + encodeURIComponent(bg7k(f.id)) + '">' + esc(b ? b.name : f.name) + "</a>";
  if (!b) return link;
  var id = "bx-" + bg7k(f.id) + "-" + (biasChip.n = (biasChip.n || 0) + 1);
  return '<span class="bx">' + link + ' <button type="button" class="bx-b" aria-expanded="false" aria-controls="' + id + '">Kısaca ne demek?</button>' +
    '<span class="bx-t" id="' + id + '" hidden><b>' + esc(b.name) + "</b>" + (b.en ? " (" + esc(b.en) + ")" : "") + ": " + esc(b.text) + "</span></span>";
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest(".bx-b"); if (!b) return;
  ev.preventDefault(); ev.stopPropagation();
  var t = document.getElementById(b.getAttribute("aria-controls")), on = b.getAttribute("aria-expanded") !== "true";
  b.setAttribute("aria-expanded", on); if (t) t.hidden = !on;
}, true);

/* The stamp opens the glossary popup. plain: a label only, for places already inside a button. */
function yzBadge(plain) {
  var t = 'title="' + esc(GLOSSARY["AI hipotezi"]) + '">AI hipotezi</';
  return plain ? '<span class="yz-badge" ' + t + "span>" : '<button type="button" class="gl yz-badge" data-gl="AI hipotezi" ' + t + "button>";
}

function yzBlock(innerHtml, title) {
  return '<section class="yz">' + (title ? "<h3>" + esc(title) + " " + yzBadge() + "</h3>" : "") + innerHtml + "</section>";
}

/* One finding (a broadsheet finding scene, MOTION_K.scene): claim, picture, how to read it, why it matters, how it was measured.
   f = {id, claim, viz, read, means, example (event id|null), how, table,
   guess ({q: question, v: the true share, 0–1})}; all html except example. Missing parts are omitted. */
function findingBlock(f) {
  var why = f.means || f.example ? '<details class="v7-why"><summary>Neden önemli?</summary>' + (f.means ? '<p class="v7-means">' + glossTerms(f.means) + "</p>" : "") +
    (f.example ? '<p><a href="#/olay?e=' + encodeURIComponent(f.example) + '">Bir örnek olay →</a></p>' : "") + "</details>" : "";
  var tbl = f.table ? '<details class="v7-tbl"><summary>Tabloyu göster</summary>' + f.table + "</details>" : "";
  return '<section class="v7-find" data-m="scene"' + (f.nocount ? " data-nocount" : "") + ' id="' + esc(f.id || "") + '">' + guessBlock(f) + '<p class="v7-claim">' + glossTerms(f.claim || "") + "</p>" +
    '<div class="v7-viz">' + (f.viz || "") + "</div>" + (f.read ? '<p class="v7-read">' + f.read + "</p>" : "") + why +
    (f.how || tbl ? '<details class="v7-how"><summary>Nasıl ölçtük?</summary>' + (f.how || "") + tbl + "</details>" : "") + "</section>";
}

/* Guess first: the reader answers before the finding shows (.v7-find:has(.gs-ask) hides the rest). The answer is kept, so it is asked once;
   an address that names the finding skips the question. */
function guessBlock(f) {
  var g = f.guess; if (!g || !(g.v >= 0 && g.v <= 1) || new RegExp("[?&]f=" + f.id + "(&|$)").test(location.hash)) return "";
  var mine = lsGet("cm-guess", {})[f.id], v = Math.round(100 * g.v);
  if (mine !== undefined) return guessAnswer(v, mine);
  return '<div class="gs gs-ask" data-gs="' + f.id + '" data-v="' + v + '"><p class="gs-k">Önce tahmin edin</p><label class="gs-q" for="gs-' + f.id + '">' + g.q + "</label>" +
    '<div class="gs-row"><input type="range" id="gs-' + f.id + '" min="0" max="100" value="50" aria-valuetext="henüz seçilmedi"><output for="gs-' + f.id + '">%?</output><p class="gs-ax" aria-hidden="true"><span>%0</span><span>%100</span></p></div><button type="button" class="xbtn" data-gs-go>Tahmin etmeden göster</button></div>';
}
/* mine: the guess in percent, null when the reader skipped it */
function guessAnswer(v, mine) {
  return mine == null ? "" : '<div class="gs"><p class="gs-a" tabindex="-1">Tahmininiz %' + mine + ", yanıt <b>%" + v + '</b>.</p><div class="gs-t" aria-hidden="true"><u style="width:' + v + '%"></u><i style="left:' + mine + '%"></i></div></div>';
}
document.addEventListener("input", function (ev) {
  var r = ev.target, b = r.closest && r.closest(".gs-ask"); if (!b) return;
  b.dataset.mine = r.value; r.style.setProperty("--v", r.value + "%"); r.setAttribute("aria-valuetext", "yüzde " + r.value);
  b.querySelector("output").textContent = "%" + r.value; b.querySelector("[data-gs-go]").textContent = "Yanıtı göster";
});
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest("[data-gs-go]"); if (!b) return;
  var box = b.closest(".gs-ask"), sec = box.parentNode, mine = box.dataset.mine === undefined ? null : +box.dataset.mine, all = lsGet("cm-guess", {});
  all[box.dataset.gs] = mine; lsSet("cm-guess", all);
  orFill(box.dataset.gs);
  box.outerHTML = guessAnswer(+box.dataset.v, mine);
  var to = sec.querySelector(".gs-a") || sec.querySelector(".v7-claim"); to.tabIndex = -1; to.focus({ preventScroll: true });
});

/* Glossary popover: click/focus on .gl shows the definition right after the term in the DOM (so Tab reaches "Sözlük →");
   Esc, a click elsewhere, focus leaving both, or navigation closes it. */
function glClose() { var p = document.querySelector(".gl-pop"); if (p) p.parentNode.removeChild(p); }
function glOpen(b) {
  var cur = document.querySelector(".gl-pop"); if (cur && cur.previousSibling === b) return;
  glClose(); var t = b.getAttribute("data-gl"), d = GLOSSARY[t]; if (!d) return;
  var p = document.createElement("span"); p.className = "gl-pop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", t); p.tabIndex = -1;
  p.innerHTML = "<b>" + esc(t) + "</b> " + esc(d) +
    (t === "AI hipotezi" ? ' <a href="#/yontem?s=ai-hipotezi">Yayın kuralı →</a>' : ' <a href="#/yontem?s=sozluk">Sözlük →</a>');
  b.parentNode.insertBefore(p, b.nextSibling);
  var r = b.getBoundingClientRect(), w = p.offsetWidth, o = (p.offsetParent || document.documentElement).getBoundingClientRect();
  p.style.left = (Math.max(8, Math.min(innerWidth - w - 8, r.left)) - o.left) + "px"; p.style.top = (r.bottom - o.top + 6) + "px";
}
document.addEventListener("click", function (ev) {
  var b = ev.target.closest && ev.target.closest(".gl");
  if (b) { glOpen(b); return; }
  if (!(ev.target.closest && ev.target.closest(".gl-pop"))) glClose();
});
var glMute = false;
document.addEventListener("focusin", function (ev) { var b = ev.target.closest && ev.target.closest(".gl"); if (b && !glMute) glOpen(b); });
document.addEventListener("focusout", function (ev) {
  var n = ev.relatedTarget;
  if (n && n.closest && !n.closest(".gl") && !n.closest(".gl-pop")) glClose();
});
window.addEventListener("hashchange", glClose);
document.addEventListener("keydown", function (ev) {
  if (ev.key !== "Escape") return;
  var p = document.querySelector(".gl-pop"), inside = p && p.contains(document.activeElement), b = p && p.previousSibling;
  glClose(); if (inside && b && b.focus) { glMute = true; b.focus(); glMute = false; }
});
