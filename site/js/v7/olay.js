/* v7 Olay: the single event page. Header, narrative map, split card + all headlines, cognitive review, timing, outlets. */

function olayHead(e) {
  var c = covOf(e), side = e.bs === "left" ? "Sol" : "Sağ";
  var bs = e.bs ? '<span class="xbs ' + e.bs + '">' + side + " kurumların çoğu bu olayı vermedi</span>" : "";
  return '<nav class="xcrumb" aria-label="Konum"><a href="#' + feedNow() + '">Olaylar</a><span aria-hidden="true">›</span><span aria-current="page">Bu olay</span></nav>' +
    '<h1 class="xh1">' + esc(e.t) + "</h1>" +
    '<div class="xmeta" style="margin-top:8px">' + tpChips(e, 4) + "</div>" +
    '<div class="xmeta" style="margin-top:10px"><span>' + e.s.length + " kurum verdi · " + c[0] + " sol, " + c[1] + " merkez, " + c[2] + " sağ" + (e.s.length > c[0] + c[1] + c[2] ? ", " + (e.s.length - c[0] - c[1] - c[2]) + " yerleşimsiz" : "") + " · " +
    '<span class="xdt">' + fmtDT(e.f) + " – " + fmtDT(e.l) + "</span></span>" + bs + (introPair(e) ? "" : shareBtn(olayRoute(e))) + "</div>" + bbar(e, true) +
    (covBase(e) ? '<p class="xsmall xbar-n">' + covBase(e) + "</p>" : "");
}

/* Content words (stemmed, as compareHeads) that more than half of the outlets' first headlines share; one display form each. */
function olayCommon(e) {
  var first = {}, n = 0, cnt = {}, form = {};
  e.a.forEach(function (i) { var a = ART[i]; if (a && !first[a.s]) { first[a.s] = a; n++; } });
  Object.keys(first).forEach(function (s) {
    var seen = {};
    htoks(first[s].t).forEach(function (t) {
      if (!t.content || seen[t.stem]) return;
      seen[t.stem] = 1; cnt[t.stem] = (cnt[t.stem] || 0) + 1; if (!form[t.stem]) form[t.stem] = t.core;
    });
  });
  return Object.keys(cnt).filter(function (k) { return cnt[k] * 2 > n; }).sort(function (x, y) { return cnt[y] - cnt[x] || form[y].length - form[x].length; }).map(function (k) { return form[k]; });
}
/* "Kısaca": the coded summary as broadsheet components (YZ badge when agent-coded), else one generated lead. */
function olayKisaca(e) {
  var nk = NBYEV[e.i], n = nk && narrOk(nk) && D.N[nk], q = (n && n.q) || {};
  if (q.happened || q.agree || q.differ) {
    var side = function (c) { return e.s.filter(function (s) { return bloc(s) === c; }).map(srcName).join(", "); };
    var outs = e.s.map(function (s) { return { s: s, name: srcName(s), bloc: bloc(s) }; });
    var inner = pGlass(6) +
      (q.happened ? '<div class="p-ne">' + pHead("Kısaca", "Ne oldu") + pLead(q.happened) + pTickets(pNums(q.happened)) + "</div>" : "") +
      (q.agree ? pHead("Kısaca", "Ortak nokta") + pCommon(side("left"), q.agree, side("right")) : "") +
      (q.differ ? pHead("Kısaca", "Ayrışan nokta") + pSplits(pSplitPoints(q.differ, outs), e.s) : "");
    return '<section class="sec v7-kisaca">' + (n.status === "agent_coded" ? '<div class="yz">' + yzBadge() + inner + "</div>" : inner) + "</section>";
  }
  var pair = SPLITPAIR[e.i] || defaultPair(e), a = pair && artOf(e, pair[0]), b = pair && artOf(e, pair[1]);
  if (!a || !b) return '<section class="sec v7-kisaca">' + pHead("Kısaca", "Olay özeti") + pLead(e.s.length + " kurum bu olayı verdi.") + "</section>";
  var far = a.v >= b.v ? a : b, many = olayCommon(e), txt;
  if (many.length >= 2) txt = "Kurumların çoğu “" + many.slice(0, 3).join(" ") + "” dedi; yüklü dili en yüksek başlık " + srcName(far.s) + " kurumundan.";
  else {
    var sh = compareHeads(a, b).shared.slice(0, 3);
    txt = srcName(a.s) + " ve " + srcName(b.s) + (sh.length ? " ortak olarak “" + sh.join(" ") + "” dedi; " : " arasında ortak kelime yok; ") +
      "bu ikisinden yüklü dili yüksek olan " + srcName(far.s) + " kurumunun başlığı.";
  }
  return '<section class="sec v7-kisaca">' + pHead("Kısaca", "Olay özeti") + pLead(txt) + "</section>";
}

