// node logo.cjs <siteDir> <outDir>  — checks the header, footer and compare logos in a browser; exits 1 on any failure
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const [siteDir, outDir] = process.argv.slice(2);
if (!siteDir || !outDir) { console.log("usage: node logo.cjs <siteDir> <outDir>"); process.exit(2); }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json" };
const root = path.resolve(siteDir), fails = [];
fs.mkdirSync(outDir, { recursive: true });
const srv = http.createServer((q, s) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f));
}).listen(0);
const url = (h) => `http://127.0.0.1:${srv.address().port}/${h}`;
const LIGHT = "rgb(255, 253, 247)", CREAM = "rgb(245, 240, 227)", INK = "rgb(27, 24, 19)";
const moved = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); return !e ? "missing" : getComputedStyle(e).transform; }, sel);
const theme = (page, t) => page.evaluate((v) => document.documentElement.setAttribute("data-theme", v), t);

async function open(browser, opts, hash = "#/yontem", before) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  if (before) await before(page);
  page.on("pageerror", (e) => fails.push(`page error: ${e.message}`));
  await page.goto(url(hash)); await page.waitForSelector(".xfoot-lg", { state: "attached" });
  /* the page opens with a short zoom (cm-intro); sizes measured during it are too small */
  await page.waitForFunction(() => !document.getAnimations().some((x) => x.animationName === "cm-intro" && x.playState === "running"));
  return page;
}

async function sizes(browser, widths, phone) {
  const page = await open(browser, { viewport: { width: widths[0], height: 844 }, hasTouch: phone, isMobile: phone });
  for (const w of widths) for (const t of ["light", "dark"]) {
    await page.setViewportSize({ width: w, height: 844 });
    await theme(page, t);
    const bad = (m) => fails.push(`header ${w}px ${t}: ${m}`);
    const r = await page.evaluate(() => {
      const b = document.querySelector(".brand"), svg = b.querySelector("svg"); if (!svg) return null;
      const box = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: q.width, h: q.height }; };
      const ids = [...document.querySelectorAll("[id^=lg]")].map((e) => e.id);
      const name = svg.querySelector(".lg-name"), shown = getComputedStyle(name).display !== "none";
      return { svg: box(svg), logo: box(b.querySelector(".xlogo")), brand: box(b), nav: box(document.getElementById("nav")), shown, scroll: document.documentElement.scrollWidth, win: innerWidth,
        tools: [...document.querySelectorAll(".navtools > *")].map(box).filter((q) => q.w), plate: getComputedStyle(svg.querySelector(".lg-plate")).fill,
        name: getComputedStyle(name).fill, dup: ids.filter((i, k) => ids.indexOf(i) !== k) };
    });
    if (!r) { bad("no drawn logo"); continue; }
    if (r.shown !== w >= 390) bad(`name ${r.shown ? "shown" : "hidden"}`);
    if (r.shown && r.svg.w < 204.5) bad(`logo with the name is ${r.svg.w} px wide`);
    if (r.brand.h < 44 || r.brand.w < 44) bad(`link is only ${r.brand.w}×${r.brand.h} px`);
    if (r.scroll > r.win) bad(`page is ${r.scroll} px wide`);
    for (const q of r.tools) if (q.r > r.win + .5 || q.l < r.logo.r - .5) bad(`a header control at ${Math.round(q.l)}–${Math.round(q.r)} leaves the window or covers the logo`);
    if (r.logo.t < r.nav.t || r.logo.b > r.nav.b) bad("logo is taller than the header");
    if (r.nav.h > 74) bad(`the menu wraps: header is ${r.nav.h} px high`);
    if (r.plate !== (t === "light" ? LIGHT : CREAM)) bad(`plate ${r.plate}`);
    if (r.name !== (t === "light" ? INK : CREAM)) bad(`name ${r.name}`);
    if (r.dup.length) bad(`repeated ids ${r.dup}`);
    await page.screenshot({ path: path.join(outDir, `header-${w}-${t}.png`), clip: { x: 0, y: 0, width: w, height: 120 } });
  }
  await page.context().close();
}

