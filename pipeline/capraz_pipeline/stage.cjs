// Splits a build (core.bin + month packs) into the files the page loads in stages (ADR 0005).
//   node stage.cjs <turkish-layer.js> <app.js, assembled> <data_dir> <out_dir>
// start.bin      everything but the events, plus the events the home page shows (last 7 days, both sides) with their headlines
// index.bin      one light row per event, official notices, and every total that needs all headlines
// w-YYYY-Www     events that began in one ISO week: members and headlines   (wu- their URLs, wl- their spots)
// r-YYYY-MM      one month's headlines that are in no event                 (ru- URLs, rl- spots)
// The totals are computed by the page's own functions (site/js/stage.js stageBuild), so no rule exists twice.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), zlib = require("zlib"), crypto = require("crypto");
const gzip = require("util").promisify(zlib.gzip); /* on worker threads: the files compress side by side */
const [layer, app, dataDir, outDir] = process.argv.slice(2);
const load = (n) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dataDir, n + ".bin"))));

const core = load("core"), P = core.meta.packs, months = P.months;
const packs = months.map((m) => load("a-" + m)), at = new Map();
packs.forEach((p, m) => p.i.forEach((id, j) => at.set(id, [m, j])));

/* The page's own scripts run here, with a document that accepts everything and shows nothing. */
const nothing = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => "" : k === "length" ? 0 : nothing, set: () => true, apply: () => nothing, construct: () => nothing });
const storage = { getItem: () => null, setItem() {}, removeItem() {} };
const win = { document: nothing, localStorage: storage, sessionStorage: storage, location: { hash: "", search: "" }, history: {}, navigator: {}, addEventListener() {}, matchMedia: () => nothing,
  MutationObserver: nothing, IntersectionObserver: nothing, ResizeObserver: nothing, performance, setTimeout() {}, clearTimeout() {}, requestAnimationFrame() {}, URLSearchParams, URL, console, CM_LOGO: {} };
win.window = win.self = win.globalThis = win;
win.DATA = { ...core, E: core.E.map((e) => ({ ...e })), packs };
let built = null;
win.CM_STAGE = (x) => { built = x; };
vm.createContext(win);
vm.runInContext(fs.readFileSync(layer, "utf8"), win, { filename: "turkish-layer.js" });
vm.runInContext(fs.readFileSync(app, "utf8"), win, { filename: "app.js" });
if (!built) throw new Error("the page scripts did not return their totals");
built = JSON.parse(JSON.stringify(built));

const weekOf = new Map(), eventOf = new Map(), weeks = new Map();
core.E.forEach((e, n) => {
  const w = built.X[n].w;
  if (!weeks.has(w)) weeks.set(w, []);
  weeks.get(w).push(n);
  e.a.forEach((i) => { weekOf.set(i, w); eventOf.set(i, e.i); });
});
const bucket = (i) => weekOf.get(i) || months[at.get(i)[0]];

/* Rows of the month packs, in the archive's order. q (the bucket) only where headlines of several files are together. */
const pick = (ids, mixed) => {
  const rows = [...new Set(ids)].map((i) => at.get(i)).sort((a, b) => a[0] - b[0] || a[1] - b[1]), o = {};
  ["i", "s", "t", "d", "c", "k", "v", "b", "p", "e", "lv", "nu"].forEach((c) => { if (packs[0][c]) o[c] = rows.map(([m, j]) => packs[m][c][j]); });
  if (o.i.some((i) => eventOf.has(i))) o.st = o.i.map((i) => eventOf.get(i) || 0);
  if (mixed) o.q = o.i.map(bucket);
  return o;
};
const urls = months.map((m) => load("u-" + m)); /* same rows as the headline pack */
const pickUrls = (ids) => {
  const hosts = new Map(), o = { i: [], h: [], u: [] };
  ids.forEach((i) => {
    const [m, j] = at.get(i), h = urls[m].hosts[urls[m].h[j]];
    if (!hosts.has(h)) hosts.set(h, hosts.size);
    o.i.push(i); o.h.push(hosts.get(h)); o.u.push(urls[m].u[j]);
  });
  return { hosts: [...hosts.keys()], ...o };
};
const keysOf = (rows) => [...new Set(rows.flatMap((e) => Object.keys(e)))];
const rowsOf = (ns) => {
  const k = keysOf(core.E).filter((x) => x !== "a" && x !== "rep"), xk = keysOf(built.X);
  return { k, xk, c: k.map((x) => ns.map((n) => core.E[n][x] ?? null)), xc: xk.map((x) => ns.map((n) => built.X[n][x])) };
};
const membersOf = (ns) => ns.map((n) => [core.E[n].i, core.E[n].a, core.E[n].rep || {}]);
const idsOf = (ns) => ns.flatMap((n) => core.E[n].a);

const files = {}, jobs = [];
fs.mkdirSync(outDir, { recursive: true });
/* Each file carries its own stamp; the page refuses one whose stamp differs from start.bin's list: it belongs to another build. */
const write = (name, o) => {
  const body = JSON.stringify(o), stamp = crypto.createHash("sha256").update(body).digest("hex").slice(0, 12);
  const row = (files[name] = [stamp, 0]); /* the list keeps this order; sizes follow when the compression threads are done */
  jobs.push(gzip('{"stamp":"' + stamp + '",' + body.slice(1), { level: 9 }).then((z) => { row[1] = z.length; fs.writeFileSync(path.join(outDir, name + ".bin"), z); }));
};
const rest = months.map((m, k) => packs[k].i.filter((i) => !weekOf.has(i)));
[...weeks].sort((a, b) => (a[0] < b[0] ? -1 : 1)).forEach(([w, ns]) => {
  write("w-" + w, { M: membersOf(ns), P: pick(idsOf(ns)) });
  write("wu-" + w, pickUrls(idsOf(ns)));
});
months.forEach((m, k) => { write("r-" + m, { P: pick(rest[k]) }); write("ru-" + m, pickUrls(rest[k])); });
const spots = {};
months.forEach((m) => { const l = load("l-" + m); l.i.forEach((i, j) => {
  const n = (weekOf.has(i) ? "wl-" : "rl-") + bucket(i), o = (spots[n] = spots[n] || { i: [], l: [] }); o.i.push(i); o.l.push(l.l[j]); }); });
Object.keys(spots).sort().forEach((n) => write(n, spots[n]));

const all = core.E.map((e, n) => n), recent = all.filter((n) => built.recent[n]);
/* large blocks the home page does not read travel with the index */
const { E, ...small } = core, later = {};
["BGM", "BLIND", "LENS"].forEach((k) => { if (small[k]) later[k] = small[k]; delete small[k]; });
write("index", { D: later, R: rowsOf(all), T: built.index, P: pick(built.indexArts, true), U: pickUrls(built.indexArts) });
Promise.all(jobs).then(() => write("start", { ...small, ST: { files, later: Object.keys(later), nE: E.length, T: built.start, R: rowsOf(recent), M: membersOf(recent), P: pick(idsOf(recent).concat(built.startArts), true) } }));
