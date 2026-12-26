/* Home page: from one word to the pattern. Four steps, each wider than the last: one sentence in two outlets, one event in every outlet, one week,
   the whole archive. The stories and counts are chosen by the build (logic.js homeStories, stage.js stageBuild), so the page opens on start.bin alone. */
function hmSq(b) { return '<i class="hm-sq ' + b + '" aria-hidden="true"></i>'; }
function hmSide(s) { return SIDE[bloc(s)] + (SRC[s] && SRC[s].lean != null ? " " + SRC[s].lean : ""); }
function hmDay(iso) { return +iso.slice(8, 10) + " " + V3MONTH[iso.slice(5, 7) - 1]; }
function hmTime(a) { return hmDay(a.d) + " " + a.d.slice(11, 16); }
function hmApart(a, b) {
  var m = Math.round(Math.abs(Date.parse(a.d.slice(0, 16) + "Z") - Date.parse(b.d.slice(0, 16) + "Z")) / 6e4);
  return m ? (m < 60 ? m + " dakika" : Math.round(m / 60) + " saat") + " arayla" : "aynı dakikada";
}
/* The headline with the words at these positions (headWords order) marked. */
function hmMark(t, at) {
  var n = -1;
  return String(t).split(/(\s+)/).map(function (w) { return headWords(w).length && at.indexOf(++n) >= 0 ? '<mark class="mw">' + esc(w) + "</mark>" : esc(w); }).join("");
}
function hmPair(e, p) {
  var a = ART[p.a], b = ART[p.b], cmp = compareHeads(a, b), one = function (x, marks) {
    return '<div class="hm-ph ' + bloc(x.s) + '"><p class="hm-meta">' + esc(srcName(x.s)) + " · " + hmSide(x.s) + " · " + hmTime(x) + '</p><p class="hm-hl">' + markText(x.t, marks) + '</p><p class="hm-meta">Yüklü dil puanı <b>' + x.v + "</b></p></div>";
  };
  return '<div class="hm-pair">' + one(a, cmp.markA) + one(b, cmp.markB) + "</div>";
}
function hmLink(e, p, t) { return '<a class="lnk hm-more" href="#' + olayRoute(e, p && [ART[p.a].s, ART[p.b].s]) + '">' + (t || "Bu olayı aç") + "</a>"; }
/* one square per outlet, left to right, the unplaced last */
function hmUnits(e) {
  var c = { left: 0, mid: 0, right: 0, none: 0 }; e.s.forEach(function (s) { c[bloc(s)]++; });
  return '<span class="hm-units" role="img" aria-label="' + Object.keys(c).filter(function (b) { return c[b]; }).map(function (b) { return SIDE[b] + " " + c[b]; }).join(", ") + '">' +
    Object.keys(c).map(function (b) { return hmSq(b).repeat(c[b]); }).join("") + "</span>";
}
function hmLegend() { return '<p class="hm-legend">' + [["left", "sola yerleşik"], ["mid", "merkez"], ["right", "sağa yerleşik"], ["none", "yerleşimsiz"]].map(function (x) { return "<span>" + hmSq(x[0]) + x[1] + "</span>"; }).join("") + "</p>"; }

