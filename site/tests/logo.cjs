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
  const gap = await page.evaluate(() => { const r = [...document.querySelectorAll(".brand svg *")].map((e) => e.getBoundingClientRect()).filter((q) => q.width);
    return { top: Math.min(...r.map((q) => q.top)), nav: document.querySelector(".pill-nav").getBoundingClientRect().left - document.querySelector(".brand").getBoundingClientRect().right }; });
  if (!(gap.nav > 0)) bad(`touches the menu (${gap.nav} px)`);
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

(async () => {
  const browser = await chromium.launch();
  await Promise.all([sizes(browser, [1280, 1081, 768], false), sizes(browser, [390, 375, 360, 320], true), headerSlice(browser)]);
  await browser.close(); srv.close();
  console.log(fails.length ? fails.map((f) => "FAIL " + f).join("\n") : "logo: all checks passed");
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