async function headerSlice(browser) {
  const up = ".brand .lg-up", bad = (m) => fails.push(`header slice: ${m}`);
  let page = await open(browser, { viewport: { width: 1280, height: 800 } });
  if (await moved(page, up) !== "none") bad("not closed at rest");
  await page.hover(".brand"); await page.waitForTimeout(400);
  if (["none", "missing"].includes(await moved(page, up))) bad("does not open under a mouse");
  const gap = await page.evaluate(() => document.querySelector(".pill-nav").getBoundingClientRect().left - Math.max(...[...document.querySelectorAll(".brand svg *")].map((e) => e.getBoundingClientRect().right)));
  if (!(gap > 0)) bad(`touches the menu (${gap} px)`);
  await page.screenshot({ path: path.join(outDir, "header-open.png"), clip: { x: 0, y: 0, width: 1280, height: 120 } });
  await page.mouse.move(640, 600); await page.waitForTimeout(400);
  if (await moved(page, up) !== "none") bad("does not close again");
  let ring = "none";
  for (let i = 0; i < 6 && ring === "none"; i++) { await page.keyboard.press("Tab"); ring = await page.evaluate(() => document.activeElement.matches(".brand") ? getComputedStyle(document.activeElement).outlineStyle + document.activeElement.getAttribute("aria-label") : "none"); }
  if (ring !== "solidÇapraz Manşet, giriş") bad(`keyboard focus: ${ring}`);
  await page.context().close();
  page = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.tap(".brand"); await page.waitForTimeout(400);
  if (await moved(page, up) !== "none") bad("stays open after a tap");
  if (!/#\/$/.test(page.url())) bad(`a tap went to ${page.url()}`);
  await page.context().close();
  page = await open(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
  await page.hover(".brand"); await page.waitForTimeout(200);
  if (await moved(page, up) !== "none") bad("moves with reduced motion");
  await page.context().close();
}

/* counts every time the footer logo opens, across page changes */
const watch = (page) => page.addInitScript(() => { window.opens = 0; addEventListener("scroll", () => { window.lastScroll = performance.now(); });
  new MutationObserver((l) => l.forEach((m) => { if (m.target.matches(".xfoot-lg.lg-open") && !/lg-open/.test(m.oldValue || "")) { window.opens++; window.still = performance.now() - (window.lastScroll || 0); window.seen = innerHeight - m.target.getBoundingClientRect().bottom; } }))
    .observe(document, { subtree: true, attributes: true, attributeFilter: ["class"], attributeOldValue: true }); });
const toFoot = (page) => page.evaluate(async () => { for (let i = 0; i < 12; i++) { scrollTo(0, document.documentElement.scrollHeight); await new Promise((r) => setTimeout(r, 100)); } });
const footState = (page) => page.evaluate(() => { const e = document.querySelector(".xfoot-lg"), g = e.querySelector("svg"), u = e.querySelector(".lg-up"); if (!u) return null;
  const q = g.getBoundingClientRect(); let o = 1; for (let n = g; n; n = n.parentElement) o *= +getComputedStyle(n).opacity;
  return { w: q.width, r: q.right, o, open: getComputedStyle(u).transform !== "none", plate: getComputedStyle(e.querySelector(".lg-plate")).fill, role: g.getAttribute("role"), name: g.getAttribute("aria-label"), svgs: e.querySelectorAll("svg").length,
    dup: [...document.querySelectorAll("[id^=lg]")].map((x) => x.id).filter((x, i, a) => a.indexOf(x) !== i), scroll: document.documentElement.scrollWidth, win: innerWidth }; });

async function footer(browser) {
  const bad = (m) => fails.push(`footer: ${m}`), page = await open(browser, { viewport: { width: 1280, height: 800 } }, "#/yontem", watch);
  if (!(await footState(page))) { bad("no drawn logo"); return page.context().close(); }
  await page.waitForFunction(() => window.ScrollTrigger && window.Lenis, null, { timeout: 45000 }).catch(() => bad("motion library did not start"));
  /* down slowly, like a reader: the one opening must not start before the whole logo is on screen */
  await page.evaluate(async () => { const e = document.querySelector(".xfoot-lg"); scrollBy({ top: e.getBoundingClientRect().top - innerHeight - 40, behavior: "instant" });
    for (let i = 0; i < 60 && !window.opens; i++) { scrollBy({ top: 10, behavior: "instant" }); await new Promise((r) => setTimeout(r, 40)); } });
  await page.waitForFunction(() => window.opens === 1, null, { timeout: 5000 }).catch(() => bad("does not open when it scrolls into view"));
  const seen = await page.evaluate(() => window.seen); if (!(seen >= 0)) bad(`opens with ${Math.round(-seen)} px of the logo still below the window`);
  const still = await page.evaluate(() => window.still); if (!(still > 100)) bad(`opens ${Math.round(still)} ms after the last scroll, while the page still moves`);
  await page.waitForTimeout(300); await page.screenshot({ path: path.join(outDir, "footer-open.png") });
  await page.waitForFunction(() => !document.querySelector(".xfoot-lg.lg-open"), null, { timeout: 5000 }).catch(() => bad("still open after 5 s"));
  await page.hover(".xfoot-lg svg"); await page.waitForTimeout(600); if (!(await footState(page)).open) bad("does not open under a mouse");
  await page.mouse.move(5, 5); await page.waitForTimeout(600); if ((await footState(page)).open) bad("does not close when the mouse leaves");
  await page.evaluate(() => { location.hash = "#/kurumlar"; }); await page.waitForTimeout(1500); await toFoot(page); await page.waitForTimeout(1000);
  const n = await page.evaluate(() => window.opens); if (n !== 1) bad(`opened ${n} times in one visit`);
  for (const w of [1280, 768, 390, 320]) for (const t of ["light", "dark"]) {
    await page.setViewportSize({ width: w, height: 800 }); await theme(page, t); await toFoot(page);
    const r = await footState(page);
    if (r.w < 287.5 || (w > 320 && r.w < 300)) bad(`${w}px: ${r.w} px wide`);
    if (r.r > r.win || r.scroll > r.win) bad(`${w}px: wider than the window`);
    if (r.plate !== CREAM) bad(`${t}: plate ${r.plate}`);
    if (r.role !== "img" || r.name !== "Çapraz Manşet" || r.svgs !== 1) bad(`accessible name or leftover drawing: ${JSON.stringify([r.role, r.name, r.svgs])}`);
    if (r.dup.length) bad(`repeated ids ${r.dup}`);
    await page.evaluate(() => scrollBy(0, document.querySelector(".xfoot-lg").getBoundingClientRect().top - 200)); await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(outDir, `footer-${w}-${t}.png`) });
  }
  await page.context().close();
}