function olayDeep(key, title, body) {
  return '<details class="v7-deep" data-deep="' + key + '"><summary>' + title + "</summary>" + body + "</details>";
}
/* Deep rows build their content on first open. */
document.addEventListener("toggle", function (ev) {
  var d = ev.target;
  if (!d.matches || !d.matches("details.v7-deep") || !d.open || d.getAttribute("data-built")) return;
  d.setAttribute("data-built", "1");
  var e = EV[(location.hash.match(/[?&]e=([^&]+)/) || [])[1]];
  if (!e) return;
  if (d.getAttribute("data-deep") === "narr") {
    var box = d.querySelector("#v7-map"); if (box) box.innerHTML = narrMap(box.getAttribute("data-key"));
  } else if (d.getAttribute("data-deep") === "echo") d.insertAdjacentHTML("beforeend", v3echo(e));
  else d.insertAdjacentHTML("beforeend", olayReview(e));
}, true);

function olayHeadlines(e) {
  var arts = e.a.map(function (i) { return ART[i]; });
  return '<section class="sec"><div class="xsec-h"><h2>Bütün başlıklar</h2></div>' +
    '<div class="xtabs" id="atabs">' + [["all", "Hepsi"], ["left", "Sol"], ["mid", "Merkez"], ["right", "Sağ"], ["none", "Yerleşimsiz"]].map(function (t) {
      var n = t[0] === "all" ? arts.length : arts.filter(function (a) { return sideOf(a.s) === t[0]; }).length;
      return '<button class="xtab' + (t[0] === ARTSIDE ? " on" : "") + '" data-as="' + t[0] + '"' + (n ? "" : " disabled") + ">" + t[1] + '&nbsp;<span class="num">' + orN(n) + "</span></button>";
    }).join("") + '<select id="asort" aria-label="Sırala" style="margin-left:auto"><option value="lean">Yerleşime göre (sol → sağ)</option>' +
    '<option value="time">Zamana göre</option><option value="load">Yüklü dile göre</option></select></div>' +
    '<p class="xsmall">' + glossTerms("Başlıkların altındaki etiketlerde sayı, 100 üzerinden yüklü dil puanıdır (en düşük " + runScore("", []) + "). Etiketin adı puan aralığını anlatır, haberin kaynağını değil; “spot” ayrıca puanlanır.") + "</p>" +
    ledeButton5(e.x.w, "Spotları göster") + '<div id="alist"></div>' + fixLink("olay", e.i, e.t) + "</section>";
}

/* AI review of an event in two groups: Medyanın oyunları (what the text does) first, then behavioural
   biases. Rule-based scorer hits are listed beside the AI findings and never added to them. */
function olayGroups(e, x, m) {
  if (x === undefined) { x = bg7ev(e.i); m = bgm7ev(e.i); }
  var pack = function (ev) { return ev ? { status: ev.status, findings: ev.status === "review_complete" ? rev7Sorted(ev) : [] } : null; };
  return findingGroups(pack(x), pack(m));
}
function olayReview(e) {
  var x = bg7ev(e.i), m = bgm7ev(e.i), groups = olayGroups(e, x, m);
  if (!groups.length) return "";
  var rules = mediaRuleCounts(e.a.map(function (i) { return ART[i]; }).filter(Boolean));
  return groups.map(function (g) {
    var media = g.group === "Medyanın oyunları", src = media ? m : x, h = "";
    if (g.state === "incelenemedi") h += '<p class="rv-line">AI incelemesi: incelenemedi. Bu olay için medya teknikleri henüz AI tarafından incelenmedi; bu, teknik bulunmadığı anlamına gelmez.</p>';
    else {
      var n = g.findings.length;
      h += '<h4 class="v7-grp-h">AI incelemesi</h4>' + (n ? '<p class="rv-line">' + n + " bulgu.</p>" : "") +
        '<div class="ai-grid one">' + g.findings.map(function (f) { return aiCard({ x: src, f: f }, media, false); }).join("") + "</div>";
    }
    if (media && rules.length) h += '<h4 class="v7-grp-h">Kural tabanlı ölçüm</h4><p class="rv-line">Başlıklarda kural tabanlı puanlayıcının işaretlediği teknikler (AI bulgularıyla toplanmaz): ' +
      rules.map(function (r) { return esc(r.tr) + " " + r.n + " başlıkta"; }).join(" · ") + ".</p>";
    if (media) h += '<p class="xsmall">Bu bulgular metnin ne yaptığını tanımlar; niyet hakkında bir şey söylemez.</p>';
    return '<div class="v7-grp" data-grp="' + (media ? "medya" : "davranis") + '">' + yzBlock(h, g.group) + "</div>";
  }).join("");
}