function hmWord(H) {
  var p = H.twin; if (!p) return "";
  var e = EV[p.e], a = ART[p.a], b = ART[p.b], d = headDiff(a.t, b.t), hi = b.v >= a.v ? 1 : 0, same = p.share >= .7;
  var sent = function (x, at, i) { return '<div class="hm-s" data-s="' + i + '"' + (i === hi ? "" : ' aria-hidden="true"') + '><p class="hm-meta">' + esc(srcName(x.s)) + " · " + hmSide(x.s) + " · " + hmTime(x) + '</p><p class="hm-sent">' + hmMark(x.t, at) + "</p></div>"; };
  var btn = function (x, i) { return '<button type="button" class="hm-read" data-hm-read="' + i + '" aria-pressed="' + (i === hi) + '"><span class="hm-meta">' + hmSq(bloc(x.s)) + esc(srcName(x.s)) + ' · <span class="hm-nw">' + hmSide(x.s) + '</span></span><span class="hm-n">' + x.v + '</span><span class="hm-cta">Bu başlığı oku</span></button>'; };
  var pt = function (x) { return '<i class="hm-pt ' + bloc(x.s) + '" style="left:' + x.v + '%"></i>'; };
  return '<div class="wrap hm-word play" id="hm-kelime"><h2 class="visually-hidden">Bir kelime</h2><div class="hm-stack" aria-live="polite">' + sent(a, d.a, 0) + sent(b, d.b, 1) + "</div>" +
    '<div class="hm-score">' + btn(a, 0) + '<div class="hm-scale"><p>Yüklü dil puanı</p><div class="hm-track" role="img" aria-label="' + esc("0 ile 100 arası ölçekte " + srcName(a.s) + " " + a.v + ", " + srcName(b.s) + " " + b.v) +
    '"><i class="hm-gap" style="left:' + Math.min(a.v, b.v) + "%;width:" + p.gap + '%"></i>' + pt(a) + pt(b) + '</div><p class="hm-ends"><span>0</span><span>100</span></p></div>' + btn(b, 1) + "</div>" +
    '<div class="hm-lede"><p>İki kurum, ' + hmApart(a, b) + ", " + (p.one ? "aynı cümle. Kelimelerdeki tek fark işaretli." : same ? "neredeyse aynı cümle. Ayrışan kelimeler işaretli." : "aynı olay. Ayrışan kelimeler işaretli.") +
    (same && H.twins > 1 ? " Bu hafta " + H.twins + " olayda böyle bir çift bulduk: neredeyse aynı cümle, en az 20 puan fark." : "") +
    ' <span class="hm-muted">' + (same ? "Cümle ortak bir ajans metninden gelmiş olabilir. " : "") + "Puan kural tabanlıdır.</span></p>" + hmLink(e, p) + "</div></div>";
}
function hmLadder(H) {
  var s = H.say && EV[H.say.e];
  return '<nav class="hm-ladder" aria-label="Kelimeden örüntüye"><div class="wrap">' + [H.twin && ["hm-kelime", "1", H.twin.one ? "kelime" : "cümle"], s && ["hm-olay", hmHeads(H.say).length, "kurum, bir olay"], ["bu-hafta", orN(H.n), "yeni olay, bu hafta"],
    ["hm-donem", orN(D.meta.counts.articles), "başlık, " + hmDay(DAYS[0]) + hmFrom(DAYS[0]) + " beri"]].filter(Boolean).map(function (x) { return '<a href="#' + x[0] + '" data-hm-go="' + x[0] + '"><b>' + x[1] + "</b><span>" + x[2] + "</span></a>"; }).join("") + "</div></nav>";
}
/* "1 Eylül’den": the ablative after a month name */
function hmFrom(iso) { return ["’tan", "’tan", "’tan", "’dan", "’tan", "’dan", "’dan", "’tan", "’den", "’den", "’dan", "’tan"][iso.slice(5, 7) - 1]; }
function hmHeads(say) { return [].concat.apply(say.rest, say.groups.map(function (g) { return g[1]; })).map(function (i) { return ART[i]; }); }
/* the last two words of a headline as written, without the closing punctuation */
function hmEnd(t) { return String(t).split(/\s+/).filter(function (w) { return headWords(w).length; }).slice(-2).join(" ").replace(/[^0-9A-Za-zÇĞİÖŞÜçğıöşüÂâÎîÛû]+$/, ""); }
function hmPanel(i, first) { /* first: the most common ending, which needs no mark */
  var a = ART[i], w = headWords(a.t), end = w.slice(-2).join(" ") === first ? [] : [w.length - 2, w.length - 1];
  return '<p class="hm-meta">' + hmSq(bloc(a.s)) + esc(srcName(a.s)) + " · " + hmSide(a.s) + " · " + hmTime(a) + '</p><p class="hm-phl">' + hmMark(a.t, end) + '</p><p class="hm-meta">Yüklü dil puanı <b>' + a.v + "</b></p>";
}
function hmEvent(H) {
  var S = H.say; if (!S) return "";
  var e = EV[S.e], all = hmHeads(S).sort(function (a, b) { return a.d < b.d ? -1 : 1; }), on = S.groups[1][1][0], first = S.groups[0][0], key = function (i) { var s = ART[i].s; return bloc(s) === "none" ? 999 : SRC[s].lean; };
  var chips = function (ids) { return '<div class="hm-chips">' + ids.slice().sort(function (a, b) { return key(a) - key(b); }).map(function (i) { return '<button type="button" class="chip" data-hm-say="' + i + '" aria-pressed="' + (i === on) + '">' + hmSq(bloc(ART[i].s)) + esc(srcName(ART[i].s)) + "</button>"; }).join("") + "</div>"; };
  var a0 = all[0], a1 = all[all.length - 1];
  return '<section class="wrap hm-step" id="hm-olay"><div class="hm-sh"><h2>Bir olay: ' + all.length + " kurum, " + S.groups.length + " ortak söyleyiş</h2><p>" + evA(e) +
    ". Başlıkları son iki kelimelerine göre grupladık; Türkçede cümlenin yükü sonda toplanır. Bir kuruma " + (orTap() === "dokunun" ? "dokunun" : "tıklayın") + ', başlığını okuyun.</p></div><div class="hm-ev"><div class="hm-panel"><div class="hm-pin" id="hm-say" aria-live="polite" data-first="' + esc(first) + '">' + hmPanel(on, first) +
    '</div></div><div class="hm-says">' + S.groups.map(function (g) { return '<div class="hm-say"><h3>… ' + esc(hmEnd(ART[g[1][0]].t)) + ' <span class="hm-meta">' + g[1].length + " kurum</span></h3>" + chips(g[1]) + "</div>"; }).join("") +
    (S.rest.length ? '<div class="hm-say"><h3>Kendi söyleyişiyle <span class="hm-meta">' + S.rest.length + " kurum</span></h3>" + chips(S.rest) + "</div>" : "") + hmLegend() + "</div></div>" +
    '<details class="hm-all"><summary>' + all.length + " başlığın tamamını alt alta oku</summary><ul>" + all.map(function (a) { return '<li><span class="hm-meta">' + hmSq(bloc(a.s)) + esc(srcName(a.s)) + " · " + hmTime(a) + '</span><span class="hm-hl">' + esc(a.t) + "</span></li>"; }).join("") + "</ul></details>" +
    '<p class="hm-note">Her kurumun ilk başlığı: ' + hmTime(a0) + " ile " + hmTime(a1) + " arasında. Olay ilerledikçe söyleyiş de değişebilir. Sarı, en yaygın söyleyişten ayrılan son iki kelimeyi gösterir. " + hmLink(e) + "</p></section>";
}
function hmWeek(H) {
  var day = DAYS[DAYS.length - 1], same = H.from.slice(5, 7) === day.slice(5, 7);
  var row = function (t) { var e = EV[t[0]], p = t[1]; return '<li><details><summary><span class="hm-cnt">' + e.s.length + '</span><span class="hm-st"><span class="hm-hl">' + esc(storyLabel(e)) + "</span>" + hmUnits(e) + '</span><i class="hm-pm" aria-hidden="true"></i></summary>' +
    (p ? hmPair(e, p) : '<p class="hm-note">Sol ve sağ bloktan birbirine yakın saatte yazılmış iki başlık yok.</p>') + hmLink(e, p) + "</details></li>"; };
  var top = H.top[0], lead = top && EV[top[0]], g = H.gap, ge = g && EV[g.e];
  return '<section class="wrap hm-step" id="bu-hafta"><div class="hm-sh"><h2>Bir hafta: ' + orN(H.n) + " yeni olay</h2><p>" + (same ? +H.from.slice(8, 10) + "–" : hmDay(H.from) + " – ") + hmDay(day) + ". Her kare bir olay. " + ([H.twin, H.say].filter(Boolean).length > 1 ? "Belirgin iki kare, yukarıda okuduğunuz iki olay; yerleri temsilî." : "") +
    '</p></div><canvas class="hm-field" data-n="' + H.n + '" role="img" aria-label="' + orN(H.n) + ' kare, her biri bir olay"></canvas>' +
    (lead ? '<h3 class="hm-sub">En çok kurumun haber yaptığı ' + H.top.length + " olay</h3>" + hmLegend() + '<div class="hm-week"><div class="hm-lead"><p class="hm-big">' + lead.s.length + " <span>kurum</span></p>" + hmUnits(lead) + "<h4><a href=\"#" + olayRoute(lead) + '">' + esc(storyLabel(lead)) + "</a></h4>" + (top[1] ? hmPair(lead, top[1]) : "") + hmLink(lead, top[1]) + "</div>" +
      (ge ? '<div class="hm-gapst"><p class="hm-meta">Yukarıdakiler dışında en büyük puan farkı</p><p class="hm-big">' + g.gap + " <span>puan</span></p>" + hmPair(ge, g) + hmLink(ge, g) + "</div>" : "") +
      (H.top.length > 1 ? '<ol class="hm-rest" start="2">' + H.top.slice(1).map(row).join("") + "</ol>" : "") + "</div>" : '<p class="hm-note">Bu hafta en az 6 kurumun verdiği olay yok.</p>') +
    '<p class="hm-note">Daha çok başvuru, sınav, maç saati ya da fiyat rehberi olarak verilen olaylar burada yok; Olaylar sayfasında duruyor.</p><p class="hm-act"><a class="xbtn" href="#/olaylar">Haftanın olaylarını aç</a></p></section>';
}
/* The season as a strip of days. Every line has the same height: event counts also grow with our own collecting, so height would mislead. */
function hmDays() {
  var HMD = D.T.home.days;
  var at = HMD.reduce(function (m, e, i) { return e && (!HMD[m] || e.s.length > HMD[m].s.length) ? i : m; }, 0), months = {};
  DAYS.forEach(function (d) { months[d.slice(0, 7)] = (months[d.slice(0, 7)] || 0) + 1; });
  return '<div class="hm-days"><div class="hm-day">' + hmDayPanel(at) + '</div><div class="hm-strip"><input type="range" min="0" max="' + (DAYS.length - 1) + '" value="' + at + '" aria-label="Gün seçin" aria-valuetext="' + esc(hmDayText(at)) + '"><div class="hm-bars" aria-hidden="true">' +
    DAYS.map(function (d, i) { return i === at ? '<i class="on"></i>' : "<i></i>"; }).join("") + '</div></div><div class="hm-months" aria-hidden="true">' +
    Object.keys(months).map(function (m) { return '<span style="flex:' + months[m] + ' 1 0">' + V3MONTH[m.slice(5) - 1] + "</span>"; }).join("") +
    '</div><p class="hm-act"><button type="button" class="chip" data-hm-day="-1">← Önceki gün</button><button type="button" class="chip" data-hm-day="1">Sonraki gün →</button></p></div>';
}
function hmDayText(i) { var e = D.T.home.days[i]; return hmDay(DAYS[i]) + (e ? ": " + e.t + ", " + e.s.length + " kurum" : ": olay yok"); }
function hmDayPanel(i) {
  var e = D.T.home.days[i];
  return '<p class="hm-big">' + hmDay(DAYS[i]) + "</p><div>" + (e ? '<h3><a href="#/olay?e=' + e.i + '">' + esc(e.t) + '</a></h3><p class="hm-meta">Günün en çok verilen olayı: ' + e.s.length + " kurum</p>" + hmUnits(e) + hmLegend() : '<p class="hm-note">Bu gün için olay yok.</p>') + "</div>";
}
function hmDaySet(i) {
  var r = document.querySelector(".hm-strip input"); i = Math.max(0, Math.min(DAYS.length - 1, i));
  r.value = i; r.setAttribute("aria-valuetext", hmDayText(i));
  document.querySelector(".hm-day").innerHTML = hmDayPanel(i);
  var bars = document.querySelector(".hm-bars"); bars.querySelector(".on").classList.remove("on"); bars.children[i].classList.add("on");
}
/* The strip follows the finger itself: a range thumb one day wide is too thin to grab. The input stays for the keyboard. */
function hmDrag(ev) {
  var s = ev.target.closest && ev.target.closest(".hm-strip"); if (!s || ev.type === "pointermove" && !ev.buttons) return;
  if (ev.type === "pointerdown") s.setPointerCapture(ev.pointerId);
  var b = s.getBoundingClientRect(), i = Math.floor((ev.clientX - b.left) / b.width * DAYS.length);
  if (i !== +s.querySelector("input").value) hmDaySet(i);
}
document.addEventListener("pointerdown", hmDrag);
document.addEventListener("pointermove", hmDrag);
document.addEventListener("input", function (ev) { if (ev.target.matches(".hm-strip input")) hmDaySet(+ev.target.value); });
function hmSeason(H) {
  var c = D.meta.counts, T = ADV && ADV.topics, P = D.AIX && D.AIX.profile, h = "";
  if (T) {
    var B = orTopicBlocs(), i = T.themes.map(function (t, j) { return j; }).sort(function (x, y) { return Math.abs(B.share.right[y] - B.share.left[y]) - Math.abs(B.share.right[x] - B.share.left[x]); })[0];
    h += '<div class="hm-find"><div><h3>Sol ve sağ en çok “' + esc(T.themes[i].l) + "” konusunda ayrışıyor.</h3><p>Sol blok başlıklarının " + orPcS(B.share.left[i]) + ", sağ blok başlıklarının " + orPcS(B.share.right[i]) + ' bu konuda. Tek bir başlıkta görünmeyen fark, sayınca örüntüye dönüşüyor.</p><a class="lnk hm-more" href="#/gundem?t=ortak&f=secim-konu">Konulara bakın</a></div>' +
      '<figure><figcaption>Her tarafın başlıklarında “' + esc(T.themes[i].l) + "” payı</figcaption>" + orShares([["left", "Sol"], ["right", "Sağ"]].map(function (b) { return { b: b[0], t: b[1], v: B.share[b[0]][i], n: B.n[b[0]] + " kurum" }; })) + "</figure></div>";
  }
  var bl = H.blind, two = "<div><h3>" + orN(bl[0] + bl[1]) + ' olay bir tarafın kör noktasında kaldı.</h3><div class="hm-blind" aria-hidden="true">' + hmSq("left").repeat(bl[0]) + hmSq("right").repeat(bl[1]) + "</div><p>" + orNS(bl[0], "i") + " sol, " + orNS(bl[1], "i") + ' sağ kurumlar kendi sayılarına göre belirgin biçimde az verdi. Kör nokta bir suçlama değildir.</p><a class="lnk hm-more" href="#/gundem?t=kor">Kör noktaları gör</a></div>';
  if (P) {
    var tested = P.matrix.filter(function (x) { return x.rho != null; }), sig = tested.filter(proSig), k = proKey()[0];
    if (k) two += "<div><h3>Kurum ölçüleri arasındaki " + tested.length + " ilişkiden " + sig.length + ' tanesi şansla açıklanamayacak kadar güçlü.</h3><div class="hm-rel" aria-hidden="true">' + '<i class="on"></i>'.repeat(sig.length) + "<i></i>".repeat(tested.length - sig.length) + "</div><p>Kurumları " + P.measures.length + " ölçüde karşılaştırdık. En güçlüsü: " + esc(proPlain(k)) + ". " + yzBadge() + '</p><a class="lnk hm-more" href="#/kurumlar?t=karsilastir&f=genel-iliski">Ölçüleri karşılaştırın</a></div>';
  }
  return '<section class="wrap hm-step" id="hm-donem"><div class="hm-sh"><h2><span class="hm-nw">' + hmDay(DAYS[0]) + " – " + hmDay(DAYS[DAYS.length - 1]) + ":</span> " + orN(c.articles) + " başlık</h2><p>" + D.meta.sources.length + " kurum, " + orN(D.nE) + ' olay. Her çizgi bir gün; birini seçin, o gün en çok kurumun verdiği olayı görün.</p></div>' + hmDays() + h + '<div class="hm-find2">' + two + "</div></section>";
}
function pgHome7() {
  var H = D.T.home, day = DAYS[DAYS.length - 1], w = new Date(day + "T00:00Z").toLocaleDateString("tr", { weekday: "long", timeZone: "UTC" });
  return '<div class="hm"><header class="hm-mast"><p class="wrap hm-date"><span><b>' + hmDay(day) + " " + day.slice(0, 4) + " " + w + "</b> günü güncellendi</span><span>Bu hafta <b>" + orN(H.n) + "</b> yeni olay</span><span><b>" + D.meta.sources.length + "</b> kurum</span><span>Hüküm vermiyoruz; farkı ölçüyoruz.</span></p>" +
    '<h1><span class="l1"><span class="iw">Aynı</span> <span class="iw">olay,</span></span> <span class="y"><span class="iw">farklı</span> <span class="iw">manşet.</span></span></h1></header>' +
    hmWord(H) + hmLadder(H) + hmEvent(H) + hmWeek(H) + hmSeason(H) +
    '<section class="wrap hm-step hm-end"><h2>Bir kelimeyle başladık. Sıradaki olayı siz seçin.</h2><p>Aynı olayın başlıklarını yan yana koyuyoruz, ayrışan kelimeleri işaretliyoruz, farkın haftalar boyunca tekrar edip etmediğini sayıyoruz.</p>' +
    '<p class="hm-act"><a class="xbtn" href="#/olaylar">Olayları aç</a><a class="lnk hm-more" href="#/yontem">Nasıl çalışır?</a>' + (D.W82 ? '<a class="lnk hm-more" href="#/anlatim?t=teknik&f=dil-yz-kavram">AI ne buldu</a>' : "") + "</p></section></div>";
}