/* the logo must be there, closed, when nothing may or can move */
async function footerStill(browser, why, opts, before) {
  const page = await open(browser, { viewport: { width: 1280, height: 800 }, ...opts }, "#/yontem", async (p) => { await watch(p); if (before) await before(p); });
  await toFoot(page); await page.waitForTimeout(1500);
  const r = await footState(page);
  if (!r || r.o !== 1 || r.open) fails.push(`footer, ${why}: ${JSON.stringify(r && [r.o, r.open])}`);
  await page.context().close();
}

/* menu titles: plain ink letters (cream in dark); red and blue edges only on the clicked one, and on the name only while pressed */
async function titles(browser) {
  const page = await open(browser, { viewport: { width: 1280, height: 800 } });
  const look = () => page.evaluate(() => { const hue = (v) => v === "none" ? "none" : v.includes("232, 85, 107") && v.includes("69, 134, 238") ? "both" : v;
    const ink = getComputedStyle(document.body).color, name = getComputedStyle(document.querySelector(".xlogo .lg-name"));
    return { plain: name.fill === ink && [...document.querySelectorAll(".xnav-a")].every((e) => getComputedStyle(e).color === ink), name: hue(name.filter),
      hued: [...document.querySelectorAll(".xnav-a")].filter((e) => hue(getComputedStyle(e).textShadow) === "both").map((e) => e.textContent).join() }; });
  const expect = async (when, name, hued) => { const r = await look(); if (!r.plain || r.name !== name || r.hued !== hued) fails.push(`titles, ${when}: ${JSON.stringify(r)}, expected name ${name}, hued "${hued}"`); };
  for (const t of ["light", "dark"]) { await theme(page, t); await expect(`${t} at rest`, "none", "Nasıl çalışır"); }
  await page.hover('.xnav-a[href="#/kurumlar"]'); await page.mouse.down(); await expect("Kurumlar pressed", "none", "Kurumlar,Nasıl çalışır");
  await page.mouse.up(); await page.waitForSelector('.xnav-a.on[href="#/kurumlar"]'); await expect("Kurumlar opened", "none", "Kurumlar");
  await page.hover(".brand"); await page.mouse.down(); await expect("logo pressed", "both", "Kurumlar"); await page.mouse.up();
  await page.context().close();
}

