// node scripts/make_thumb.cjs  — draws site/thumb/thumb-light.png and thumb-dark.png, the claude.ai preview of the published page.
// Rerun only when the logo or the tagline changes. Needs network once, for the Newsreader font.
const fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const site = path.join(__dirname, "..", "site"), out = path.join(site, "thumb");
const logo = JSON.parse(fs.readFileSync(path.join(site, "logo.json"), "utf8")).b1;
const fonts = fs.readFileSync(path.join(site, "head.html"), "utf8").match(/<link rel="stylesheet"[^>]*fonts\.googleapis\.com[^>]*>/)[0];
const THEMES = { light: { bg: "#F5F0E3", ink: "#1B1813", plate: "#FFFDF7", dot: "rgba(27,24,19,.13)" }, dark: { bg: "#1B1813", ink: "#F5F0E3", plate: "#F5F0E3", dot: "rgba(245,240,227,.13)" } };
const page = (t) => `<!doctype html><meta charset="utf-8">${fonts}<style>
  body{margin:0;width:1200px;height:630px;background:${t.bg};color:${t.ink};display:grid;place-content:center;justify-items:center;gap:26px;position:relative}
  body::before{content:"";position:absolute;inset:0;background:radial-gradient(circle,${t.dot} 1.6px,transparent 2px) 0 0/20px 20px;
    -webkit-mask:radial-gradient(ellipse 62% 62% at center,transparent 78%,#000 118%);mask:radial-gradient(ellipse 62% 62% at center,transparent 78%,#000 118%)}
  svg{width:960px;height:auto;display:block;overflow:visible;position:relative} .lg-plate{fill:${t.plate}} .lg-name{fill:${t.ink}}
  p{margin:0;font:500 50px Newsreader;position:relative}</style>${logo}<p>Aynı olay, farklı manşet.</p>`;

(async () => {
  const browser = await chromium.launch(), tab = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  fs.mkdirSync(out, { recursive: true });
  for (const [name, t] of Object.entries(THEMES)) {
    await tab.setContent(page(t), { waitUntil: "networkidle" });
    /* the loaded faces, not fonts.check(): check() also says yes to a font nobody declared */
    const ready = await tab.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => /Newsreader/.test(f.family) && f.status === "loaded"); });
    if (!ready) throw new Error("Newsreader did not load, so the tagline would use a stand-in font. Nothing was saved for " + name);
    await tab.screenshot({ path: path.join(out, `thumb-${name}.png`) });
  }
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