/* One square per event of the week. */
function hmDraw(c) {
  var w = c.clientWidth; if (!w) return;
  var sm = innerWidth < 861, n = +c.dataset.n, r = Math.max(2, devicePixelRatio || 1), pitch = sm ? 7 : 13, gap = sm ? 1.6 : 3;
  var cols = Math.floor((w + gap) / pitch), p = (w + gap) / cols, h = Math.ceil(n / cols) * p, g = c.getContext("2d"), css = getComputedStyle(c);
  c.style.height = h + "px"; c.width = w * r; c.height = h * r; g.scale(r, r);
  for (var i = 0; i < n; i++) {
    g.fillStyle = css.getPropertyValue(i === cols * 2 + 4 || i === cols * 4 + 9 ? "--ink" : "--mist");
    g.fillRect(i % cols * p, Math.floor(i / cols) * p, p - gap, p - gap);
  }
}
var HM = null; /* what the mounted home page listens with */
function homeMount(root) {
  if (HM) { HM.forEach(function (o) { o.disconnect(); }); HM = null; }
  var el = root.querySelector(".hm"); if (!el) return;
  var cs = [].slice.call(el.querySelectorAll(".hm-field")), W = 0, all = function () { cs.forEach(hmDraw); };
  var ro = new ResizeObserver(function () { if (el.clientWidth !== W) { W = el.clientWidth; all(); } }), mo = new MutationObserver(all);
  var links = [].slice.call(el.querySelectorAll("[data-hm-go]")), io = new IntersectionObserver(function (es) {
    es.forEach(function (x) { if (x.isIntersecting) links.forEach(function (a) { if (a.dataset.hmGo === x.target.id) a.setAttribute("aria-current", "location"); else a.removeAttribute("aria-current"); }); });
  }, { rootMargin: "-30% 0px -65% 0px" });
  ro.observe(el); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  links.forEach(function (a) { io.observe(document.getElementById(a.dataset.hmGo)); });
  HM = [ro, mo, io];
}
document.addEventListener("click", function (ev) {
  var t = ev.target.closest && ev.target.closest("[data-hm-go],[data-hm-read],[data-hm-say],[data-hm-day]"); if (!t) return;
  if (t.dataset.hmGo) { /* the address stays "#/": a plain anchor would leave the page */
    ev.preventDefault();
    var to = document.getElementById(t.dataset.hmGo);
    if (MOTION.lenis) MOTION.lenis.scrollTo(to, { offset: -parseFloat(getComputedStyle(to).scrollMarginTop) });
    else to.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  } else if (t.dataset.hmDay) hmDaySet(+document.querySelector(".hm-strip input").value + +t.dataset.hmDay);
  else if (t.dataset.hmRead) {
    var box = t.closest(".hm-word");
    box.classList.remove("play"); void box.offsetWidth; box.classList.add("play"); /* plays the arrival again */
    [].forEach.call(box.querySelectorAll("[data-hm-read]"), function (b) { b.setAttribute("aria-pressed", b === t); });
    [].forEach.call(box.querySelectorAll(".hm-s"), function (s) { if (s.dataset.s === t.dataset.hmRead) s.removeAttribute("aria-hidden"); else s.setAttribute("aria-hidden", "true"); });
  } else {
    var pin = document.getElementById("hm-say");
    pin.innerHTML = hmPanel(t.dataset.hmSay, pin.dataset.first);
    [].forEach.call(document.querySelectorAll("[data-hm-say]"), function (b) { b.setAttribute("aria-pressed", b === t); });
  }
});
