/* Staged data (ADR 0005). The page opens on start.bin; the other files arrive when a page needs them (pipeline/capraz_pipeline/stage.cjs
   writes them). Reading something that has not arrived throws a StageMiss that names its files; stageDo loads them and draws again,
   so a number counted from half the data is never shown. */
var ART = {}, EV = {}; /* id -> headline, id -> event: what has arrived so far */
var STAGE = { got: {}, turn: 0, late: {}, files: {} };
function StageMiss(need) { this.need = need; this.message = "Çapraz Manşet: veri henüz yüklenmedi: " + need.slice(0, 3).join(", "); }
StageMiss.prototype = Object.create(Error.prototype);
function stageNames(re) { return Object.keys(STAGE.files).filter(function (n) { return re.test(n); }); }
function stageAll() { return stageNames(/^[wr]-/); }
function stageLeft(names) { return names.filter(function (n) { return !STAGE.got[n]; }); }
function stageSize(names) { return window.cmSize(names.reduce(function (t, n) { return t + STAGE.files[n][1]; }, 0)); }
/* A total that needs every headline: computed by the build (stageBuild), read here. */
function wholeTotal(key, fn) {
  if (key in D.T) return D.T[key];
  if (!window.CM_STAGE) throw new StageMiss(["index"]);
  return D.T[key] = fn();
}

/* ---- joining files ---- */
var LIGHT = {}; /* event rows whose week has not arrived */
["a", "rep"].forEach(function (k) { Object.defineProperty(LIGHT, k, { get: function () { throw new StageMiss(["index", "w-" + this.x.w]); } }); });
function stageLock(k, names) { Object.defineProperty(D, k, { configurable: true, get: function () { throw new StageMiss(names()); } }); }
function stageOpen(k, v) { Object.defineProperty(D, k, { configurable: true, enumerable: true, writable: true, value: v }); }
function stageRows(o) {
  var at = o.k.indexOf("i");
  return o.c[at].map(function (id, j) {
    if (EV[id]) return EV[id];
    var e = EV[id] = Object.create(LIGHT); e.x = {};
    o.k.forEach(function (k, n) { if (o.c[n][j] != null) e[k] = o.c[n][j]; });
    o.xk.forEach(function (k, n) { e.x[k] = o.xc[n][j]; });
    return e;
  });
}
function stageMembers(M) {
  M.forEach(function (m) { ["a", "rep"].forEach(function (k, n) { Object.defineProperty(EV[m[0]], k, { value: m[n + 1], enumerable: true, configurable: true }); }); });
}
/* A pack's columns -> headlines in ART. a.q: the week or month whose URL and spot files hold them. */
function stageArts(p, q) {
  var K = D.meta.packs;
  return p.i.map(function (id, j) {
    if (ART[id]) return ART[id];
    var a = ART[id] = { i: id, s: K.sources[p.s[j]], t: p.t[j], d: p.d[j], c: K.cats[p.c[j]], k: p.k[j].map(function (x) { return K.keys[x]; }), v: p.v[j],
      b: K.bands[p.b[j]], p: p.p[j], e: p.e[j] || [], q: q || p.q && p.q[j] };
    if (p.lv[j] != null) a.lv = p.lv[j];
    if (p.nu && p.nu[j]) a.nu = p.nu[j];  /* notice-rule bits for the URL (capraz_pipeline/urlpack.py) */
    if (p.st && p.st[j]) a.st = p.st[j];
    if (STAGE.late[id]) a.u = STAGE.late[id];
    return a;
  });
}
function stageUrls(p) {
  p.i.forEach(function (id, j) { var u = "https://" + p.hosts[p.h[j]] + "/" + p.u[j]; if (ART[id]) ART[id].u = u; else STAGE.late[id] = u; });
  /* links already on the page become real links (hover, copy link, middle-click) */
  [].forEach.call(document.querySelectorAll('a[href^="#/git?a="]'), function (l) { var a = ART[artUrlId(l.getAttribute("href"))]; if (a && a.u) l.setAttribute("href", a.u); });
}
function stageTake(name, o) {
  var kind = name.split("-")[0], q = name.slice(kind.length + 1);
  if (kind === "index") {
    var E = stageRows(o.R);
    Object.keys(o.T).forEach(function (k) { D.T[k] = o.T[k]; });
    Object.keys(o.D).forEach(function (k) { stageOpen(k, o.D[k]); });
    stageArts(o.P); stageUrls(o.U); stageOpen("E", E);
  } else if (kind === "w") { stageMembers(o.M); stageArts(o.P, q); }
  else if (kind === "r") stageArts(o.P, q);
  else if (kind === "wu" || kind === "ru") stageUrls(o);
  else o.i.forEach(function (id, j) { LEDES5.set(id, o.l[j]); });
  STAGE.got[name] = 1;
  if (kind === "index") v3scrub();
  if ((kind === "w" || kind === "r") && !stageLeft(stageAll()).length)
    stageOpen("A", Object.keys(ART).map(function (i) { return ART[i]; }).sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.i < b.i ? -1 : 1; })); /* the archive's order */
}
/* Loads files side by side and joins them, the index before the weeks that belong to its rows. onTick(done, of) after each. */
function stageLoad(names, onTick) {
  var left = stageLeft(names), done = 0;
  var one = function (n, after) {
    return Promise.all([window.cmLoad(n, STAGE.files[n][0]), after]).then(function (r) { if (!STAGE.got[n]) stageTake(n, r[0]); if (onTick) onTick(++done, left.length); });
  };
  var first = left.indexOf("index") < 0 ? null : one("index");
  return Promise.all([first].concat(left.filter(function (n) { return n !== "index"; }).map(function (n) { return one(n, first); })));
}

