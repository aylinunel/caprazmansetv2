/* Homepage: what the site does, one live card per function. Each card states the function in one line
   and shows one number computed from this build's data. */
function feedCard(e) {
  var nk = NBYEV[e.i], narr = nk && narrOk(nk) ? D.N[nk] : null, pair = SPLITPAIR[e.i] || defaultPair(e), sc = splitCard(e, pair, { small: true, link: false });
  if (!sc) return "";
  return '<a class="v7-fc" href="#' + olayRoute(e, pair) + '"><h3 class="v7-fc-t">' + esc(storyLabel(e, 90)) + "</h3>" + sc +
    '<p class="v7-fc-d">' + esc(blameDiffers(narr) ? "Sorumlu tutulan farklı" : toneLine(artOf(e, pair[0]), artOf(e, pair[1]))) + '</p><p class="v7-fc-n num">' + e.s.length + " kurum verdi</p></a>";
}
var FEED = { list: [], shown: 0 };
function feedMore() {
  var g = document.getElementById("feed-grid"), b = document.getElementById("feed-more");
  if (!g) return;
  /* new cards go in their own cascade (display:contents keeps them in the grid) so the mounted one is left alone */
  g.insertAdjacentHTML("beforeend", '<div class="v7-fgx" data-m="cascade">' + FEED.list.slice(FEED.shown, FEED.shown + 6).map(feedCard).join("") + "</div>");
  motionAdd(g.lastElementChild);
  FEED.shown = Math.min(FEED.list.length, FEED.shown + 6);
  if (b) b.hidden = FEED.shown >= FEED.list.length;
  dmFeedWatch(g);
}
document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest("#feed-more")) feedMore(); });
function feedHTML(lead) {
  FEED.list = weeklySplits(D.E, DAYS[DAYS.length - 1], { exclude: [lead.i], cov: covOf }).filter(function (e) { return defaultPair(e); });
  FEED.shown = Math.min(6, FEED.list.length);
  var all = '<a class="lnk" href="#/olaylar">Tüm olaylar →</a>';
  return '<div class="wrap">' + pHead("Olaylar", "Bu hafta en farklı anlatılan olaylar") + (FEED.list.length ?
    '<div class="v7-fg" id="feed-grid" data-m="cascade">' + FEED.list.slice(0, 6).map(feedCard).join("") + "</div>" :
    '<p class="v7-fc-none">Bu hafta iki taraftan da verilen olay yok</p>') +
    '<div class="v7-fm"><button type="button" class="xbtn" id="feed-more"' + (FEED.shown >= FEED.list.length ? " hidden" : "") + ">Daha fazla göster</button>" + all + "</div></div>";
}
/* Iridescent foil behind the home how-it-works strip: the IridescentFoil component's layers (foil, film, pearl, shine, glare) and
   custom properties, in plain JS. Scroll and pointer move the colour and the glare, batched in one requestAnimationFrame.
   Red and blue are the left and right bloc colours; yellow stays out, it marks differing words. The layers sit beside the
   content, never around it: a filter or containment on an ancestor would repaint the text on every move. */
