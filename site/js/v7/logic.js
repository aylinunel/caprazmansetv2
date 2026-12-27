/* v7 pure logic: no DOM; also require()-able in Node. */
var V7_DIMS = ["frame", "hero", "blame", "cause", "cons", "aff", "sol", "moral", "start"];

function trFold(s) {
  return String(s == null ? "" : s).replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase()
    .replace(/ı/g, "i").replace(/ç/g, "c").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ö/g, "o").replace(/ü/g, "u");
}
/* Search rule: every word of q occurs in the (already folded) text, in any order; accents and case do not matter. */
function matchWords(q) {
  var ws = trFold(q).split(/\s+/).filter(Boolean);
  return function (folded) { return ws.every(function (w) { return folded.indexOf(w) >= 0; }); };
}
/* Search order: 0 every word starts a word of the name, 1 the name holds them all, 2 they need the rest of the text too, -1 no
   match. Name and rest are already folded. rankBy keeps the given order inside each step. */
function searchRank(q) {
  var hit = matchWords(q), starts = trFold(q).split(/\s+/).filter(Boolean).map(function (w) {
    return new RegExp("(^|[^a-z0-9])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); });
  return function (name, rest) {
    if (!hit(name)) return rest && hit(name + " " + rest) ? 2 : -1;
    return starts.every(function (r) { return r.test(name); }) ? 0 : 1;
  };
}
function rankBy(list, rank) {
  var by = [[], [], []];
  list.forEach(function (x) { var r = rank(x); if (r >= 0) by[r].push(x); });
  return by[0].concat(by[1], by[2]);
}
/* Which side a reader's clicked headlines lean to; "few" below DIET_MIN, so a handful of clicks is never called a leaning. */
var DIET_MIN = 10;
function dietLean(left, right) {
  return left + right < DIET_MIN ? "few" : left > right * 1.5 ? "left" : right > left * 1.5 ? "right" : "even";
}
function trCmp(a, b) { return String(a).localeCompare(String(b), "tr"); }

function weekEvents(N, NW, week, ok) {
  var w = (NW || []).filter(function (x) { return x.k === week; })[0];
  if (!w) return [];
  var sc = function (k) { var v = N[k] && N[k].score; return typeof v === "number" ? v : null; };
  return w.keys.filter(function (k) { return ok(k); }).sort(function (a, b) {
    var x = sc(a), y = sc(b);
    if (x === null && y === null) return a < b ? -1 : a > b ? 1 : 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x || (a < b ? -1 : a > b ? 1 : 0);
  });
}

/* The event a week opens on: told most differently (score) by the most outlets (rows). */
function leadEvent(N, keys) {
  var w = function (k) { return (N[k].score || 0) * (N[k].rows || []).length; };
  return keys.reduce(function (a, b) { return w(b) > w(a) ? b : a; });
}

/* Which week to show: an existing week stays selected even when empty (empty:true); unknown/v1 -> latest non-empty. */
function pickWeek(NW, N, ok, wanted) {
  var weeks = (NW || []).filter(function (w) { return w.k !== "v1"; });
  var has = function (w) { return weekEvents(N, NW, w.k, ok).length > 0; };
  var hit = weeks.filter(function (w) { return w.k === wanted; })[0];
  if (hit) return { week: hit.k, empty: !has(hit) };
  var full = weeks.filter(has);
  return full.length ? { week: full[full.length - 1].k, empty: false } : { week: null, empty: true };
}

function narrGroups(rows, dim) {
  var m = {};
  rows.forEach(function (r) {
    var v = String(r[dim] == null ? "" : r[dim]).trim();
    (m[v] = m[v] || []).push(r.s);
  });
  return Object.keys(m).map(function (v) { return { value: v, outlets: m[v] }; }).sort(function (a, b) {
    if ((a.value === "") !== (b.value === "")) return a.value === "" ? 1 : -1;
    return b.outlets.length - a.outlets.length || trCmp(a.value, b.value);
  });
}

function orderOutlets(rows, lean) {
  return rows.map(function (r) { var l = lean(r.s); return { r: r, l: typeof l === "number" ? l : null }; })
    .sort(function (a, b) {
      if (a.l === null && b.l === null) return a.r.s < b.r.s ? -1 : a.r.s > b.r.s ? 1 : 0;
      if (a.l === null) return 1;
      if (b.l === null) return -1;
      return a.l - b.l || (a.r.s < b.r.s ? -1 : a.r.s > b.r.s ? 1 : 0);
    }).map(function (x) { return x.r; });
}

function dimShares(N, keys) {
  var out = {};
  V7_DIMS.forEach(function (d) {
    var n = keys.filter(function (k) { return N[k] && (N[k].focus || []).indexOf(d) >= 0; }).length;
    out[d] = keys.length ? n / keys.length : 0;
  });
  return out;
}

/* One blamed value inside the events where anybody blames it: [headlines that do, headlines], per bloc. */
function blameWithin(N, keys, bloc, value) {
  var out = { keys: [], left: [0, 0], mid: [0, 0], right: [0, 0], none: [0, 0] }, says = function (r) { return String(r.blame == null ? "" : r.blame).trim() === value; };
  keys.forEach(function (k) {
    var rows = (N[k] && N[k].rows) || []; if (!rows.some(says)) return;
    out.keys.push(k);
    rows.forEach(function (r) { var c = out[bloc(r.s)] || out.none; c[1]++; if (says(r)) c[0]++; });
  });
  return out;
}
function blameByBloc(N, keys, bloc) {
  var m = {};
  keys.forEach(function (k) {
    ((N[k] && N[k].rows) || []).forEach(function (r) {
      var v = String(r.blame == null ? "" : r.blame).trim();
      if (!v) return;
      var o = m[v] = m[v] || { value: v, left: 0, mid: 0, right: 0, none: 0 };
      var b = bloc(r.s);
      o[b === "left" || b === "mid" || b === "right" ? b : "none"]++;
    });
  });
  var tot = function (o) { return o.left + o.mid + o.right + o.none; };
  return Object.keys(m).map(function (v) { return m[v]; })
    .sort(function (a, b) { return tot(b) - tot(a) || trCmp(a.value, b.value); });
}

/* ---- Anlatı haritası season aggregates. Empty = "başlıkta yok" (same test as the site's UNSET). */
function anEmpty(v) { v = String(v == null ? "" : v).trim(); return !v || /^(belirtilmiyor|başlıkta yok|yok|—)$/i.test(v); }
function anVal(r, d) { return anEmpty(r[d]) ? "" : String(r[d]).trim(); }

/* Per outlet habits over many events, each against an event-matched expectation: in every event the outlet coded,
   the share of the OTHER outlets doing the same thing (so a heavy diet of one kind of event is not read as a habit).
   skip[d] = {k: events left empty, e: expected, v: variance}; rep[d] = same for the outlet's most-used value (used >= 3 times).
   z = (k - e) / sqrt(v): how far above the matched expectation, in units of its spread (Poisson-binomial). */
function narrHabits(N, keys, dims) {
  dims = dims || V7_DIMS;
  var by = {};
  keys.forEach(function (key) {
    var rows = (N[key] && N[key].rows) || [];
    if (rows.length < 2) return;
    rows.forEach(function (r) { (by[r.s] = by[r.s] || []).push({ r: r, rows: rows }); });
  });
  var z = function (o) { return o.v > 0 ? (o.k - o.e) / Math.sqrt(o.v) : 0; };
  var leaveOut = function (x, test) {
    var m = 0; x.rows.forEach(function (o) { if (o !== x.r && test(o)) m++; });
    return m / (x.rows.length - 1);
  };
  return Object.keys(by).sort().map(function (s) {
    var evs = by[s], skip = {}, rep = {};
    dims.forEach(function (d) {
      var sk = { k: 0, e: 0, v: 0 }, cnt = {};
      evs.forEach(function (x) {
        var p = leaveOut(x, function (o) { return !anVal(o, d); });
        if (!anVal(x.r, d)) sk.k++; else cnt[anVal(x.r, d)] = (cnt[anVal(x.r, d)] || 0) + 1;
        sk.e += p; sk.v += p * (1 - p);
      });
      sk.z = z(sk); skip[d] = sk;
      Object.keys(cnt).filter(function (v) { return cnt[v] >= 3; }).forEach(function (val) {
        var o = { val: val, k: cnt[val], e: 0, v: 0 };
        evs.forEach(function (x) { var p = leaveOut(x, function (y) { return anVal(y, d) === val; }); o.e += p; o.v += p * (1 - p); });
        o.z = z(o);
        if (!rep[d] || o.z > rep[d].z) rep[d] = o;
      });
    });
    return { s: s, n: evs.length, skip: skip, rep: rep };
  });
}

/* Ranked findings: for each outlet with >= minN events, its strongest repeat and its most unusual empty rate (more often empty: "skip",
   more often answered: "fill"), kept when clearly apart from the others in the same events (|z| >= 2 and >= 8 points). Sorted by |z|. */
function narrFindings(habits, minN) {
  minN = minN || 10;
  var out = [];
  habits.forEach(function (h) {
    if (h.n < minN) return;
    ["rep", "skip"].forEach(function (kind) {
      var best = null;
      Object.keys(h[kind]).forEach(function (d) { var o = h[kind][d]; if (!best || (kind === "rep" ? o.z > best.o.z : Math.abs(o.z) > Math.abs(best.o.z))) best = { d: d, o: o }; });
      if (!best || (kind === "rep" ? best.o.z : Math.abs(best.o.z)) < 2 || Math.abs(best.o.k - best.o.e) / h.n < .08) return;
      var k = kind === "rep" ? "rep" : best.o.z > 0 ? "skip" : "fill";
      out.push({ s: h.s, kind: k, d: best.d, val: best.o.val || "", n: h.n, k: best.o.k, e: best.o.e, z: best.o.z });
    });
  });
  return out.sort(function (a, b) { return Math.abs(b.z) - Math.abs(a.z) || trCmp(a.s, b.s); });
}

/* Behind one finding: does this row count towards it, how often per week, and which headlines show it. */
function narrHit(f, r) { var v = anVal(r, f.d); return f.kind === "rep" ? v === f.val : f.kind === "fill" ? !!v : !v; }
/* -> [[week label, events where the finding holds, events the outlet covered]]; the totals equal the finding's own counts. */
function findingWeeks(N, weeks, f) {
  return weeks.map(function (w) {
    var k = 0, n = 0;
    w.keys.forEach(function (key) {
      var rows = (N[key] && N[key].rows) || [];
      if (rows.length > 1) rows.forEach(function (r) { if (r.s === f.s) { n++; if (narrHit(f, r)) k++; } });
    });
    return [w.l, k, n];
  });
}
/* Examples put one headline beside a named outlet, so events about accusations, arrests or somebody's health are never picked as one. */
var AN_SENSITIVE = /gözalt|tutuk|soruştur|şüpheli|adliye|adli kontrol|kayy[uı]m|savcı|iddianame|mahkeme|yargılan|hapis|cezaevi|cinayet|öldürül|katil|taciz|istismar|tecavüz|intihar|operasyon|casus|suçla|terör|propaganda|uyuşturucu|dolandır|rüşvet|yolsuz|kara para|entübe|hastaneye kaldır/;
function anLow(s) { return String(s || "").toLocaleLowerCase("tr"); }
/* "Van'da …" beside "Kütahya'da …": the headline belongs to another event. */
function anPlaces(s) { return (anLow(s).match(/[a-zçğıöşüâîû]+(?=['’]n?[dt][ae](?![a-zçğıöşü]))/g) || []); }
function anSamePlace(a, b) { var x = anPlaces(a), y = anPlaces(b); return !x.length || !y.length || x.some(function (p) { return y.indexOf(p) >= 0; }); }
/* Up to `max` examples of a finding, least shared choice first: the outlet's headline and another outlet's headline from the same event
   that does not fit the finding (over 130 characters it is a search-engine list, not a headline). title(key) = the event's name, "" when it has none. */
function findingEvidence(N, weeks, f, title, max) {
  var out = [];
  weeks.forEach(function (w) {
    w.keys.forEach(function (key) {
      var n = N[key] || {}, rows = n.rows || [], t = title(key);
      var ok = function (hl) { return hl && hl.length <= 130 && !AN_SENSITIVE.test(anLow(hl)) && anSamePlace(hl, t); };
      if (rows.length < 2 || !t || AN_SENSITIVE.test(anLow(t))) return;
      var r = rows.filter(function (x) { return x.s === f.s && narrHit(f, x) && ok(x.hl); })[0]; if (!r) return;
      var oth = rows.filter(function (x) { return x !== r; }), c = {};
      var vs = oth.filter(function (x) { return x.s !== f.s && !narrHit(f, x) && ok(x.hl) && anLow(x.hl) !== anLow(r.hl); })[0]; if (!vs) return;
      oth.forEach(function (x) { var v = anVal(x, f.d); c[v] = (c[v] || 0) + 1; });
      out.push({ key: key, week: w.l, ai: n.status === "agent_coded", hl: r.hl, val: anVal(r, f.d), vs: { s: vs.s, hl: vs.hl, val: anVal(vs, f.d) }, others: oth.length,
        same: oth.filter(function (x) { return narrHit(f, x); }).length / oth.length,
        top: Object.keys(c).sort(function (a, b) { return c[b] - c[a] || trCmp(a, b); }).map(function (v) { return [v, c[v]]; }) });
    });
  });
  return out.sort(function (a, b) { return a.same - b.same || b.others - a.others || trCmp(a.key, b.key); }).slice(0, max || 3);
}

/* Week x side counts for one dimension: the `top` most-used values over all weeks (plus "" for empty when withEmpty).
   -> {vals, weeks: [{k, l, coded, side: {left|mid|right|none: {n: rows, c: {val: count}}}}]} */
function narrTimeline(N, weeks, dim, top, bloc, withEmpty) {
  var tot = {};
  weeks.forEach(function (w) { w.keys.forEach(function (k) { ((N[k] && N[k].rows) || []).forEach(function (r) { var v = anVal(r, dim); if (v) tot[v] = (tot[v] || 0) + 1; }); }); });
  var vals = Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a] || trCmp(a, b); }).slice(0, top);
  if (withEmpty) vals.push("");
  return { vals: vals, weeks: weeks.map(function (w) {
    var side = {};
    ["left", "mid", "right", "none"].forEach(function (b) { side[b] = { n: 0, c: {} }; });
    w.keys.forEach(function (k) {
      ((N[k] && N[k].rows) || []).forEach(function (r) {
        var b = side[bloc(r.s)] || side.none, v = anVal(r, dim);
        b.n++; if (vals.indexOf(v) >= 0) b.c[v] = (b.c[v] || 0) + 1;
      });
    });
    return { k: w.k, l: w.l, coded: w.coded, side: side };
  }) };
}

/* Values of one dimension in one event: shared (>= 2 outlets) values get a colour slot by size; singletons and empties none.
   -> {val: {n, slot}} and per outlet the number of dimensions where it stands alone. */
function narrMatrix(rows, dims) {
  var cnt = {}, alone = {};
  dims.forEach(function (d) {
    var c = cnt[d] = {};
    rows.forEach(function (r) { var v = anVal(r, d); if (v) c[v] = (c[v] || 0) + 1; });
  });
  var slot = {};
  dims.forEach(function (d) {
    slot[d] = {};
    Object.keys(cnt[d]).filter(function (v) { return cnt[d][v] > 1; }).sort(function (a, b) { return cnt[d][b] - cnt[d][a] || trCmp(a, b); })
      .forEach(function (v, i) { slot[d][v] = i; });
  });
  rows.forEach(function (r) { alone[r.s] = dims.filter(function (d) { var v = anVal(r, d); return v && cnt[d][v] === 1; }).length; });
  return { cnt: cnt, slot: slot, alone: alone };
}

function firstSentence(t) { t = String(t || "").trim(); var i = t.indexOf(". "); return i < 0 ? t : t.slice(0, i + 1); }

function yzText(f, review) {
  if (review && review.status === "rejected") return null;
  if (review && review.status === "corrected") return { noticed: review.note || "", why: "", editor: true };
  if (f.explain) return { noticed: f.explain.noticed, means: f.explain.means || "", why: f.explain.why, editor: false };
  var pick = function (list, role) { return (list || []).filter(function (x) { return x.role === role; })[0]; };
  var adv = pick(f.mechanisms, "advocate"), sk = pick(f.alternatives, "skeptic");
  return { noticed: firstSentence(adv && adv.text), why: firstSentence((sk || adv || {}).text), editor: false };
}

function ilanSearch(items, q) {
  q = q || {};
  var t = q.text ? trFold(q.text) : "";
  return items.filter(function (i) {
    return (!t || trFold(i.t).indexOf(t) >= 0) && (!q.family || i.family === q.family) && (!q.src || i.s === q.src) &&
      (!q.from || i.d >= q.from) && (!q.to || i.d <= q.to);
  }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; });
}

/* Yöntem anchors: new ids pass through; the numeric ones other pages used before 7.0 map onto them. */
var YONTEM_OLD = { "2": "veri", "3": "olay", "4": "dil", "5": "olay", "6": "anlati", "7": "dil", "8": "veri", "9": "sinir", "10": "veri",
  "11": "yz", "12": "yzicerik", "v5": "veri", "kutuphane": "kavramlar" };
function yontemAnchor(s) {
  s = s == null ? "" : String(s);
  return Object.prototype.hasOwnProperty.call(YONTEM_OLD, s) ? YONTEM_OLD[s] : s;
}

var NAV_SUB = { "/olaylar": "Bütün olaylar, haritalar ve ilanlar", "/gundem": "Kim neyi, ne zaman veriyor", "/anlatim": "Aynı olay, farklı sözcükler",
  "/siyaset": "Partiler ve belediyeler", "/kurumlar": "Kim yazıyor, kim güveniyor", "/yontem": "Yöntem, sözlük ve sınırlar" };
/* Outlet page "Kısaca": up to three plain sentences. o = {name, events, total, mean, blocMean, placed, nb: [name, ...]}. */
var KU_ONES = ["ı", "i", "si", "ü", "ü", "i", "sı", "si", "i", "u"];
var KU_TENS = { 0: "ı", 10: "u", 20: "si", 30: "u", 40: "ı", 50: "si", 60: "ı", 70: "i", 80: "i", 90: "ı" };
/* "%12" + possessive as Turkish reads the number: 12 → "’si", 20 → "’si", 30 → "’u", 100 → "’ü". */
function kuPoss(n) {
  if (n === 100) return "’ü";
  if (n % 10) return "’" + KU_ONES[n % 10];
  return "’" + KU_TENS[n];
}
/* Dative after an outlet name: "Birgün’e", "Takvim’e", "Sabah’a", "Sözcü’ye", "Star’a"; acronyms and trailing digits are read
   as spoken ("NTV’ye", "Halk TV’ye", "TELE1’e"). */
/* Spoken letter names: all end in a vowel except X ("iks"); back vowels (a, ı, o, u) take ’ya, the rest ’ye. */
var KU_LET = { A: "ya", I: "ya", O: "ya", U: "ya", X: "e", Q: "ye", W: "ye" };
var KU_DONE = { 0: "a", 1: "e", 2: "ye", 3: "e", 4: "e", 5: "e", 6: "ya", 7: "ye", 8: "e", 9: "a" };
var KU_DTEN = { 1: "a", 2: "ye", 3: "a", 4: "a", 5: "ye", 6: "a", 7: "e", 8: "e", 9: "a" };
/* The last spoken word of a number decides: 24 "yirmi dört" ’e, 20 "yirmi" ’ye, 10 "on" ’a, 100 "yüz" ’e, 1000 "bin" ’e. */
function kuNumDat(n) {
  if (n === 0) return "’a";
  if (n % 10) return "’" + KU_DONE[n % 10];
  if (n % 100) return "’" + KU_DTEN[(n % 100) / 10];
  return "’e";
}
function kuDat(name) {
  var w = String(name).trim().split(/\s+/).pop(), num = w.match(/[0-9]+$/);
  if (num) return kuNumDat(parseInt(num[0], 10));
  if (/^[A-ZÇĞİÖŞÜQWX]{2,}$/.test(w)) return "’" + (KU_LET[w.charAt(w.length - 1)] || "ye");
  var low = w.toLocaleLowerCase("tr"), v = (low.match(/[aıoueiöü]/g) || ["e"]).pop();
  return "’" + (/[aıoueiöü]$/.test(low) ? "y" : "") + (/[aıou]/.test(v) ? "a" : "e");
}
function outletKisaca(o) {
  var out = [], n = o.total > 0 ? Math.round(100 * o.events / o.total) : 0;
  out.push(o.name + " bu dönemde " + (!o.events ? "hiçbir olayda yer almadı." : o.events.toLocaleString("tr") + " olayı verdi (olayların " + (n ? "%" + n + kuPoss(n) : "%1’inden azı") + ")."));
  if (o.placed && typeof o.mean === "number" && typeof o.blocMean === "number" && isFinite(o.mean) && isFinite(o.blocMean)) {
    var d = o.mean - o.blocMean;
    out.push(Math.abs(d) <= 1 + 1e-9 ? "Başlıkları kendi bloğunun ortalamasına yakın." :
      d > 0 ? "Başlıkları kendi bloğunun ortalamasından biraz daha yüklü." : "Başlıkları kendi bloğunun ortalamasından daha sakin.");
  }
  var nb = o.nb || [];
  if (nb.length) out.push("Gündemi en çok " + nb.slice(0, 2).map(function (x, i, a) { return x + (i === a.length - 1 ? kuDat(x) : ""); }).join(" ve ") + " benziyor.");
  return out;
}

/* The outlet's 5 most recent events (>= 5 outlets) where its headline load and an opposite-bloc outlet's load differ most.
   opt.load(e, s) -> number|null, opt.bloc(s) -> "left"|"mid"|"right"|"none", opt.min = least load difference to list (default 0). Mid outlets compare with either side. */
function recentSplits(events, s, opt) {
  var mine = opt.bloc(s), out = [];
  var cand = events.filter(function (e) { return e.s.indexOf(s) >= 0 && e.s.length >= 5 && e.f; })
    .sort(function (a, b) { return a.f < b.f ? 1 : a.f > b.f ? -1 : 0; });
  for (var i = 0; i < cand.length && out.length < 5; i++) {
    var e = cand[i], v = opt.load(e, s), best = null, bd = -1;
    if (v == null) continue;
    e.s.forEach(function (x) {
      var b = opt.bloc(x), w = opt.load(e, x);
      if (x === s || w == null || (b !== "left" && b !== "right") || b === mine) return;
      if (Math.abs(v - w) > bd) { bd = Math.abs(v - w); best = x; }
    });
    if (best && bd >= (opt.min || 0)) out.push({ e: e, other: best });
  }
  return out;
}

/* The words an event card marks as the difference between two outlets: words of one headline whose root is missing from the other,
   without those most of the event's outlets use (opt.common), those in more than MARK_MAX of all headlines (opt.share) and MARK_WEAK.
   Loaded words (opt.loaded) first, then the rarest; at most two, often none. The same rule for both sides. t: a htoks() token. */
var MARK_MAX = .005;
var MARK_WEAK = new RegExp("^(" + [
  "başkan|bakan(?!s)|vali(?!z)|müdür|sekreter|vekil|milletvekil|yardımcı|sözcüsü|üye(si|leri)?$|genel$|içişleri|dışişleri", /* titles and offices */
  "edil|edin|ediy|edec|edebil|ede(n|r|rek)$|etm|etti|ol(ac|an$|ab|du|m[au]|un|uy|ur$|uş)|yap(a[cn]|ar$|ıl(d|ac|an(lar)?$|ı|m)|ıy|ma|tı(?!r))|ver(d|e[cn]|il(d|en$|ec|iy|m)|iy|m)|al(ın(d|a|ı|m)|an$|dı|ıyor|mış)|bul(du|un)", /* helper and light verbs */
  "getir|geti|geç(ir|ti|en$)|gel(d|ec|en(ler)?$|iy|m)|gi(tt|de|di)|gir(d|e[cn]|i[ly])|kal(dı$|an$|ac|ıy)|çık(t|a[cn]|ıy|arıl|ardı)|çek(t|en$|i[ly])|başl|bitt|bitiy|erdi$|sür(ü[yn]|dü|ec|en$)|söyle[dny]|konuştu|dedi$|diyo|diyer|bekle[nd]|belirlen|gerçekleş|göster(d|i[ly])|düzenlen|devam",
  "dahil|yönelik|ilgili|ilişkin|hakkında|karşı(sında|sına)?$|ardından|nedeniyle|neden|dolayı|üzer|sonra(sı|ki|dan)?$|önce(si|ki|den)?$|sırasında|ara(sı|ların|ya$)|rağmen|birlikte|tam$|hiç|bazı|böyle|şöyle|yine|yeniden|tekrar|artık|h[aâ]l[aâ]$|şimdi|neler|nere|hangi|kim(ler|in|e)?$|farklı|önemli|güncel|haber(i|ler|leri)?$|detay|gözler$|herkes|başka$|beri$|şey(i|e|ler|leri)?$|yakın$|son(uc|uç)|son$|sona$|yeni$|eski$", /* function and filler words */
  "bugün|dün$|yarın$|gün(ü|de|lü|lük|ler)|yıl(ı|lı|da)|saat|yaklaşık|sayı(da|sı)|dört$|beş$|altı$|yedi$|sekiz|dokuz|yüz(de)?$|bin(lerce|i)?$|mily(on|ar)(l[ıu]k|larca)?$|ikinci|üçüncü" /* time and number */
].join("|") + ")");
function tellingWords(mine, other, opt) {
  var seen = {};
  other.forEach(function (t) { if (t.content) seen[t.stem] = 1; });
  return mine.filter(function (t) {
    if (!t.content || seen[t.stem]) return false;
    seen[t.stem] = 1;
    return !opt.common[t.stem] && !MARK_WEAK.test(t.norm) && opt.share(t.stem) <= MARK_MAX;
  }).map(function (t) { return { w: t.core, l: opt.loaded(t) ? 1 : 0, f: opt.share(t.stem) }; })
    .sort(function (x, y) { return y.l - x.l || x.f - y.f; }).slice(0, 2).map(function (x) { return x.w; });
}

/* Service pages (when is the match, how to apply, who is hiring, what does gold cost): kept off the home page only. A headline is one when it asks such a
   question or names such a page. An event is one when half of its outlets' headlines are, or a third and the title the reader would see. */
var SERVICE_ASK = /ne zaman|saat kaçta|hangi (kanal|gün|tarih)|nereden izle|nasıl (yapılır|alınır|izlenir|başvurulur|öğrenilir)|ne kadar|kaç (tl|lira|para|gün)|(belli oldu|açıklandı|yattı|tatil) m[ıi]/;
var SERVICE_PAGE = /canlı izle|muhtemel (ilk )?11|sorgulama ekran|başvuru (sayfa|ekran|şart|form|kılavuz)|(personel|işçi|memur|erbaş|subay) al(ım|acak)/;
function serviceHead(t) { t = String(t || "").toLocaleLowerCase("tr"); return SERVICE_PAGE.test(t) || t.indexOf("?") >= 0 && SERVICE_ASK.test(t); }
function serviceEvent(title, heads) { return heads.filter(serviceHead).length >= heads.length / (serviceHead(title) ? 3 : 2); }

var HOME_HOURS = 12; /* headlines written further apart are not compared */
/* A headline's words without case, punctuation at the edges or suffix marks, for comparing two whole sentences. */
function headWords(t) {
  return String(t || "").toLocaleLowerCase("tr").replace(/’/g, "'").split(/\s+/).map(function (w) { return w.replace(/^[^0-9a-zçğıöşüâîû]+|[^0-9a-zçğıöşüâîû]+$/g, ""); }).filter(Boolean);
}
/* Longest common word sequence of two headlines: its length, and the positions of the other words in each. */
function headDiff(a, b) {
  var A = headWords(a), B = headWords(b), L = A.map(function () { return []; }), i, j, at = function (x, y) { return x < A.length && y < B.length ? L[x][y] : 0; };
  for (i = A.length - 1; i >= 0; i--) for (j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? 1 + at(i + 1, j + 1) : Math.max(at(i + 1, j), at(i, j + 1));
  var only = [[], []]; i = j = 0;
  while (i < A.length || j < B.length) {
    if (i < A.length && j < B.length && A[i] === B[j]) { i++; j++; }
    else if (j >= B.length || i < A.length && at(i + 1, j) >= at(i, j + 1)) only[0].push(i++);
    else only[1].push(j++);
  }
  return { same: at(0, 0), a: only[0], b: only[1], share: A.length + B.length ? 2 * at(0, 0) / (A.length + B.length) : 0 };
}
/* What the home page shows of the 7 days ending lastDay, service pages left out (n counts every event). firsts(e): each outlet's first headline {i,s,t,d,v}; bloc(s): "left"|"mid"|"right"|"none".
   twin   the pair that says almost the same sentence with the largest score gap (one word apart first); without one, the closest sentences. twins: how many such pairs
   say    the event told in the most ways: its headlines grouped by their last two words (Turkish puts the verb last)
   top    the ten most covered events, each with its left-right pair of the largest score gap, or null
   gap    the event outside those with the largest score gap */
function homeStories(events, lastDay, firsts, bloc) {
  var from = new Date(Date.parse(lastDay + "T00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  var week = events.filter(function (e) { var d = (e.f || "").slice(0, 10); return d >= from && d <= lastDay; });
  var rows = week.filter(function (e) { return e.s.length >= 6; }).sort(function (a, b) { return b.s.length - a.s.length || (a.i < b.i ? -1 : 1); })
    .map(function (e) { return { e: e, h: firsts(e) }; }).filter(function (r) { return r.h.length >= 6 && !serviceEvent(r.e.t, r.h.map(function (x) { return x.t; })); });
  var near = function (a, b) { return Math.abs(Date.parse(a.d.slice(0, 16) + "Z") - Date.parse(b.d.slice(0, 16) + "Z")) <= HOME_HOURS * 36e5; };
  var twins = [], close = null, gaps = {};
  rows.forEach(function (r) {
    var L = r.h.filter(function (x) { return bloc(x.s) === "left"; }), R = r.h.filter(function (x) { return bloc(x.s) === "right"; }), best = null, twin = null;
    L.forEach(function (a) { R.forEach(function (b) {
      if (!near(a, b)) return;
      var g = Math.abs(a.v - b.v), p = { e: r.e.i, a: a.i, b: b.i, gap: g };
      if (!best || g > best.gap) best = p;
      if (g < 20) return;
      var d = headDiff(a.t, b.t); p.share = d.share;
      if (!close || d.share > close.share) close = p;
      if (d.same < 5 || d.share < .7) return;
      p.one = d.a.length + d.b.length === 1 ? 1 : 0;
      if (!twin || p.one > twin.one || p.one === twin.one && g > twin.gap) twin = p;
    }); });
    if (best) gaps[r.e.i] = best;
    if (twin) twins.push(twin);
  });
  twins.sort(function (x, y) { return y.one - x.one || y.gap - x.gap; });
  var twin = twins[0] || close, say = null;
  rows.forEach(function (r) {
    if (r.h.length < 12 || twin && r.e.i === twin.e) return;
    var by = {}, out = [], rest = [];
    r.h.forEach(function (x) { var w = headWords(x.t).slice(-2).join(" "); (by[w] = by[w] || []).push(x.i); });
    Object.keys(by).forEach(function (w) { if (by[w].length > 1) out.push([w, by[w]]); else rest.push(by[w][0]); });
    out.sort(function (x, y) { return y[1].length - x[1].length; });
    if (out.length < 3) return;
    var big = out.filter(function (o) { return o[1].length >= 3; }), score = big.length * 100 + r.h.length - rest.length; /* the most endings shared by three or more outlets, then the most outlets sharing one */
    if (!say || score > say.score) say = { e: r.e.i, groups: out, rest: rest, score: score };
  });
  var top = rows.slice(0, 10).map(function (r) { return [r.e.i, gaps[r.e.i] || null]; }), skip = {};
  top.forEach(function (t) { skip[t[0]] = 1; }); if (twin) skip[twin.e] = 1;
  var gap = Object.keys(gaps).filter(function (i) { return !skip[i]; }).map(function (i) { return gaps[i]; }).sort(function (x, y) { return y.gap - x.gap; })[0] || null;
  var byTime = week.slice().sort(function (a, b) { return a.f < b.f ? -1 : a.f > b.f ? 1 : a.i < b.i ? -1 : 1; });
  return { from: from, n: week.length, week: { i: byTime.map(function (e) { return e.i; }), f: byTime.map(function (e) { return e.f; }), n: byTime.map(function (e) { return e.s.length; }) }, twin: twin, twins: twins.length, say: say, top: top, gap: gap };
}
/* Dots of the week chart. Each event wants its own minute (x) on the row of its outlet count (y); where that place is taken it moves to the
   nearest free place, up or down inside its row's band (up[n], down[n] pixels) or sideways. step: one dot and its gap. No dot leaves its own day, lo(k) to hi(k). Rows arrive in time order. */
function weekDots(xs, ns, y, up, down, step, lo, hi) {
  var taken = {};
  return xs.map(function (x0, k) {
    var n = ns[k], best = null, a = Math.floor(up(n) / step), b = Math.floor(down(n) / step);
    for (var j = 0; j <= Math.max(a, b); j++) [j, -j].forEach(function (l, twice) { /* l > 0: above the row */
      if (twice && !j || l > a || -l > b) return;
      var row = taken[n + "," + l] = taken[n + "," + l] || [], free = function (x) { return x >= lo(k) && x <= hi(k) && row.every(function (t) { return Math.abs(t - x) >= step - 1e-6; }); };
      [x0].concat(row.map(function (t) { return t + step; }), row.map(function (t) { return t - step; })).forEach(function (x) {
        var c = Math.abs(x - x0) + Math.abs(l) * step;
        if ((!best || c < best.c) && free(x)) best = { c: c, x: x, l: l, row: row };
      });
    });
    if (!best) return [Math.max(lo(k), Math.min(hi(k), x0)), y(n)]; /* a day with no room left: the dots overlap */
    best.row.push(best.x);
    return [best.x, y(n) - best.l * step];
  });
}
function blameDiffers(narr) {
  var seen = {};
  ((narr && narr.rows) || []).forEach(function (r) { if (r.blame) seen[r.blame] = 1; });
  return Object.keys(seen).length > 1;
}
var KURUM_TABS = { liste: 1, karsilastir: 1, kayit: 1 };
/* The former Örüntüler header (/oruntu?q=) and findings whose page or id changed. A finding's own entry wins over its old page. */
var OLD_PAGE = { genel: "/kurumlar?t=karsilastir", secim: "/gundem?t=kor", dil: "/anlatim?t=yuklu", anlati: "/anlatim?t=sorumlu", hiz: "/gundem?t=once",
  sozcuk: "/anlatim?t=sozcuk", belediye: "/siyaset?t=belediye", yz: "/anlatim?t=teknik" };
var OLD_FIND = { "secim-gundem": "/gundem?t=ortak", "secim-konu": "/gundem?t=ortak", "secim-yz-nerede": "/anlatim?t=teknik", "dil-yapilar": "/anlatim?t=teknik", "dil-uslup": "/anlatim?t=teknik",
  "dil-yz-kavram": "/anlatim?t=teknik", "dil-yz-kural": "/anlatim?t=teknik", "dil-yz-blok": "/anlatim?t=teknik", "hiz-spot": "/anlatim?t=yuklu", "kurum-ortalama": "/anlatim?t=yuklu", "belediye-parti": "/siyaset?t=belediye" };
var OLD_ID = { "dil-yuklu": "kurum-ortalama", "kurum-yapilar": "dil-yapilar", "dil-yz": "dil-yz-kavram", "sozcuk-parti": "belediye-parti" };
function ownVal(o, k) { return Object.prototype.hasOwnProperty.call(o, k) ? o[k] : ""; }
/* page: where it goes when the finding f has no entry of its own */
function movedTo(page, f) {
  f = ownVal(OLD_ID, f) || f;
  return (ownVal(OLD_FIND, f) || page) + (f ? "&f=" + encodeURIComponent(f) : "");
}

/* decodeURIComponent that never throws: a malformed escape ("#/ara?q=100%") stays as typed. */
function safeDecode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
function redirectRoute(path, params) {
  params = params || {};
  if (path.indexOf("/bulgular") === 0) return "/gundem?t=kor";
  if (path === "/yz" && params.k) return "/oruntu?q=yz&g=" + encodeURIComponent(params.g || "medya") + "&k=" + encodeURIComponent(params.k);
  if (path === "/yz") return movedTo("", "dil-yz-kavram");
  if (path === "/oruntu") return params.q !== "yz" ? movedTo(ownVal(OLD_PAGE, params.q) || OLD_PAGE.genel, params.f) : params.k ? null : movedTo(OLD_PAGE.yz, params.f || "dil-yz-kavram");
  if (path.indexOf("/yanlilik") === 0) return params.t === "kutuphane" ? "/yontem?s=kavramlar" : "/anlatim?t=yuklu";
  if (path === "/harita") return "/kurumlar?t=liste&v=harita";
  if (path === "/karsilastir") return "/kurumlar?t=karsilastir";
  if (path === "/ilan") return "/olaylar?t=ilan";
  if (path === "/olaylar") {
    if (params.t === "konular") return "/olaylar?t=liste&f=konu";
    if (params.t === "kapsama") return "/yontem?s=kapsama";
    if (params.t === "kor") return "/gundem?t=kor";
  }
  if (path === "/kurumlar" && params.t !== undefined) {
    if (params.t === "guven") return "/kurumlar?t=kayit";
    if (params.t === "siyaset" || params.t === "partiler") return movedTo("/siyaset?t=" + (params.v === "belediye" ? "belediye" : "parti"), params.f);
    if (!Object.prototype.hasOwnProperty.call(KURUM_TABS, params.t)) return "/kurumlar?t=liste";
  }
  return null;
}

/* Glossary: one plain sentence per term; glossTerms wraps the first occurrence of each term in the text parts of an html string,
   except inside links and buttons (a button there would be invalid). */
var GLOSSARY = {
  "AI hipotezi": "Yapay zekânın öne sürdüğü bir yorumdur; insan tarafından doğrulanmamıştır, kesin bulgu sayılmaz.",
  "kör nokta": "Bir olayı bir taraftaki kurumların, kendi sayılarına göre belirgin biçimde az vermesidir.",
  "yerleşim": "Bir kurumun, elimizdeki kayda göre 0 ile 100 arasındaki siyasi konumudur; bu konumu biz doğrulamadık.",
  "yüklü dil": "Haberin olguyu aktarmakla kalmayıp yargı ya da duygu taşıyan sözcüklerle anlatılmasıdır.",
  "çerçeve": "Bir olayın hangi yönüyle öne çıkarıldığı, yani haberin neyi merkeze koyduğudur.",
  "φ": "İki kurumun aynı olayları ne ölçüde seçtiğini gösteren sayıdır; -1 ile 1 arasında değer alır.",
  "spot": "Haberin başlığının altındaki kısa özet cümlesidir.",
  "kodlama": "Her başlığın hangi çerçeveye ve hangi anlatı unsurlarına girdiğinin tek tek işaretlenmesidir."
};
function glossTerms(html) {
  var seen = {}, inside = false, keys = Object.keys(GLOSSARY).sort(function (a, b) { return b.length - a.length; });
  return String(html == null ? "" : html).split(/(<[^>]*>)/).map(function (part) {
    if (part.charAt(0) === "<") { if (/^<\/?(a|button)\b/i.test(part)) inside = part.charAt(1) !== "/"; return part; }
    if (inside) return part;
    keys.forEach(function (k) {
      if (seen[k]) return;
      var i = part.indexOf(k); if (i < 0) return;
      seen[k] = 1;
      part = part.slice(0, i) + '<button type="button" class="gl" data-gl="' + k + '">' + k + "</button>" + part.slice(i + k.length);
    });
    return part;
  }).join("");
}

/* Headline-number tickets: "<n> <noun>" or "<n>'i tutuklandı", whitelist only (rejects scores, years, ordinals, decimals, ranges, ages). */
var NUM_NOUN = "kisi|supheli|gozalti|tutuklama|il|olu|yarali|kayip";
var NUM_LABEL = { kisi: "kişi", supheli: "şüpheli", gozalti: "gözaltı", tutuklama: "tutuklama", il: "il", olu: "ölü", yarali: "yaralı", kayip: "kayıp", tutuklandi: "tutuklama", "gozaltina alindi": "gözaltı" };
function pNums(text) {
  var re = new RegExp("(?<![\\d,.\\-–])(\\d+)(?:['’][a-z]*)?\\s+(?:(" + NUM_NOUN + ")(?:ler|lar)?(?:de|da|den|dan|e|a|i|in|yi|si|nin)?|(tutuklandi|gozaltina alindi))(?![a-z])", "g");
  var f = trFold(text), out = [], m;
  while ((m = re.exec(f))) out.push({ n: +m[1], label: NUM_LABEL[m[2] || m[3]] });
  return out.length < 2 ? [] : out.slice(0, 3);
}

/* Vertical offsets (px) for dots at xs (0 to 100, on a line W px wide), so dots nearer than gap stack: 0, -gap, +gap, -2·gap … */
function pStack(xs, gap, W) {
  var done = [];
  return xs.map(function (x) {
    for (var i = 0, y; ; i++) {
      y = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * gap;
      if (done.every(function (d) { return d[1] !== y || Math.abs(d[0] - x) * W / 100 >= gap; })) { done.push([x, y]); return y; }
    }
  });
}

/* Split a "differs" sentence into <= 5 panels on ';' outside parentheses; each panel lists the outlets it names. */
function pSplitPoints(text, outlets) {
  var segs = [], depth = 0, cur = "";
  String(text).split("").forEach(function (c) {
    if (c === "(") depth++; else if (c === ")" && depth) depth--;
    if (c === ";" && !depth) { segs.push(cur); cur = ""; } else cur += c;
  });
  segs.push(cur);
  var keys = (outlets || []).map(function (o) {
    return { o: o, re: [o.s, o.name].map(function (k) { return new RegExp("(?<![a-z0-9])" + trFold(k).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![a-z0-9])"); } ) };
  });
  var panels = segs.map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 5).map(function (seg) {
    var f = trFold(seg), hits = [];
    keys.forEach(function (k) {
      var at = k.re.map(function (r) { return f.search(r); }).filter(function (i) { return i >= 0; });
      if (at.length) hits.push([Math.min.apply(null, at), k.o]);
    });
    var q = seg.match(/[“"‘]([^”"’]+)[”"’]|(?:^|\s)'([^']+)'(?=\s|[.,;:]|$)/);
    return { text: seg, others: /(^|[^a-z])digerleri(?![a-z])/.test(f), o: hits.sort(function (a, b) { return a[0] - b[0]; }).map(function (h) { return h[1]; }), word: q ? q[1] || q[2] : "" };
  });
  if (!panels.length) panels = [{ text: String(text).trim(), others: false, o: [], word: "" }];
  var named = {};
  panels.forEach(function (p) { p.o.forEach(function (o) { named[o.s] = 1; }); });
  return panels.map(function (p) {
    var os = p.others ? (outlets || []).filter(function (o) { return !named[o.s]; }) : p.o;
    var c = { left: 0, right: 0, mid: 0, none: 0 };
    os.forEach(function (o) { c[o.bloc]++; });
    var top = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; });
    return { text: p.text, outlets: os.map(function (o) { return o.s; }), bloc: os.length && c[top[0]] > c[top[1]] ? top[0] : "mid", word: p.word };
  });
}

/* ---- parti: outlet × party closeness, mentions, tone (pure) ---- */
var PARTI_AX = ["eco", "soc", "sec", "st", "nat", "cul"];

function hasAxes(e, ax) { ax = ax || PARTI_AX; return !!e && ax.every(function (a) { return typeof e[a] === "number"; }); }

/* Euclidean distance over the six axes; null when either side lacks an axis. */
function axisDist(a, b, ax) {
  ax = ax || PARTI_AX;
  if (!hasAxes(a, ax) || !hasAxes(b, ax)) return null;
  var s = 0; ax.forEach(function (k) { s += (a[k] - b[k]) * (a[k] - b[k]); });
  return Math.sqrt(s);
}

/* Parties ranked nearest first: [{p, d}]. */
function partyRank(outlet, parties, ax) {
  return (parties || []).map(function (p) { return { p: p, d: axisDist(outlet, p, ax) }; })
    .filter(function (x) { return x.d !== null; })
    /* a party flagged minor (A Parti: small, axes set at the centre) never outranks a major one as "nearest" */
    .sort(function (x, y) { return (x.p.minor ? 1 : 0) - (y.p.minor ? 1 : 0) || x.d - y.d || (x.p.s < y.p.s ? -1 : 1); });
}

/* Party aliases. Folded phrases need word boundaries; every phrase may take a short Turkish suffix (partisi, CHPli);
   "cs" (case-sensitive, original text) is for short names that are also ordinary words (DEM = "dem", TİP = "tip", DEVA = "deva").
   "cx" = case-sensitive phrases (Yeni Parti is also an everyday phrase in lower case). Acronyms of 4 letters or fewer take no letter suffix (AKP does not match Akpınar), only "AKP'li".
   Demokrat Parti (also the US Democrats) is left out on purpose. */
var PARTI_ALIAS = {
  akp: { f: ["ak parti", "akp"]  }, chp: { f: ["chp"] }, mhp: { f: ["mhp"] }, iyi: { f: ["iyi parti"]  },
  dem: { f: ["dem parti"], cs: ["DEM"]  }, hdp: { f: ["hdp"] }, zafer: { f: ["zafer partisi", "zafer partili"] },
  yrp: { f: ["yeniden refah", "yrp"] }, anahtar: { f: ["a parti", "anahtar parti"]  }, tip: { f: ["turkiye isci partisi"], cs: ["TİP"] },
  tkp: { f: ["tkp"] }, hudapar: { f: ["huda par", "huda-par", "hudapar"]  }, saadet: { f: ["saadet partisi", "saadet partili"] },
  bbp: { f: ["bbp", "buyuk birlik partisi"] }, dsp: { f: ["dsp"] }, deva: { f: ["deva partisi", "deva partili"], cs: ["DEVA"] },
  gelecek: { f: ["gelecek partisi", "gelecek partili"] }, yep: { f: [], cx: ["Yeni Parti", "YENİ Parti", "YENİ PARTİ"] }
};
var ALN = "a-z0-9";

function aliasEscape(t) { return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

/* Compiled matchers for the parties that have a safe alias list; .pre is one cheap prefilter on the folded text. */
function compileAliases(parties) {
  var out = [], pre = [];
  (parties || []).forEach(function (p) {
    var a = PARTI_ALIAS[p.s]; if (!a) return;
    var fold = a.f.map(function (t) {
      return new RegExp("(^|[^" + ALN + "])" + aliasEscape(t) + (t.length <= 4 ? "" : "[" + ALN + "]{0,6}") + "(?![" + ALN + "])");
    });
    var cs = (a.cs || []).map(function (t) { return new RegExp("(^|[^\\p{L}\\p{N}])" + aliasEscape(t) + "(?![\\p{L}\\p{N}])", "u"); });
    var cx = (a.cx || []).length ? [new RegExp("(^|[^\\p{L}\\p{N}])(?:" + a.cx.map(aliasEscape).join("|") + ")\\p{L}{0,6}(?![\\p{L}\\p{N}])", "u")] : [];
    a.f.concat(a.cs || [], a.cx || []).forEach(function (t) { pre.push(aliasEscape(trFold(t))); });
    out.push({ s: p.s, fold: fold, cs: cs.concat(cx) });
  });
  out.pre = pre.length ? new RegExp(pre.join("|")) : null;
  return out;
}

/* Slugs of the parties a headline names. */
function matchParties(text, compiled) {
  var f = trFold(text), raw = String(text == null ? "" : text), hit = [];
  if (compiled.pre && !compiled.pre.test(f)) return hit;
  compiled.forEach(function (c) {
    if (c.fold.some(function (r) { return r.test(f); }) || c.cs.some(function (r) { return r.test(raw); })) hit.push(c.s);
  });
  return hit;
}

/* Per outlet: n headlines, any = headlines naming at least one party, and per party {c: headlines naming it, sum: score total}. rows: [{s, t, v}]; only rows given are counted. */
function mentionStats(rows, compiled) {
  var out = {};
  rows.forEach(function (r) {
    var o = out[r.s] || (out[r.s] = { n: 0, any: 0, m: {} });
    o.n++;
    var hit = matchParties(r.t, compiled); if (hit.length) o.any++;
    hit.forEach(function (p) {
      var c = o.m[p] || (o.m[p] = { c: 0, sum: 0 }); c.c++; c.sum += r.v || 0;
    });
  });
  return out;
}

/* Share of an outlet's headlines naming a party, against the pooled rate of its bloc (outlet itself included).
   blocOf: slug -> "left"|"mid"|"right"|"none". Returns {s: {party: {rate, bloc, c, n}}}. */
function mentionShares(stats, parties, blocOf) {
  var tot = {};
  Object.keys(stats).forEach(function (s) {
    var b = blocOf(s), t = tot[b] || (tot[b] = { n: 0, m: {} });
    t.n += stats[s].n;
    Object.keys(stats[s].m).forEach(function (p) { t.m[p] = (t.m[p] || 0) + stats[s].m[p].c; });
  });
  var out = {};
  Object.keys(stats).forEach(function (s) {
    var b = tot[blocOf(s)]; out[s] = {};
    parties.forEach(function (p) {
      var c = stats[s].m[p] ? stats[s].m[p].c : 0;
      out[s][p] = { c: c, n: stats[s].n, rate: stats[s].n ? c / stats[s].n : 0, bloc: b && b.n ? (b.m[p] || 0) / b.n : 0 };
    });
  });
  return out;
}

/* Mean score of headlines naming a party; null (hidden) under min headlines. */
function toneCell(cell, min) {
  min = min == null ? 10 : min;
  if (!cell || cell.c < min) return { n: cell ? cell.c : 0, mean: null };
  return { n: cell.c, mean: cell.sum / cell.c };
}

/* Short Turkish bias text for the inline "Kısaca ne demek?" control; null when the concept or its one-line definition is missing. */
function biasBrief(k, reg, alias) {
  var r = (reg || {})[(alias || function (x) { return x; })(k)];
  return r && r.df ? { name: r.tr || r.en || k, en: r.en || "", text: r.df } : null;
}

/* Anlatı haritası pages: olay (one event, the default), sezon (season map), nasil (how to read it). */
function anPage(q) { return q && (q.t === "nasil" || q.t === "sezon") ? q.t : "olay"; }

/* Review status of an AI finding. The reviewer is named AI (artificial intelligence, and the initials of
   Abdi İpekçi). The "Hipotez" label (tier ai_confident) is a rule, not a score: see biasguard/routing.py. A human review counts only on
   the data pack and event text it was made on. */
var REVIEW_LABEL = { dogrulandi: "İnsan doğruladı", duzeltildi: "İnsan düzeltti", ai_onayli: "Hipotez",
  insan_bekliyor: "İnsan kontrolü bekliyor", reddedildi: "Reddedildi" };
var REVIEW_TIP = { ai_onayli: "Bu bir hipotez, doğrulanmış bir bulgu değil: AI bu örüntüyü öne sürdü ve sorgulayan inceleme reddetmedi ya da koşullardan en az birini doğruladı. Henüz insan kontrolünden geçmedi.",
  insan_bekliyor: "AI bu bulguda kararsız kaldı; bir insanın bakması bekleniyor.",
  dogrulandi: "Bir insan bu bulguyu inceledi ve doğruladı.", duzeltildi: "Bir insan bu bulguyu inceledi ve düzeltti.",
  reddedildi: "Bir insan bu bulguyu reddetti; kamu sayfalarında görünmez." };
var REVIEW_STATUS = { verified: "dogrulandi", corrected: "duzeltildi", rejected: "reddedildi" };
function reviewValid(review, packVersion, textHash) {
  if (!review || !REVIEW_STATUS[review.status]) return false;
  // Reviews saved before packs were recorded carry neither field and still apply.
  return (review.pack == null || review.pack === packVersion) && (review.text == null || review.text === textHash);
}
function reviewState(finding, review, packVersion, textHash) {
  var state = reviewValid(review, packVersion, textHash) ? REVIEW_STATUS[review.status]
    : finding && finding.tier === "ai_confident" ? "ai_onayli" : "insan_bekliyor";
  return { state: state, label: REVIEW_LABEL[state], tip: REVIEW_TIP[state] };
}
function reviewOrder(state) { return ["dogrulandi", "duzeltildi", "ai_onayli", "insan_bekliyor", "reddedildi"].indexOf(state); }
function reviewsExport(reviews, packVersion) {
  return { pack: packVersion, exported_at: new Date().toISOString(), reviews: Object.keys(reviews).sort().map(function (key) {
    var r = reviews[key];
    var out = { key: key, status: r.status, note: r.note || "", at: r.at || "", pack: r.pack == null ? packVersion : r.pack, text: r.text == null ? null : r.text };
    if (r.new_pattern) out.new_pattern = true;
    ["verdict", "reason", "card", "conditions", "ms", "answers"].forEach(function (k) { if (r[k] != null && r[k] !== "") out[k] = r[k]; });   /* AI denetim masası */
    return out;
  }) };
}

/* Medyanın oyunları: media techniques, shown apart from behavioural biases. A finding here describes what
   the text does; it says nothing about why. h = assessable from headline and lede; r = assessable, but its AI card
   was retired (2026-12-10: no event where both reviewers supported it); f = needs full articles,
   images or page layout, so it is not measured with this data. */
var MEDIA_GROUP = "Medyanın oyunları", BEHAVIOURAL_GROUP = "Davranışsal yanlılıklar";
var MEDIA_CONCEPTS = [
  ["ad-hominem", "Kişiye saldırı", "r"], ["causal-overclaim", "Kanıtsız nedensellik", "h"], ["cherry-picking", "Seçmeci kanıt kullanımı", "r"],
  ["consequence-framing", "Sonuç çerçevelemesi", "h"], ["emphasis-framing", "Vurgu çerçevelemesi", "h"], ["episodic-framing", "Olay odaklı çerçeveleme", "h"],
  ["false-dilemma", "Yanlış ikilem", "r"], ["fear-appeal", "Korkuya başvurma", "r"], ["labeling", "Etiketleme", "h"],
  ["loaded-language", "Duygu yüklü dil", "h"], ["metaphorical-framing", "Mecazi çerçeveleme", "h"], ["responsibility-framing", "Sorumluluk atfı çerçevelemesi", "h"],
  ["selective-statistics", "Seçici istatistik", "h"], ["spin", "Genel eğilim", "h"], ["strawman", "Korkuluk safsatası", "r"],
  ["thematic-framing", "Bağlamsal çerçeveleme", "h"], ["word-choice", "Sözcük seçimi", "h"],
  ["source-selection", "Kaynak seçimi", "f"], ["one-sided-sourcing", "Tek taraflı kaynak kullanımı", "f"],
  ["commission-and-omission-of-information", "Bilgi ekleme ve çıkarma", "f"], ["contextual-omission", "Bağlamın çıkarılması", "f"],
  ["size-allocation", "Ayrılan yer", "f"], ["story-placement", "Haberin konumlandırılması", "f"], ["picture-selection", "Görsel seçimi", "f"],
  ["picture-explanation", "Görsel açıklaması", "f"], ["event-selection", "Olay seçimi", "f"]
].map(function (x) { return { id: x[0], tr: x[1], tier: x[2] }; });
/* bg / bgm: null (not reviewed) or {status, findings}. Media first; a completed review with nothing found is left out. */
function findingGroups(bg, bgm) {
  if (!bg || bg.status !== "review_complete") return [];
  var out = [], mediaDone = bgm && bgm.status === "review_complete";
  if (!mediaDone) out.push({ group: MEDIA_GROUP, state: "incelenemedi", findings: [] });
  else if (bgm.findings.length) out.push({ group: MEDIA_GROUP, state: "ok", findings: bgm.findings });
  if (bg.findings.length) out.push({ group: BEHAVIOURAL_GROUP, state: "ok", findings: bg.findings });
  return out;
}
function mediaCoverage(scorerKeys, mediaCardIds) {
  var headline = MEDIA_CONCEPTS.filter(function (c) { return c.tier === "h"; });
  var live = function (c) { return mediaCardIds.indexOf(c.id) >= 0; };
  var retired = MEDIA_CONCEPTS.filter(function (c) { return c.tier === "r"; });
  return { scorer: MEDIA_CONCEPTS.filter(function (c) { return (c.tier === "h" || c.tier === "r") && scorerKeys.indexOf(c.id) >= 0; }),
    ai: headline.filter(live), notLive: headline.filter(function (c) { return !live(c); }).map(function (c) { return c.tr; }),
    retired: retired.map(function (c) { return c.tr; }),
    notMeasurable: MEDIA_CONCEPTS.filter(function (c) { return c.tier === "f"; }).map(function (c) { return c.tr; }) };
}
/* Rule-based scorer hits on media techniques, counted over an event's headlines. Never added to AI findings. */
function mediaRuleCounts(articles) {
  return MEDIA_CONCEPTS.map(function (c) {
    return { id: c.id, tr: c.tr, n: articles.filter(function (a) { return (a.k || []).indexOf(c.id) >= 0; }).length };
  }).filter(function (c) { return c.n; });
}

/* Kurumlar › Karşılaştırma, pure parts (aiimza.js draws them). A matrix cell is significant when q < .05
   (Benjamini-Hochberg, capraz_pipeline/aix.py). Key pairs: significant, not two AI measures (they share a source),
   strongest first. Distance: mean |z| over the measures an outlet has, plus its two most deviating measures. */
function profileSig(c) { return !!(c && c.rho != null && c.q != null && c.q < .05); }
function profileKey(matrix, kindOf) {
  return matrix.filter(function (c) { return profileSig(c) && !(kindOf(c.a) === "ai" && kindOf(c.b) === "ai"); })
    .sort(function (a, b) { return Math.abs(b.rho) - Math.abs(a.rho); });
}
function profileDistance(outlets, measures) {
  var z = {};
  measures.forEach(function (m) {
    var v = outlets.map(function (o) { return o.m[m.k]; }).filter(function (x) { return x != null; });
    var mu = v.reduce(function (a, b) { return a + b; }, 0) / v.length;
    var sd = Math.sqrt(v.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / v.length) || 1;
    z[m.k] = function (x) { return (x - mu) / sd; };
  });
  return outlets.map(function (o) {
    var zs = measures.filter(function (m) { return o.m[m.k] != null; }).map(function (m) { return { m: m, z: z[m.k](o.m[m.k]) }; });
    return { o: o, d: zs.length ? zs.reduce(function (a, x) { return a + Math.abs(x.z); }, 0) / zs.length : 0,
      top: zs.slice().sort(function (a, b) { return Math.abs(b.z) - Math.abs(a.z); }).slice(0, 2) };
  }).sort(function (a, b) { return b.d - a.d; });
}


/* AI denetim masası (Yönetim › Bilişsel inceleme): one structured expert review per AI finding. The verdict maps onto
   the review statuses the public pages already read (verified / corrected / rejected); the rest is training data:
   each necessary condition's state, why a finding is wrong, which concept it should have been. */
var DESK_VERDICTS = [["correct", "Doğru", "verified"], ["partly", "Kısmen doğru", "corrected"], ["wrong", "Yanlış", "rejected"]];
var DESK_REASONS = [["quoted_speaker", "Söz kurumun değil, alıntılanan kişinin"], ["condition_unmet", "Zorunlu koşul karşılanmıyor"],
  ["missing_context", "Kanıt ya da bağlam yetersiz"], ["wrong_concept", "Başka bir kavram"], ["bad_quote", "Alıntı yanlış ya da kopuk"],
  ["plain_report", "Olgu aktarımı, yanlılık değil"], ["other", "Başka bir neden (açıklamada)"]];
var DESK_COND = ["met", "unmet", "unclear", ""];
function deskDoc(form) {
  var f = form || {}, v = DESK_VERDICTS.filter(function (x) { return x[0] === f.verdict; })[0];
  var note = (f.note || "").trim(), reason = f.reason || "", card = f.card || "", cond = f.conditions || [];
  if (!v) return { error: "Bir karar seçin." };
  if (cond.some(function (c) { return DESK_COND.indexOf(c) < 0; })) return { error: "Koşul yanıtı tanınmadı." };
  if (v[0] === "wrong" && !reason) return { error: "Yanlış kararı için bir neden seçin." };
  if (v[0] === "partly" && !note) return { error: "Kısmen doğru için ne düzeltilmesi gerektiğini yazın." };
  if (reason === "wrong_concept" && !card) return { error: "Doğru kavramı seçin." };
  return { status: v[2], verdict: v[0], conditions: cond.slice(), reason: v[0] === "correct" ? "" : reason, card: reason === "wrong_concept" ? card : "", note: note };
}
/* opts: state todo (default) | done | all; card; outlet. Same concept stays together (consistent judgement), larger events first. */
function deskQueue(items, reviews, opts) {
  var o = opts || {}, st = o.state || "todo";
  return items.filter(function (i) {
    var done = !!(reviews || {})[i.key];
    return (st === "all" || (st === "done") === done) && (!o.card || i.card === o.card) && (!o.outlet || (i.outlets || []).indexOf(o.outlet) >= 0);
  }).sort(function (a, b) { return trCmp(a.name, b.name) || (b.size || 0) - (a.size || 0) || (a.key < b.key ? -1 : 1); });
}
/* One-sided 95% Wilson lower bound, as validation/feedback/stats.py wilson_lower (z = 1.6449). */
function deskLower(k, n) {
  if (!n) return null;
  var z = 1.6449, p = k / n;
  return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n);
}
function deskStats(items, reviews, min) {
  var by = {}, done = 0;
  items.forEach(function (i) {
    var c = by[i.card] = by[i.card] || { card: i.card, name: i.name, items: 0, reviewed: 0, kept: 0 }, r = (reviews || {})[i.key];
    c.items++;
    if (r) { done++; c.reviewed++; if (r.status !== "rejected") c.kept++; }
  });
  var cards = Object.keys(by).map(function (k) {
    var c = by[k]; c.rate = c.reviewed ? c.kept / c.reviewed : null; c.lower = deskLower(c.kept, c.reviewed); c.need = Math.max(0, min - c.reviewed); return c;
  }).sort(function (a, b) { return a.need - b.need || b.items - a.items; });
  return { done: done, total: items.length, measurable: cards.filter(function (c) { return !c.need; }).length, cards: cards };
}

/* Single-source lens wording. Behaviour words only; no suffix is ever attached to an outlet name. */
var LENS_MEASURES = [["skip", "büyük olayları atlıyor", "büyük olayı atladı"], ["loaded", "yüklü başlık atıyor", "yüklü başlık"], ["harsher", "başlığı haberinden sert yazıyor", "haberinden sert başlık"], ["first", "olayı ilk veriyor", "ilk veriş"]];
function lensDec(x) { return x < 0.05 ? "<0,1" : (Math.round(x * 10) / 10).toFixed(1).replace(".", ","); }
function lensSentence(name, key, m) {
  var ms = LENS_MEASURES.filter(function (x) { return x[0] === key; })[0] || [key, key, key];
  var noun = "“" + ms[2] + "”", n = (+m.n).toLocaleString("tr");
  if (m.rr === 0) return name + " · bu " + n + " haberin hiçbirinde " + noun + " yok; diğer kurumlarda var.";
  if (m.rr == null && m.none) return name + " · bu " + n + " haberin hiçbirinde " + noun + " ne bu kurumda ne diğer kurumlarda var.";
  if (m.rr == null) return name + " · bu " + n + " haberde " + noun + " yalnızca bu kurumda var; diğer kurumlarda yok.";
  var ci = m.lo == null || m.hi == null ? "" : "%95 aralık " + lensDec(m.lo) + "–" + lensDec(m.hi) + "; ";
  if (m.strong) return name + " aynı haberlerde sistematik olarak " + (m.rr < 1 ? "daha seyrek " : "daha sık ") + ms[1] + " (" + lensDec(m.rr) + " kat; " + ci + n + " haber).";
  return name + ", aynı haberlerde " + noun + " bakımından diğer kurumların " + lensDec(m.rr) + " katı (" + ci + n + " haber).";
}
function lensDistanceText(d) {
  return d == null ? "Bu dilimde yeterli haber yok." : "Ortalamada diğer kurumlardan " + lensDec(d) + " kat farklı davranıyor.";
}

/* Kör kodlama: the owner codes items without seeing any AI result; the answers go to the human answer key.
   A packet's items are in D.BLIND (data/reference/blind-packets.json). */
var BLIND_UNSURE = ["unsure", "Emin değilim"];
var BLIND_FIELDS = {
  narrative: [["blame_level", "Sorumlu tutma", [["none", "Yok"], ["implied", "İma"], ["explicit", "Açık"], BLIND_UNSURE]], ["frame_category", "Çerçeve", null]],
  behaviour: [["present", "Bu kavram bu haberlerde var mı?", [["yes", "Evet"], ["no", "Hayır"], BLIND_UNSURE]]]
};
function blindKey(pid, item) { return "blind__" + pid + "__" + item; }
function blindOpen(packet, today) { return !packet.not_before || today >= packet.not_before; }
function blindDone(kind, answers) { return (BLIND_FIELDS[kind] || []).every(function (f) { return answers && answers[f[0]]; }); }
function blindProgress(packet, reviews) {
  var done = packet.items.filter(function (i) { var r = reviews[blindKey(packet.id, i.item)]; return r && blindDone(packet.kind, r.answers); }).length;
  return { done: done, total: packet.items.length };
}
/* Keys of regular desk items to hide while a packet is unfinished: its behaviour items (same event__card as the desk's
   Davranışsal queue, which shows the AI verdict) and the narr__ items of its narrative events. */
function blindHidden(blind, reviews) {
  var hide = new Set();
  ((blind && blind.packets) || []).forEach(function (p) {
    var pr = blindProgress(p, reviews || {}); if (pr.done >= pr.total) return;
    p.items.forEach(function (i) { hide.add(p.kind === "narrative" ? "narr__" + i.event : i.item); });
  });
  return hide;
}
function blindEsc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
/* The item view. It carries no AI result, quote, badge, other pass's answer or event link: only what is being coded. */
function blindItemHtml(blind, packet, item, answers) {
  answers = answers || {};
  var ev = (packet.events || {})[item.event] || {}, h = '<section class="desk-box blind-text">';
  if (packet.kind === "narrative") {
    h += "<h3>Olay</h3><p>" + blindEsc(ev.olay) + '</p><h3>Kurum</h3><p><b>' + blindEsc(item.kurum) + "</b></p><h3>Başlık</h3><p>" + blindEsc(item.baslik) + "</p>";
  } else {
    var name = typeof deskName === "function" ? deskName(item.card, item.ad) : item.ad;
    h += "<h3>" + blindEsc(ev.baslik) + "</h3>" + String(ev.metin || "").split("\n").filter(Boolean).map(function (l) { return "<p>" + blindEsc(l) + "</p>"; }).join("") +
      '</section><section class="desk-box blind-concept"><h3>' + blindEsc(name) + "</h3><p>" + blindEsc(item.tanim) + "</p><ul>" +
      (item.kosullar || []).map(function (k) { return "<li>" + blindEsc(k) + "</li>"; }).join("") + "</ul>";
  }
  h += '</section><div class="desk-form">';
  (BLIND_FIELDS[packet.kind] || []).forEach(function (f, n) {
    var opts = f[2] || (blind.categories || []).map(function (c) { return [c, c]; }).concat([BLIND_UNSURE]);
    h += '<fieldset><legend>' + blindEsc(f[1]) + "</legend>";
    if (f[2]) h += '<div class="desk-seg" role="radiogroup">' + opts.map(function (o, i) {
      return '<button type="button" role="radio" aria-checked="' + (answers[f[0]] === o[0]) + '" data-desk="blind-field" data-f="' + f[0] + '" data-v="' + blindEsc(o[0]) + '">' +
        (n === 0 ? "<kbd>" + (i + 1) + "</kbd> " : "") + blindEsc(o[1]) + "</button>";
    }).join("") + "</div>";
    else h += '<select data-desk="blind-sel" data-f="' + f[0] + '" aria-label="' + blindEsc(f[1]) + '"><option value="">Seçin</option>' + opts.map(function (o) {
      return '<option value="' + blindEsc(o[0]) + '"' + (answers[f[0]] === o[0] ? " selected" : "") + ">" + blindEsc(o[1]) + "</option>";
    }).join("") + "</select>";
    h += "</fieldset>";
  });
  return h + "</div>";
}

/* One sentence on how well the AI coding matched the human coding; "" when the measurement is missing. */
function narrQualityLine(nq) {
  if (!nq || !nq.blame_level || !nq.frame_category || nq.blame_level.agreement == null || nq.frame_category.agreement == null) return "";
  return "Bu kodlama, elle kodlanmış " + nq.events + " olayda insan kodlamasıyla karşılaştırıldı: sorumlu tutmada %" +
    Math.round(100 * nq.blame_level.agreement) + ", çerçevede %" + Math.round(100 * nq.frame_category.agreement) + " uyum." +
    (nq.codebook_approved === false ? " Kategori listesi henüz onaylanmadı." : "");
}

/* Titles before a power holder's name (validation/turkishlab/lexicon.py TITLE and ACTORS; up to two words between,
   for "Cumhurbaşkanı Recep Tayyip Erdoğan"). arts: [{s, t}] -> {outlet: {actor: [titled, named]}}. */
var RESPECT_ACTORS = [["erdogan", "Erdoğan", "erdoğan"], ["bahceli", "Bahçeli", "bahçeli"], ["imamoglu", "İmamoğlu", "imamoğlu"],
  ["ozel", "Özgür Özel", "özgür özel"], ["yavas", "Mansur Yavaş", "mansur yavaş"]];
function respectCounts(arts) {
  var title = "(?:cumhurbaşkanı(?:mız)?|başkanı|başkan|lideri|bakanı) (?:\\S+ ){0,2}";
  var R = RESPECT_ACTORS.map(function (x) { return [x[0], new RegExp("(?<![a-zçğıöşüâîû])" + x[2]), new RegExp(title + x[2])]; }), out = {};
  arts.forEach(function (a) {
    var t = String(a.t).toLocaleLowerCase("tr").replace(/’/g, "'");
    R.forEach(function (r) {
      if (!r[1].test(t)) return;
      var o = out[a.s] = out[a.s] || {}, c = o[r[0]] = o[r[0]] || [0, 0];
      c[1]++; if (r[2].test(t)) c[0]++;
    });
  });
  return out;
}
/* Batch publication times: an outlet's minute of the day that holds at least 1% of its headlines (and 20) is a
   publishing slot, not a real time (Yeni Asya 00:00, Sabah 07:00). arts: [{s, d}] -> {outlet: {"HH:MM": 1}}. */
function batchMinutes(arts) {
  var by = {}, n = {}, out = {};
  arts.forEach(function (a) { var m = a.d.slice(11, 16), c = by[a.s] = by[a.s] || {}; c[m] = (c[m] || 0) + 1; n[a.s] = (n[a.s] || 0) + 1; });
  Object.keys(by).forEach(function (s) {
    Object.keys(by[s]).forEach(function (m) { if (by[s][m] >= Math.max(20, 0.01 * n[s])) (out[s] = out[s] || {})[m] = 1; });
  });
  return out;
}
/* One event's headlines against AA's: AA's first headline, outlets whose first headline is the same text, and the rest. */
function foldHead(t) { return String(t).toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu, " ").trim(); }
/* `arts` in their given order, with headlines that at least two outlets ran word for word collected at the first one's place.
   Same rule as aaCompare, except that an opening quote mark counts as a word, so 'X' iddiası and X iddiası stay apart.
   The pipeline's e.rep (cosine 0.90) is too loose here: it joins "3 yaralı" with "4 yaralı" and "kabul etti" with "kabul edecek".
   all: every headline of the event, so n (outlets) does not depend on the side shown. -> [{n, arts}] */
function headGroups(arts, all) {
  var key = function (a) { return foldHead(String(a.t).replace(/(^|[\s(,:])['‘’"“”«]+(?=\S)/g, "$1 tırnakaç ")); }, by = {}, at = {}, out = [];
  all.forEach(function (a) { var k = key(a); (by[k] = by[k] || {})[a.s] = 1; });
  arts.forEach(function (a) {
    var k = key(a), n = Object.keys(by[k]).length;
    if (n > 1 && at[k]) { at[k].arts.push(a); return; }
    out.push(at[k] = { n: n, arts: [a] });
  });
  return out;
}
/* AA's feed also carries its Kurdish, Bosnian, Albanian, Russian and English services; those are not compared. */
function aaCompare(arts) {
  var first = {}, norm = foldHead;
  arts.slice().sort(function (x, y) { return x.d < y.d ? -1 : x.d > y.d ? 1 : 0; }).forEach(function (a) {
    if (!first[a.s] && !(a.s === "aa" && foreignHead(a.t))) first[a.s] = a;
  });
  var aa = first.aa;
  if (!aa) return null;
  var others = Object.keys(first).filter(function (s) { return s !== "aa"; }).map(function (s) { return first[s]; });
  return { aa: aa, same: others.filter(function (a) { return norm(a.t) === norm(aa.t); }), changed: others.filter(function (a) { return norm(a.t) !== norm(aa.t); }) };
}

/* Active outlets that did not cover `ev` although they usually cover its main topic (ev.tp[0]). Expected share =
   the outlet's share of the other events on that topic it covered; needs 20+ such events. events: [{i, tp, s}]. */
function silentOutlets(events, ev, active) {
  var t = (ev.tp || [])[0], n = 0, got = {}, out = [];
  if (!t) return out;
  events.forEach(function (e) {
    if (e.i === ev.i || (e.tp || [])[0] !== t) return;
    n++;
    e.s.forEach(function (o) { got[o] = (got[o] || 0) + 1; });
  });
  if (n < 20) return out;
  active.forEach(function (o) { if (ev.s.indexOf(o) < 0 && (got[o] || 0) / n >= 0.5) out.push({ s: o, share: got[o] / n, n: n }); });
  return out.sort(function (a, b) { return b.share - a.share; }).slice(0, 8);
}
/* Outlet s against the other outlets on events they share: share of (event, other outlet) pairs where both ran identical
   headline text (case and punctuation folded). Split by same owner group vs other owners. groupOf(outlet) -> group or "".
   arts: id -> {s, t}. -> {same: {k, n}, diff: {k, n}}. */
function ownerSameText(events, arts, s, groupOf) {
  var norm = foldHead;
  var g = groupOf(s), r = { same: { k: 0, n: 0 }, diff: { k: 0, n: 0 } };
  if (!g) return r;
  events.forEach(function (e) {
    if (e.s.indexOf(s) < 0) return;
    var by = {};
    e.a.forEach(function (i) { var a = arts[i]; if (a) (by[a.s] = by[a.s] || {})[norm(a.t)] = 1; });
    if (!by[s]) return;
    Object.keys(by).forEach(function (o) {
      if (o === s) return;
      var c = groupOf(o) === g ? r.same : r.diff;
      c.n++;
      if (Object.keys(by[o]).some(function (h) { return by[s][h]; })) c.k++;
    });
  });
  return r;
}

/* Wording lab on the page (validation/turkishlab/lexicon.py + __main__.py are the source; keep the patterns in step).
   Python \b and \w know Turkish letters, JavaScript's do not, so tre() swaps them for letter classes. Text is
   toLocaleLowerCase("tr") with ’ turned into '. */
var TRL = "a-z0-9_çğıöşüâîû";
function tre(src, pre) {
  return new RegExp((pre || "") + src.replace(/\\b/g, function (m, i) { return /[\wçğıöşüâîû)]/.test(src[i - 1] || "") ? "(?![" + TRL + "])" : "(?<![" + TRL + "])"; })
    .replace(/\\w/g, "[" + TRL + "]"));
}
var LAB = (function () {
  var R = String.raw, map = function (o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = tre(o[k]); }); return r; };
  return {
    death: map({ agentless: R`hayatını kaybett|yaşamını yitirdi|can verdi|\böldü\b|ölü bulundu|cansız bedeni`,
      agent_named: R`öldürüldü|katledildi|\bvuruldu|bıçaklandı|boğazlandı|kurşunlandı|\böldürdü|katletti`,
      sacred: R`\bşehit|hakkın rahmetine|vefat|ebediyete|son yolculuğ` }),
    evidential: tre(R`iddia|öne sürül|ileri sürül|öğrenildi|bildirildi|belirtildi|\bgöre\b|\w+(?:mış|miş|muş|müş)\s*$`),
    victim: map({ worker: R`\bişçi|iş yerinde|maden|inşaatta|şantiyede`,
      woman: R`\bkadın|\beşini|\bkarısını|\bnişanlısını|\bsevgilisini|eski eşini`,
      migrant: R`göçmen|sığınmacı|mülteci|\bsuriyeli|\bafgan`,
      child: R`\bçocuk|\bbebek|\bminik|\bkız çocuğu|\böğrenci`,
      soldier_police: R`\basker|\bpolis|mehmetçik|uzman çavuş|astsubay|jandarma` }),
    frame: map({ excuse: R`cinnet|kıskançlık|aile faciası|tartıştığı|namus|ağır tahrik|sinir krizi`,
      harm_named: R`iş cinayeti|kadın cinayeti|katledildi|vahşet|cinayet`,
      accident: R`iş kazası|\bkaza|talihsiz|feci şekilde` }),
    quoted: tre(R`(?:^|[\s(,])['‘"“]([^'‘’"“”]{1,40})['’"”](?=[\s).,;!?]|$)`, ""),
    speech: tre(R`\b(?:dedi|diyerek|diye|dedi ki|iddia|sözleri|çağrısı|tepkisi|açıklaması|mesajı|vurgusu|yanıtı|cevabı|sorusu|uyarısı)`),
    gore: tre(R`\bgöre\b`),
    speechStart: tre(R`\b(?:dedi|diyerek|diye|dedi ki|iddia|sözleri|çağrısı|tepkisi|açıklaması|mesajı|vurgusu|yanıtı|cevabı|sorusu|uyarısı)`, "^"),
    kurmanji: tre(R`(?=.*[êîû])(?=.*\b(?:û|ji|di|ku|bi|li|ên|yên|hat|dike|dibe|ya|yê)\b)`, "^")
  };
})();
function labText(t) { return String(t == null ? "" : t).toLocaleLowerCase("tr").replace(/’/g, "'"); }
function isKurmanji(t) { return LAB.kurmanji.test(labText(t)); }
/* shortcut: letters outside the Turkish alphabet or common English words; misses other-language text written in Turkish letters. */
var EN_WORDS = tre(String.raw`\b(?:and|with|of|for|after)\b`);
function foreignHead(t) { var s = labText(t); return isKurmanji(t) || /[^\s\d\p{P}\p{S}a-zçğıöşüâîû]/u.test(s) || EN_WORDS.test(s); }
/* 'reported' when a speaker colon comes before the span or a speech word right after it; else the outlet's own voice. */
function quoteKinds(t) {
  t = labText(t);
  var re = new RegExp(LAB.quoted.source, "g"), out = [], m;
  while ((m = re.exec(t))) {
    var rest = t.slice(m.index + m[0].length).replace(/^[ '’"”]+/, "");
    out.push(t.slice(0, m.index + 1).indexOf(":") >= 0 || LAB.speechStart.test(rest) ? "reported" : "own");
    if (m[0].length === 0) re.lastIndex++;
  }
  return out;
}
/* A colon with at most four words before it, not a section label ("son dakika:", "günlük burç yorumları:", "maç sonucu:"). */
function speakerColon(s) {
  var m = /:\s/.exec(s);
  return !!m && s.slice(0, m.index).split(/\s+/).length <= 4 && !/son daki|haber|burç|maç sonucu|canlı|flaş|video|foto|galeri|soruşturma/.test(s.slice(0, m.index));
}
/* Features of one headline: death:agentless|agent_named|sacred, evidential, quote:own|reported,
   grief:<victim>:<register>, attributed (the claim names a source: a speaker colon, "göre", "açıkladı" or a speech word). */
function headTags(t) {
  var s = labText(t), out = [];
  Object.keys(LAB.death).forEach(function (k) { if (LAB.death[k].test(s)) out.push("death:" + k); });
  if (LAB.evidential.test(s)) out.push("evidential");
  quoteKinds(s).forEach(function (k) { if (out.indexOf("quote:" + k) < 0) out.push("quote:" + k); });
  var deaths = out.filter(function (o) { return o.indexOf("death:") === 0; });
  if (deaths.length) {
    var regs = Object.keys(LAB.frame).filter(function (k) { return LAB.frame[k].test(s); }).concat(deaths.map(function (o) { return o.slice(6); }));
    Object.keys(LAB.victim).forEach(function (v) { if (LAB.victim[v].test(s)) regs.forEach(function (g) { out.push("grief:" + v + ":" + g); }); });
  }
  if (speakerColon(s) || LAB.gore.test(s) || /açıkladı/.test(s) || LAB.speech.test(s)) out.push("attributed");
  return out;
}
/* Per outlet, [hits, total] for each Kurum grammar row (Turkish headlines only). Agentless is counted among death headlines. */
function grammarCounts(arts) {
  var out = {};
  arts.forEach(function (a) {
    if (isKurmanji(a.t)) return;
    var tg = headTags(a.t), o = out[a.s] = out[a.s] || { agentless: [0, 0], evidential: [0, 0], own: [0, 0], reported: [0, 0], attributed: [0, 0] };
    var has = function (x) { return tg.indexOf(x) >= 0; }, add = function (k, hit) { o[k][1]++; if (hit) o[k][0]++; };
    if (tg.some(function (x) { return x.indexOf("death:") === 0; })) add("agentless", has("death:agentless"));
    add("evidential", has("evidential")); add("own", has("quote:own")); add("reported", has("quote:reported")); add("attributed", has("attributed"));
  });
  return out;
}
/* Content words only one side's outlets used in a story. rows: one per outlet, {b: "left"|"right"|..., toks: [{stem, core}]}.
   Needs both blocs; at most `max` words per side, most outlets first. */
function sideWords(rows, max) {
  var cnt = { left: {}, right: {} }, form = {}, n = { left: 0, right: 0 };
  rows.forEach(function (r) {
    if (!cnt[r.b]) return;
    n[r.b]++;
    var seen = {};
    r.toks.forEach(function (t) { if (seen[t.stem]) return; seen[t.stem] = 1; cnt[r.b][t.stem] = (cnt[r.b][t.stem] || 0) + 1; if (!form[t.stem]) form[t.stem] = t.core; });
  });
  if (!n.left || !n.right) return null;
  var pick = function (a, b) {
    return Object.keys(cnt[a]).filter(function (k) { return !cnt[b][k]; })
      .sort(function (x, y) { return cnt[a][y] - cnt[a][x] || form[y].length - form[x].length || (form[x] < form[y] ? -1 : 1); })
      .slice(0, max || 6).map(function (k) { return form[k]; });
  };
  return { left: pick("left", "right"), right: pick("right", "left") };
}
/* ---------- Views in the address ----------
   Olaylar filters <-> route parameters. Only values that differ from the default are written. feedFrom takes nothing it does not
   know; topic, section, framing, outlet and review keys are checked again by the page's own <select> options.
   The bare address opens on the last 7 days (F.week: the reader did not choose this date, so it is not written while nothing else
   differs); the whole period with no other filter is ?t=liste. */
var FEED_DEF = { q: "", topic: "", sort: "s", from: "", to: "", sec: "", key: "", min: 5, side: "", src: "", vmin: 0, bg: "", view: "cards" };
var FEED_OK = { q: /^[^]{1,200}$/, topic: /^[\w.:-]{1,60}$/, sort: /^[lonpm]$/, from: /^\d{4}-\d\d-\d\d$/, to: /^\d{4}-\d\d-\d\d$/, sec: /^[\w.:-]{1,60}$/,
  key: /^[\w.:-]{1,60}$/, min: /^(8|10|14)$/, side: /^(left|mid|right|bs)$/, src: /^[\w.:-]{1,60}$/, vmin: /^(10|15|25)$/, bg: /^[\w.:-]{1,60}$/, view: /^(spectrum|table)$/ };
/* weekFrom: first day of the default period, "" when it holds no event */
function feedFrom(q, weekFrom) {
  var F = {}, bare = !Object.keys(q || {}).length;
  Object.keys(FEED_DEF).forEach(function (k) {
    var v = q && q[k], d = FEED_DEF[k];
    F[k] = typeof v === "string" && FEED_OK[k].test(v) ? (typeof d === "number" ? +v : v) : d;
  });
  F.week = bare;
  if (bare) F.from = weekFrom || "";
  return F;
}
function feedWeek(ends, lastDay) {
  var from = new Date(Date.parse(lastDay + "T00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  return ends.some(function (d) { return d >= from; }) ? from : "";
}
/* The controls were read into F; prev is the state before. A date the reader changes is theirs. A search or a topic typed while
   the default period is the only filter searches the whole period. */
function feedKeepWeek(F, prev) {
  F.week = !!prev.week && F.from === prev.from && F.to === prev.to;
  if (F.week && (F.q.trim() || F.topic) && ["sec", "key", "min", "side", "src", "vmin", "bg"].every(function (k) { return F[k] === FEED_DEF[k]; })) {
    F.from = ""; F.week = false;
  }
  return F;
}
function feedRoute(F) {
  var p = Object.keys(FEED_DEF).filter(function (k) { return F[k] != null && String(F[k]).trim() !== String(FEED_DEF[k]); })
    .map(function (k) { return k + "=" + encodeURIComponent(String(F[k]).trim()); });
  if (F.week && p.every(function (x) { return x.indexOf("from=") === 0; })) return "/olaylar";
  return "/olaylar?t=liste" + (p.length ? "&" + p.join("&") : "");
}
/* The claude.ai frame passes only a plain #name (ASCII letters, digits, hyphens) between its address and ours, so shared links use one:
   /olay?e=s4374&a=x&b=y <-> olay-s4374-a-x-b-y. Parts are joined with "-"; any other byte, and Z itself, becomes Z + two hex digits.
   SHARE_PATHS value: the parameter written right after the page name, without its key. shareRoute gives null for every other name (#view, #bu-hafta). */
var SHARE_PATHS = { olay: "e", olaylar: "", gundem: "", anlatim: "", siyaset: "", kurumlar: "" };
function shareName(route) {
  var m = /^\/([a-z]+)(?:\?([^]*))?$/.exec(route || "");
  if (!m || !Object.prototype.hasOwnProperty.call(SHARE_PATHS, m[1])) return "";
  var enc = function (s) { return encodeURIComponent(s).replace(/[-_.!~*'()Z]/g, function (c) { return "%" + c.charCodeAt(0).toString(16).toUpperCase(); }).replace(/%/g, "Z"); };
  var out = [m[1]], rest = [];
  (m[2] || "").split("&").forEach(function (pair) {
    var kv = pair.split("="), k = safeDecode(kv[0]), v = safeDecode(kv[1] || "");
    if (!k || !v) return;
    if (k === SHARE_PATHS[m[1]]) out[1] = enc(v); else rest.push(enc(k), enc(v));
  });
  return out.concat(rest).join("-");
}
function shareRoute(name) {
  var t = String(name || "").split("-"), path = t.shift(), q = [];
  if (!Object.prototype.hasOwnProperty.call(SHARE_PATHS, path)) return null;
  try { t = t.map(function (x) { if (!/^([A-Ya-z0-9]|Z[0-9A-F]{2})+$/.test(x)) throw 0; return decodeURIComponent(x.replace(/Z/g, "%")); }); } catch (e) { return null; }
  if (t.length % 2) { if (!SHARE_PATHS[path]) return null; t.unshift(SHARE_PATHS[path]); }
  for (var i = 0; i < t.length; i += 2) q.push(encodeURIComponent(t[i]) + "=" + encodeURIComponent(t[i + 1]));
  return "/" + path + (q.length ? "?" + q.join("&") : "");
}
/* Olay page: the outlet one step before (-1) or after (+1) cur, in list order, wrapping round and passing over the other side's outlet. */
function stepOutlet(list, cur, other, dir) {
  var l = list.filter(function (s) { return s !== other; });
  return l[(l.indexOf(cur) + dir + l.length) % l.length];
}
/* Scatter labels: each dot {x, y} (centre) with a label {w, h} goes right, left, above, below or diagonal of it, else further out
   with a leader line; always clear of dots, other labels and lines, and inside box [x0, y0, x1, y1]. Crowded dots choose first.
   Returns the label's top-left (lead: where the line ends), or null: hide it. */
function placeLabels(dots, box) {
  var out = dots.map(function () { return null; }), labels = [], wires = [];
  var disc = dots.map(function (d) { return [d.x - 8, d.y - 8, d.x + 8, d.y + 8]; });
  var near = function (d) { return dots.filter(function (o) { return Math.abs(o.x - d.x) < 80 && Math.abs(o.y - d.y) < 24; }).length; };
  var clear = function (r, list) { return !list.some(function (u) { return r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]; }); };
  var order = dots.map(function (d, i) { return i; }).sort(function (a, b) { return near(dots[b]) - near(dots[a]); });
  [0, 24, 40, 58, 76].forEach(function (gap) { order.forEach(function (i) {
    if (out[i]) return;
    var d = dots[i], w = d.w, h = d.h, mx = d.x - w / 2, my = d.y - h / 2, r = d.x + 10, l = d.x - 10 - w, up = d.y - 9 - h, dn = d.y + 9;
    var spots = !gap ? [[r, my], [l, my], [mx, up], [mx, dn], [d.x + 6, up + 4], [d.x + 6, dn - 4], [d.x - 6 - w, up + 4], [d.x - 6 - w, dn - 4]]
      : [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1]].map(function (v) { return [mx + v[0] * (gap + w / 2), my + v[1] * gap]; });
    spots.some(function (p) {
      var x = p[0], y = p[1], rect = [x, y, x + w, y + h], line = [], end = null;
      if (x < box[0] || y < box[1] || x + w > box[2] || y + h > box[3] || !clear(rect, disc) || !clear(rect, labels) || !clear(rect, wires)) return false;
      if (gap) {
        end = [Math.max(x - 2, Math.min(d.x, x + w + 2)), Math.max(y, Math.min(d.y, y + h))];
        for (var t = 1; t <= 12; t++) { var px = d.x + (end[0] - d.x) * t / 12, py = d.y + (end[1] - d.y) * t / 12; line.push([px - 1, py - 1, px + 1, py + 1]); }
        /* a line over another dot reads as that dot's; the first few points may sit under a dot touching this one */
        var other = disc.filter(function (u, j) { return j !== i && clear(disc[i], [u]); });
        if (!line.every(function (s) { return clear(s, labels) && clear(s, other); })) return false;
      }
      labels.push(rect); wires.push.apply(wires, line); out[i] = { x: x, y: y, lead: end }; return true;
    });
  }); });
  return out;
}
/* How many of 100 dots stand for k of n. A count above zero never rounds away to an empty grid, nor one below n to a full one. */
/* The event most outlets carried, for each day: events carry f (first seen) and s (outlets). */
function topByDay(events, days) {
  var m = {}; events.forEach(function (e) { var d = String(e.f).slice(0, 10); if (!m[d] || e.s.length > m[d].s.length) m[d] = e; });
  return days.map(function (d) { return m[d] || null; });
}
function dotsOf(k, n) {
  if (!n) return 0;
  var d = Math.round(100 * k / n);
  return k > 0 && d === 0 ? 1 : k < n && d === 100 ? 99 : d;
}
/* Does a left-right gap hold among outlets that carried the same story? w = {events, right_minus_left, ci95} from the lab. */
function sameStory(w) {
  if (!w || !w.events || !w.ci95 || w.ci95[0] == null) return "none";
  return w.ci95[0] > 0 || w.ci95[1] < 0 ? "yes" : "open";
}
/* The dated municipality changes (D.MC.rows, oldest first) as the counts the "belediye" tab states. */
function muniFacts(rows) {
  var ak = rows.filter(function (r) { return r.to_party === "AK Parti"; }), days = {}, last = {};
  var part = function (v) { return { n: v.length, chp: v.filter(function (r) { return r.elected_as === "CHP"; }).length }; };
  ak.forEach(function (r) { days[r.date] = (days[r.date] || 0) + 1; });
  rows.forEach(function (r) { last[r.province + "|" + r.municipality + "|" + r.type] = r; });
  var big = Object.keys(days).filter(function (d) { return days[d] >= 7; });
  return { ak: ak, joined: ak.filter(function (r) { return r.kind === "joined"; }).length, last: Object.keys(last).map(function (k) { return last[k]; }),
    early: part(ak.filter(function (r) { return r.date < "2025-08-14"; })), late: part(ak.filter(function (r) { return r.date >= "2025-08-14"; })),
    big: { days: big.length, n: big.reduce(function (n, d) { return n + days[d]; }, 0) } };
}
function cleanQuote(q, names) {
  var t = String(q || "").replace(/^\[[^\]]+\]\s*/, "").trim();
  names.forEach(function (n) { if (t.indexOf(n) === 0 && /^[A-ZÇĞİÖŞÜ]/.test(t.slice(n.length))) t = t.slice(n.length); });
  return t;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { muniFacts: muniFacts, cleanQuote: cleanQuote, placeLabels: placeLabels, dotsOf: dotsOf, topByDay: topByDay, weekDots: weekDots, sameStory: sameStory, dietLean: dietLean, matchWords: matchWords, searchRank: searchRank, rankBy: rankBy, silentOutlets: silentOutlets, ownerSameText: ownerSameText, headTags: headTags, quoteKinds: quoteKinds, isKurmanji: isKurmanji, grammarCounts: grammarCounts, sideWords: sideWords, respectCounts: respectCounts, RESPECT_ACTORS: RESPECT_ACTORS, batchMinutes: batchMinutes, aaCompare: aaCompare, headGroups: headGroups, narrQualityLine: narrQualityLine, blindKey: blindKey, blindDone: blindDone, blindOpen: blindOpen, blindProgress: blindProgress, blindHidden: blindHidden, blindItemHtml: blindItemHtml, BLIND_FIELDS: BLIND_FIELDS,
    leadEvent: leadEvent, deskDoc: deskDoc, deskQueue: deskQueue, deskStats: deskStats, DESK_REASONS: DESK_REASONS, DESK_VERDICTS: DESK_VERDICTS, profileSig: profileSig, profileKey: profileKey, profileDistance: profileDistance, MEDIA_CONCEPTS: MEDIA_CONCEPTS, findingGroups: findingGroups, mediaCoverage: mediaCoverage, mediaRuleCounts: mediaRuleCounts, reviewValid: reviewValid, reviewState: reviewState, reviewOrder: reviewOrder, reviewsExport: reviewsExport, biasBrief: biasBrief, anPage: anPage, anEmpty: anEmpty, narrHabits: narrHabits, narrFindings: narrFindings, findingWeeks: findingWeeks, findingEvidence: findingEvidence, narrTimeline: narrTimeline, narrMatrix: narrMatrix, trFold: trFold, weekEvents: weekEvents, pickWeek: pickWeek, narrGroups: narrGroups, orderOutlets: orderOutlets,
    dimShares: dimShares, blameByBloc: blameByBloc, blameWithin: blameWithin, yzText: yzText, ilanSearch: ilanSearch, redirectRoute: redirectRoute, safeDecode: safeDecode, NAV_SUB: NAV_SUB, yontemAnchor: yontemAnchor, homeStories: homeStories, serviceEvent: serviceEvent, tellingWords: tellingWords, headDiff: headDiff, headWords: headWords, outletKisaca: outletKisaca, recentSplits: recentSplits, blameDiffers: blameDiffers, GLOSSARY: GLOSSARY, glossTerms: glossTerms, pNums: pNums, pStack: pStack, pSplitPoints: pSplitPoints,
    axisDist: axisDist, partyRank: partyRank, compileAliases: compileAliases, matchParties: matchParties, mentionStats: mentionStats, mentionShares: mentionShares, toneCell: toneCell, PARTI_ALIAS: PARTI_ALIAS,
    feedFrom: feedFrom, feedRoute: feedRoute, feedWeek: feedWeek, feedKeepWeek: feedKeepWeek, shareName: shareName, shareRoute: shareRoute, stepOutlet: stepOutlet,
    LENS_MEASURES: LENS_MEASURES, lensSentence: lensSentence, lensDistanceText: lensDistanceText };
}