/* ---- drawing ---- */
/* Runs draw(). If data is missing, box (an element, or a function that finds it) says so, the files load and draw runs again,
   unless the reader has moved on: alive(). */
function stageDo(box, draw, alive) {
  try { return draw(); } catch (err) {
    if (!(err instanceof StageMiss)) throw err;
    var el = typeof box === "function" ? box() : box, need = stageLeft(stageWiden(err.need));
    if (!need.length) throw new Error(err.message + " (dosya geldi, veri yok)"); /* never load in a circle */
    var size = stageSize(need), on = function () { return document.body.contains(el) && (!alive || alive()); };
    el.innerHTML = '<section class="wrap page" data-cm-wait style="padding-top:48px;padding-bottom:48px"><p class="lede" role="status">Veri yükleniyor…</p><p class="xsmall num" data-tick>' + size + "</p></section>";
    stageLoad(need, function (n, of) { var t = on() && el.querySelector("[data-tick]"); if (t) t.textContent = "Yüklenen: " + n + " / " + of + (size && " · " + size); })
      .then(function () { if (on()) stageDo(box, draw, alive); }, function (e) {
        console.error("Çapraz Manşet: veri yüklenemedi", e);
        if (!on()) return;
        el.innerHTML = '<section class="wrap page" data-cm-wait style="padding-top:48px;padding-bottom:48px" role="alert"><p class="lede">' + (e.stale ? "Site bu arada yenilendi." : "Bu bölümün verisine şu anda erişilemiyor.") +
          '</p><button type="button" class="xbtn" data-retry>' + (e.stale ? "Sayfayı yenile" : "Yeniden dene") + "</button></section>";
        el.querySelector("[data-retry]").onclick = function () { if (e.stale) location.reload(); else stageDo(box, draw, alive); };
      });
  }
}
/* An event page needs its own week, the method page its example's. A page that misses any other week goes through many events, so it gets every week at once. */
function stageWiden(need) {
  return /^#\/(olay\?|yontem)/.test(location.hash) || !need.some(function (n) { return /^w-/.test(n); }) ? need : ["index"].concat(stageNames(/^w-/), need.filter(function (n) { return /^r-/.test(n); }));
}
/* What an address needs before it is drawn. A page that needs more than this list says misses it, loads it and draws again. */
function stageFor(path, tab, q) {
  if (path === "/" || path.charAt(0) !== "/" || path !== "/olay" && !secFor(path) && !DETAIL[path]) return [];
  if (path === "/olay") return ["index"].concat(EV[q.e] ? ["w-" + EV[q.e].x.w] : []);
  return ["index"].concat(/^\/(olaylar|konu|ara|benim|yenilikler|yeni82|yontem)$/.test(path) ? [] : stageNames(/^w-/));
}
/* A miss outside drawing (a click on something that needs more data): load it and draw the page again. */
["error", "unhandledrejection"].forEach(function (type) {
  addEventListener(type, function (ev) {
    var err = ev.error || ev.reason, turn = STAGE.turn;
    if (!(err instanceof StageMiss)) return;
    stageLoad(stageWiden(err.need)).then(function () { if (turn === STAGE.turn) route(); }, function (e) { console.error("Çapraz Manşet: veri yüklenemedi", e); });
  });
});