var FOIL_LAYERS = '<div class="v7-foil" aria-hidden="true"><i class="foil"></i><i class="film"></i><i class="pearl"></i><i class="shine"></i><i class="glare"></i></div>';
function foilMount(root) {
  var el = (root || document).querySelector(".v7-foil");
  if (!el || el._on) return;
  el._on = 1;
  var px = .5, py = .5, raf = 0, vis = true, io = null;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var pct = function (v) { return (v * 100).toFixed(2) + "%"; };
  var apply = function () {
    raf = 0;
    var r = el.getBoundingClientRect(), p = clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1), s = el.style;
    s.setProperty("--foil-shift", pct(p * .82 + (px - .5) * .18));
    s.setProperty("--foil-y-shift", pct(p * .28 + (py - .5) * .12));
    s.setProperty("--glare-x", pct(px)); s.setProperty("--glare-y", pct(py));
    s.setProperty("--shine-angle", (105 + p * 80 + (px - .5) * 28).toFixed(2) + "deg");
    s.setProperty("--shine-opacity", (.56 + Math.abs(px - .5) * .24 + p * .12).toFixed(3));
  };
  var down = function () {
    removeEventListener("pointermove", move); removeEventListener("scroll", go); removeEventListener("resize", go);
    if (raf) cancelAnimationFrame(raf);
    if (io) io.disconnect();
  };
  var go = function () {
    if (!document.body.contains(el)) return down(); /* the route changed: stop listening */
    if (!raf && vis) raf = requestAnimationFrame(apply);
  };
  var move = function (e) {
    var r = el.getBoundingClientRect();
    if (r.width) px = clamp((e.clientX - r.left) / r.width, .08, .92);
    if (r.height) py = clamp((e.clientY - r.top) / r.height, .08, .92);
    go();
  };
  apply();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; /* a still foil */
  if ("IntersectionObserver" in window) { io = new IntersectionObserver(function (es) { vis = es[0].isIntersecting; if (vis) go(); }); io.observe(el); }
  addEventListener("pointermove", move, { passive: true }); addEventListener("scroll", go, { passive: true }); addEventListener("resize", go, { passive: true });
}
function pgHome7() {
  var top = weeklySplits(D.E, DAYS[DAYS.length - 1], { cov: covOf }).filter(function (e) { return defaultPair(e); });
  var lead = top[0] || leadEvent();
  var step = function (n, t, l) { return '<li><span class="hs-n">0' + n + '</span><b class="hs-t">' + esc(t) + '</b><p class="hs-x">' + esc(l) + "</p></li>"; }, m = D.meta.counts;
  var deep = ["/olaylar", "/anlati", "/oruntu", "/kurumlar", "/yontem"].map(function (r) {
    var nv = NAV.filter(function (n) { return n[0] === r; })[0];
    return nv ? '<a class="v7-hc" href="#' + r + '"><b>' + esc(nv[1]) + "</b><span>" + esc(NAV_SUB[r]) + "</span></a>" : "";
  }).join("");
  /* Reading order: hero, this week's events, how it works in one strip, what is new, then the deeper pages. */
  var h = fogHero(lead) + '<section id="bu-hafta" class="v7-feed">' + feedHTML(lead) + '</section><div class="v7-band">' + FOIL_LAYERS + '<div class="wrap page v7-home v7-intro">';
  h += '<section class="v7-how">' + pHead("Yöntem", "Nasıl çalışır?") +
    pTickets([{ n: m.articles, label: "başlık" }, { n: D.E.length, label: "olay" }, { n: D.meta.sources.length, label: "kurum" }]) +
    '<ol class="v7-hsteps">' +
    step(1, "Karşılaştır", "Aynı olayın bütün başlıklarını yan yana koyarız.") +
    step(2, "Fark et", "Kurumlar arasında ayrışan sözcükleri işaretleriz.") +
    step(3, "Ölç", "Bu farkların haftalar boyunca tekrar edip etmediğini sayarız.") + "</ol>" +
    '<p class="v7-who">Haberi bütün kurumların gözünden görmek isteyen okurlar, başlığını diğerleriyle karşılaştıran gazeteciler ve medya dilini inceleyen araştırmacılar için.</p></section>';
  h += '</div></div><div class="wrap page v7-home">';
  var news = function (r, t, l) { return '<a class="v7-hc" href="#' + r + '"><b>' + t + "</b><span>" + esc(l) + "</span></a>"; }, y81 = D.W81 && yn81Counts();
  var yn = (D.W82 ? news("/yeni82", "8.2’de yeni", D.W82.band) +
      news("/oruntu?q=yz", "AI ne buldu", "En çok kurumun verdiği olaylarda AI’nin fark ettiği medya teknikleri ve yanlılıklar, ne anlama geldikleriyle.") : "") +
    (y81 ? news("/yenilikler", "8.1’de yeni", y81.articles + " başlık, " + y81.outlets + " kurum, 13 Kasım’a kadar: eklenen veri hangi bulguları değiştirdi?") : "");
  if (yn) h += '<section class="v7-yn-band" aria-label="Yenilikler">' + yn + "</section>";
  h += "<section>" + pHead("Çapraz Manşet", "Daha derine in") + '<div class="v7-hgrid">' + deep + "</div></section>";
  if (ADV && ADV.agenda) h += '<section class="v7-hnet"><div class="v7-hnet-t"><p class="eyebrow">Gündem ağı · ' + ADV.agenda.order.length + ' kurum</p><h2 class="v7-hh">Kim kiminle aynı haberleri seçiyor?</h2>' +
    '<p class="lede">Birlikte çok olay haber yapan kurumlar birbirine çekilir. Renk kayıt defterindeki yerleşim, büyüklük verilen olay sayısı. Bir kuruma ' + orTap() + ', komşuları öne çıksın.</p>' +
    '<a class="lnk" href="#/oruntu?q=secim&f=secim-gundem">Bulgunun tamamı →</a></div>' + g6Box("agenda", "", "Kurumların gündem benzerliği ağı") + "</section>";
  return h + "</div>";
}