/* high contrast swaps the page background, so the name must take the system's text colour; print has no side padding to hang into */
async function modes(browser) {
  const page = await open(browser, { viewport: { width: 1280, height: 800 }, forcedColors: "active", colorScheme: "dark" });
  await theme(page, "light");
  const c = await page.evaluate(() => { const p = document.createElement("i"); p.style.color = "CanvasText"; document.body.append(p); return [getComputedStyle(document.querySelector(".xlogo .lg-name")).fill, getComputedStyle(p).color]; });
  if (c[0] !== c[1]) fails.push(`high contrast: name is ${c[0]}, text is ${c[1]}`);
  await page.emulateMedia({ media: "print", forcedColors: "none" });
  const left = await page.evaluate(() => getComputedStyle(document.querySelector(".xfoot-lg")).marginLeft);
  if (left !== "0px") fails.push(`print: footer logo hangs ${left}`);
  await page.context().close();
}

async function compare(browser) {
  const page = await open(browser, { viewport: { width: 390, height: 844 } }, "#/kurumlar?t=karsilastir&a=takvim&b=birgun");
  await page.waitForSelector(".xcmp-mark");
  for (const t of ["light", "dark"]) {
    await theme(page, t);
    const r = await page.evaluate(async () => { const e = document.querySelector(".xcmp-mark"); await e.decode().catch(() => {});
      e.scrollIntoView({ block: "center" }); return { n: e.naturalWidth, src: decodeURIComponent(e.src), alt: e.alt }; });
    /* Takvim is on the right (blue) and BirGün on the left (red), so the drawing's own red and blue must have swapped */
    if (!r.n) fails.push("compare mark does not load");
    const top = r.src.indexOf("#4586EE"), low = r.src.indexOf("#E8556B");
    if (top < 0 || low < top) fails.push("compare mark: outlet colours are not top blue, bottom red");
    await page.waitForTimeout(200); await page.screenshot({ path: path.join(outDir, `compare-390-${t}.png`) });
  }
  await page.context().close();
}

(async () => {
  const browser = await chromium.launch();
  await Promise.all([sizes(browser, [1280, 1081, 768], false), sizes(browser, [390, 375, 360, 320], true), headerSlice(browser),
    titles(browser), modes(browser), compare(browser), footer(browser), footerStill(browser, "libraries blocked", {}, (p) => p.route(/gsap|ScrollTrigger/, (r) => r.abort())), footerStill(browser, "reduced motion", { reducedMotion: "reduce" })]);
  await browser.close(); srv.close();
  console.log(fails.length ? fails.map((f) => "FAIL " + f).join("\n") : "logo: all checks passed");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