/* AA's headline against each other outlet's first headline on the story; outlets left to right by placement. */
function olayAA(e) {
  var r = aaCompare(e.a.map(function (i) { return ART[i]; }).filter(Boolean));
  if (!r || !(r.same.length + r.changed.length)) return "";
  var ld = function (a) { return SRC[a.s] && SRC[a.s].lean != null ? SRC[a.s].lean : 999; };
  var ch = r.changed.sort(function (x, y) { return ld(x) - ld(y); });
  return '<section class="sec v7-aa"><h2>AA başlığıyla karşılaştırma</h2><p>Anadolu Ajansı: <b>' + esc(r.aa.t) + "</b></p>" +
    (r.same.length ? "<p>" + r.same.length + " kurum aynı başlığı attı: " + r.same.map(function (a) { return srcA(a.s); }).join(", ") + ".</p>" : "") +
    (ch.length ? '<h3 class="v7-grp-h">' + ch.length + " kurum farklı başlık attı</h3>" + ch.slice(0, 8).map(function (a) {
      return '<p class="rv-line"><b>' + srcA(a.s) + "</b>: " + markText(a.t, compareHeads(r.aa, a).markB) + "</p>"; }).join("") +
      '<p class="xsmall">' + (ch.length > 8 ? "Ve " + (ch.length - 8) + " kurum daha. " : "") + "İşaretli kelimeler AA'nın başlığında yok. Aynı başlık kopyalama demek değildir; kurum AA'dan önce de yayımlamış olabilir.</p>" : "") + "</section>";
}
/* "Kelime seçimi": words only one bloc's outlets used in the story, and the wording marks on each outlet's first headline (see headTags). */
var TAG_TR = { "death:agentless": "fail belirsiz", "death:agent_named": "fail belli", "death:sacred": "anma dili", evidential: "duyuma dayalı",
  "quote:own": "kendi tırnağı", "quote:reported": "aktarılan tırnak", attributed: "kaynak belirtilmiş" };