/* ---- links to the stories ---- */
function stageUrlFiles(q) { return ["wu-" + q, "ru-" + q].filter(function (n) { return Object.prototype.hasOwnProperty.call(STAGE.files, n); }); }
/* A headline's URL: from the file its link names (q), else from all of them. null: no such headline. */
function stageUrlOf(id, q) {
  var get = function () { return ART[id] && ART[id].u || STAGE.late[id] || null; };
  if (get()) return Promise.resolve(get());
  return stageLoad(stageUrlFiles(q)).then(function () { return get() || stageLoad(stageNames(/^[wr]u-/)).then(get); });
}
/* After drawing: the URLs of the headlines on the page, when a few files hold them. A click fetches any other file. */
function stagePrefetch() {
  var qs = {}, ns;
  [].forEach.call(document.querySelectorAll('a[href^="#/git?a="]'), function (l) { qs[artUrlId(l.getAttribute("href"), "b")] = 1; });
  ns = [].concat.apply([], Object.keys(qs).map(stageUrlFiles));
  if (ns.length <= 3) stageLoad(ns).catch(function (e) { console.error("Çapraz Manşet: haber bağlantıları yüklenemedi", e); });
  /* the event list too, once the first screen has settled: Olaylar and search then open at once. Quiet on failure: they ask again. */
  if (!(navigator.connection || {}).saveData) setTimeout(function () { if (stageLeft(["index"]).length) stageLoad(["index"]).catch(function () {}); }, 2000);
}

/* ---- the build: stage.cjs runs this file with the whole archive in place ---- */
function isoWeek(day) { /* "2026-W51" */
  var t = new Date(day.slice(0, 10) + "T00:00Z"); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7)); /* the week's Thursday decides its year */
  return t.getUTCFullYear() + "-W" + String(Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)).padStart(2, "0");
}
function stageBuild() {
  v3scrub();
  var home = D.T.home = homeStories(D.E, DAYS[DAYS.length - 1], function (e) { return v3isIlanEvent(e) ? [] : e.s.map(function (s) { return artOf(e, s); }).filter(Boolean); }, bloc);
  home.blind = ["left", "right"].map(function (s) { return orEvents().filter(function (e) { return e.bs === s; }).length; });
  home.days = topByDay(orEvents(), DAYS).map(function (e) { return e && { i: e.i, t: storyLabel(e), s: e.s }; }); /* the strip of days, readable without the index */
  var week = {}; home.top.map(function (t) { return t[0]; }).concat([home.twin, home.say, home.gap].map(function (x) { return x && x.e; })).forEach(function (i) { week[i] = 1; }); /* what the home page shows */
  var X = D.E.map(function (e) { /* what lists and cards say about an event without its headlines */
    var v = evx(e);
    return { w: isoWeek(e.f), sd: storyDay(e), il: v3isIlanEvent(e) ? 1 : 0, sec: v.sec, keys: Object.keys(v.keys), df: diffOf(e) };
  });
  CM3.panel(D); ptMent(); if ((D.ADV || {}).agenda) sharedCounts();
  [keyCounts, fpCounts, topicCells, deviceStats, respectTot, grammarTot, batchTot, corpusExamples, loadedTop, latestNews, exampleEvent, v3gates, panelFlips].forEach(function (f) { f(); });
  var T = D.T, start = {}, index = {}, ids = {}, n = v3N(), add = function (i) { ids[i] = 1; };
  delete n.events; /* read from the rows above */
  Object.keys(T).forEach(function (k) { if (!/^(index|clusters|storedView)$/.test(k)) (/^(STAT|examples|shared|panel:|home)/.test(k) ? start : index)[k] = T[k]; });
  Object.keys(n.byArt).forEach(add);
  [T.loadedTop, T.latestNews].forEach(function (o) { Object.keys(o).forEach(function (s) { o[s].forEach(add); }); });
  (((D.V5 || {}).gap || {}).top || []).forEach(function (g) { if (ART[g.i]) add(g.i); });
  return { X: X, recent: D.E.map(function (e) { return !!week[e.i]; }), start: start, index: index, indexArts: Object.keys(ids),
    startArts: Object.keys(T.examples).map(function (k) { return T.examples[k].i; }) };
}

if (window.CM_STAGE) {
  D.T = {}; STAGE.got.index = 1;
  D.A = [].concat.apply([], D.packs.map(function (p) { return stageArts(p); }));
  D.E.forEach(function (e) { EV[e.i] = e; });
  D.nE = D.E.length;
} else {
  var ST = D.ST; STAGE.files = ST.files; D.T = ST.T; D.nE = ST.nE;
  stageLock("A", function () { return ["index"].concat(stageAll()); });
  ["E"].concat(ST.later).forEach(function (k) { stageLock(k, function () { return ["index"]; }); });
  stageRows(ST.R); stageMembers(ST.M); stageArts(ST.P);  /* the home page's events */
}
D.ART = ART; D.EV = EV;