function olayWording(e) {
  var first = {}, firsts = [];
  e.a.forEach(function (i) { var a = ART[i]; if (a && !first[a.s] && !isKurmanji(a.t)) { first[a.s] = 1; firsts.push(a); } });
  var sw = sideWords(firsts.map(function (a) { return { b: bloc(a.s), toks: htoks(a.t).filter(function (t) { return t.content; }) }; }), 6);
  var marked = firsts.map(function (a) { return { a: a, tags: headTags(a.t).filter(function (t) { return TAG_TR[t]; }) }; }).filter(function (x) { return x.tags.length; });
  if (!(sw && (sw.left.length || sw.right.length)) && !marked.length) return "";
  var ws = function (side, label) { return sw && sw[side].length ? "<p><b>" + label + "</b> kurumların yalnızca kendi başlıklarında geçen: " + sw[side].map(esc).join(", ") + ".</p>" : ""; };
  return '<section class="sec v7-wording"><h2>Kelime seçimi</h2>' + ws("left", "Sol") + ws("right", "Sağ") +
    (marked.length ? '<h3 class="v7-grp-h">Her kurumun ilk başlığındaki söz işaretleri</h3>' + marked.slice(0, 12).map(function (x) {
      return '<p class="rv-line"><b>' + srcA(x.a.s) + "</b>: " + esc(x.a.t) + " " + x.tags.map(function (t) { return '<span class="v7-wtag">' + TAG_TR[t] + "</span>"; }).join(" ") + "</p>"; }).join("") : "") +
    '<p class="xsmall">Kelimeler her kurumun bu olaydaki ilk başlığından alınır; bir kelimenin geçmesi niyet göstermez. İşaretler: “fail belirsiz” ölümde kimin yaptığı yazılmamış, “fail belli” yazılmış; “anma dili” şehit, vefat gibi sözler; “duyuma dayalı” iddia, “göre” gibi aktarım kalıpları; “kendi tırnağı” kaynağı belirtilmeden tırnağa alınan söz; “aktarılan tırnak” konuşana verilen söz; “kaynak belirtilmiş” başlıkta bir konuşan ya da kaynak var.</p></section>';
}
/* Each outlet's first headline with a real publication time, oldest first; .untimed: outlets with only batch times. */
function batchTot() { return wholeTotal("batch", function () { return batchMinutes(D.A); }); }
function timedFirsts(e) {
  var B = batchTot(), seen = {}, all = {}, out = [];
  e.a.map(function (i) { return ART[i]; }).filter(Boolean).sort(function (a, b) { return a.d.localeCompare(b.d); }).forEach(function (a) {
    all[a.s] = 1;
    if (!seen[a.s] && !(B[a.s] && B[a.s][a.d.slice(11, 16)])) { seen[a.s] = 1; out.push(a); }
  });
  out.untimed = Object.keys(all).filter(function (s) { return !seen[s]; });
  return out;
}
function olayTiming(e) {
  var arts = e.a.map(function (i) { return ART[i]; }).sort(function (a, b) { return a.d.localeCompare(b.d); });
  var first = {}, firsts = [];
  arts.forEach(function (a) { if (!first[a.s]) { first[a.s] = a; firsts.push(a); } });
  var h = "", tf = timedFirsts(e);
  if (tf.length) {
    var t0 = Date.parse(tf[0].d + ":00Z"), lags = tf.slice(1).map(function (a) { return Math.round((Date.parse(a.d + ":00Z") - t0) / 60000); });
    h += "<p>İlk başlığı <b>" + srcA(tf[0].s) + "</b> verdi (" + fmtDT(tf[0].d) + ")" +
      (lags.length ? "; diğer kurumların ilk başlığı medyan " + dur5(median5(lags)) + " sonra geldi." : ".") + "</p>";
  }
  if (tf.untimed.length) h += '<p class="xsmall">Yayın saati toplu görünen (her gün aynı dakikaya yığılan) ' + tf.untimed.length + " kurum sıralamaya alınmadı: " +
    tf.untimed.map(srcA).join(", ") + ".</p>";
  var gap = firsts.filter(function (a) { return a.lv != null && a.v - a.lv >= 15; }).sort(function (a, b) { return (b.v - b.lv) - (a.v - a.lv); })[0];
  if (gap) h += "<p>Başlığı spotundan en çok yüklü kurum: <b>" + srcA(gap.s) + "</b> (" + (gap.v - gap.lv) + " puan fark).</p>";
  /* An outlet that reported the event again: its first and latest headline, words only in each one marked. */
  var reps = [];
  firsts.forEach(function (f) {
    var mine = arts.filter(function (a) { return a.s === f.s; }), last = mine[mine.length - 1];
    if (last.t !== f.t) reps.push({ a: f, b: last, gap: Math.round((Date.parse(last.d + ":00Z") - Date.parse(f.d + ":00Z")) / 60000) });
  });
  if (reps.length) h += '<h3 class="v7-grp-h">Aynı kurumun sonraki başlığı</h3>' + reps.sort(function (x, y) { return y.gap - x.gap; }).slice(0, 8).map(function (r) {
    var c = compareHeads(r.a, r.b);
    return '<p class="rv-line"><b>' + srcA(r.a.s) + "</b>: " + markText(r.a.t, c.markA) + " (" + fmtDT(r.a.d) + ") → " + markText(r.b.t, c.markB) +
      " (" + dur5(r.gap) + " sonra; yüklü dil " + r.a.v + " → " + r.b.v + ")</p>";
  }).join("") + '<p class="xsmall">' + (reps.length > 8 ? "Ve " + (reps.length - 8) + " kurum daha. " : "") + "İşaretli kelimeler yalnızca o başlıkta geçiyor.</p>";
  var loose = noneKey(tf.map(function (a) { return a.s; }));
  if (tf.length >= 3) h += '<div class="v7-scroll g6-spread">' + g6Box("spread", e.i, "Kurumların bu olaydaki ilk başlıklarının zaman sırası") + "</div>" +
    legendHTML([{ c: "var(--left)", t: "sola yerleşik" }, { c: "var(--mid)", t: "merkez" }, { c: "var(--right)", t: "sağa yerleşik" }].concat(loose), "Yayılım") +
    '<p class="v7-note">Soldan sağa: ilk başlıktan sonra geçen süre (karekök ölçek, ilk saatler geniş). Yukarıdan aşağıya: kurumun yerleşimi, sol üstte' + (loose.length ? "; yerleşimsiz kurumlar ortada durur" : "") + '. Her düğüm kurumun bu olaydaki ilk başlığıdır.</p>';
  return h ? '<section class="sec v7-time"><h2>Kim önce verdi</h2>' + h + "</section>" : "";
}

function olayOutlets(e) {
  var ss = e.s.slice().sort(function (x, y) { return (SRC[x] && SRC[x].lean != null ? SRC[x].lean : 999) - (SRC[y] && SRC[y].lean != null ? SRC[y].lean : 999); });
  return '<section class="sec v7-outsec"><h2>Veren kurumlar</h2><p class="v7-outlets">' + ss.map(function (s) {
    return '<a class="lnk" href="#/kurum?s=' + s + '"><i class="v7-ld ' + bloc(s) + '"></i>' + esc(srcName(s)) + "</a>";
  }).join(" ") + "</p></section>";
}

/* Active outlets that usually cover this event's topic but are not among its outlets. */
function olaySilence(e) {
  if (v3isIlanEvent(e)) return "";
  var r = silentOutlets(orEvents(), e, ACT5);
  if (!r.length) return "";
  return '<section class="sec v7-silence"><h2>Kimler vermedi</h2><p class="v7-outlets">' + r.map(function (x) {
    return '<a class="lnk" href="#/kurum?s=' + x.s + '"><i class="v7-ld ' + bloc(x.s) + '"></i>' + esc(srcName(x.s)) + "</a> (" + orPc(x.share) + ")";
  }).join(", ") + '</p><p class="xsmall">Aynı konudaki ' + orN(r[0].n) + " olayın en az yarısını veren kurumlar; parantezde o olaylardaki payı. " +
    "Kurum bu olayı, olaya bağlayamadığımız bir başlıkla ya da okumadığımız kaynaklarda vermiş olabilir.</p></section>";
}

/* D.GONE: a retired event id -> the event that now holds most of its headlines, or [its title] when none does (pipeline events.retired). */
function movedEvent(path, q) {
  var to = path === "/olay" && STAGE.got.index && !EV[q.e] && (D.GONE || {})[q.e];
  return typeof to === "string" ? "/olay?e=" + to : null;
}
function pgOlay7(q) {
  var e = EV[q.e], was = !e && (D.GONE || {})[q.e], t = Array.isArray(was) && was[0];
  if (!e) return '<div class="wrap page"><div class="phead"><h1>' + (t ? "Bu olay artık listede yok" : "Olay bulunamadı") + '</h1><p class="lede">' +
    (t ? "“" + esc(t) + "” başlıkları, yeni veriyle yeniden gruplanınca ayrı bir olay oluşturmadı. " +
      '<a class="lnk" href="#/ara?q=' + encodeURIComponent(t) + '">Bu başlığı ara</a> · ' : "") + '<a class="lnk" href="#/olaylar">Olay listesine dön</a></p></div></div>';
  logStory(e.i);
  /* a pair in the address wins; without one the reader's own choice from this visit stays, and the address says so */
  var outs = vsOutlets(e), ok = function (s) { return outs.indexOf(s) >= 0; };
  if (ok(q.a) && ok(q.b) && q.a !== q.b && introPair(e)) SPLITPAIR[e.i] = [q.a, q.b];
  else if (SPLITPAIR[e.i] || q.a || q.b) setRoute(olayRoute(e));
  var nk = NBYEV[e.i], x = bg7ev(e.i), deep = "";
  if (nk && narrOk(nk) && D.N[nk]) deep += olayDeep("narr", "Anlatı ayrıntısı", '<div id="v7-map" data-key="' + esc(nk) + '"></div>');
  if (olayGroups(e, x, bgm7ev(e.i)).length) deep += olayDeep("yz", "AI ne fark etti?", "");
  if (v3on("echoChain") && CM3.eventClusters(D, e).length) deep += olayDeep("echo", "Benzer başlıklar", "");
  return '<div class="wrap page xstory">' + olayHead(e) + splitBlock(e) + olayKisaca(e) + olayHeadlines(e) + olayAA(e) + olayWording(e) + olayTiming(e) + deep + olayOutlets(e) + olaySilence(e) + "</div>";
}

/* Coverage-bar labels: full text, else just the percentage, else none; measured, never clipped. */
function olayFitBar() {
  var fit = function () {
    [].forEach.call(document.querySelectorAll(".xbar.big i"), function (i) {
      var sp = i.querySelector("span"); if (!sp) return;
      var full = sp.getAttribute("data-full") || sp.textContent; sp.setAttribute("data-full", full);
      var pct = full.slice(full.indexOf("%"));
      sp.style.display = ""; sp.textContent = full;
      if (sp.offsetWidth > i.clientWidth) sp.textContent = pct;
      if (sp.offsetWidth > i.clientWidth) sp.style.display = "none";
    });
  };
  fit();
  if (!olayFitBar.on) { olayFitBar.on = 1; window.addEventListener("resize", function () { if (document.querySelector(".xbar.big")) fit(); }); }
}
