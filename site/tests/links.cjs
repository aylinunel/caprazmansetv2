/* Every internal link opens a real page.  node site/tests/links.cjs <siteDir>   (about 1 minute)
   1. each outlet with headlines has a page under its own name;  2. links on the main pages point at events and outlets
   that exist;  3. nothing covers a link;  4. quoted event names are links. */
const fs = require("fs"), path = require("path"), http = require("http"), { chromium } = require("playwright");
const root = path.resolve(process.argv[2] || "public");
const ROUTES = ["#/", "#/olaylar", "#/olaylar?t=kor", "#/olaylar?t=ilan", "#/konu?k=ekonomi", "#/oruntu?q=genel", "#/oruntu?q=secim", "#/oruntu?q=dil", "#/oruntu?q=anlati",
  "#/oruntu?q=hiz", "#/oruntu?q=sozcuk", "#/oruntu?q=yz&g=medya&k=word-choice", "#/oruntu?q=yz&g=medya&k=emphasis-framing", "#/anlati?t=nasil", "#/anlati?t=sezon", "#/anlati?t=olay",
  "#/kurumlar", "#/kurumlar?t=karsilastir", "#/kurumlar?t=siyaset", "#/kurumlar?t=siyaset&v=belediye", "#/kurum?s=takvim", "#/benim", "#/yontem"];
(async () => {
  const srv = http.createServer((q, s) => {
    const f = path.join(root, decodeURIComponent(q.url.split("?")[0]));
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "content-type": { ".html": "text/html; charset=utf-8", ".js": "text/javascript" }[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f));
  }).listen(0);
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" }), fails = [];
  let at = "start"; page.on("pageerror", (e) => fails.push(`${at}: ${e.message}`));
  const go = async (h) => {
    at = h; await page.evaluate((x) => { location.hash = x; }, h);
    await page.waitForFunction((x) => location.hash && document.querySelector("#view h1, #view h2") && !document.querySelector("#view [data-cm-wait]"), h, { timeout: 30000 }).catch(() => fails.push(`${h}: did not finish loading`));
    await page.waitForTimeout(150);
  };
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`);
  await page.waitForSelector("#view h1", { timeout: 60000 });
  await page.evaluate(() => CM.loadAll());
  const outlets = await page.evaluate(() => [...new Set(CM.data.A.map((a) => a.s))].map((s) => [s, (CM.data.S.find((x) => x.s === s) || {}).n || (CM.data.SN || {})[s] || s]));
  if (outlets.length < 10) fails.push(`only ${outlets.length} outlets in the data`);
  for (const [s, n] of outlets) {
    await go("#/kurum?s=" + s);
    const h1 = await page.evaluate(() => (document.querySelector("#view h1") || {}).textContent);
    if (h1 !== n) fails.push(`#/kurum?s=${s}: heading "${h1}", expected "${n}"`);
  }
  /* a retired event's link leads to the event that took its headlines, or says what happened (D.GONE) */
  const gone = Object.entries(await page.evaluate(() => CM.data.GONE || {}));
  for (const [id, to] of [gone.find((g) => typeof g[1] === "string"), gone.find((g) => g[1][0] && typeof g[1] !== "string")].filter(Boolean)) {
    await go("#/olay?e=" + id); await page.waitForTimeout(500);
    const [hash, h1] = await page.evaluate(() => [location.hash, (document.querySelector("#view h1") || {}).textContent]);
    if (typeof to === "string" ? !hash.startsWith("#/olay?e=" + to) || /bulunamadı/.test(h1) : h1 !== "Bu olay artık listede yok") fails.push(`#/olay?e=${id}: retired link shows "${h1}" at ${hash}`);
  }
  let checked = 0;
  for (const r of ROUTES) {
    await go(r);
    const x = await page.evaluate(() => {
      const E = new Set(CM.data.E.map((e) => e.i)), S = new Set(CM.data.A.map((a) => a.s));
      const T = new Set(CM.data.E.filter((e) => e.t && e.t.length > 30).map((e) => e.t.slice(0, 30)));
      const V = document.getElementById("view"), as = [...V.querySelectorAll('a[href^="#/"]')], dead = [], under = [], plain = [];
      as.forEach((a) => {
        const h = a.getAttribute("href"), q = new URLSearchParams(h.split("?")[1] || ""), p = h.split("?")[0];
        if (p === "#/olay" && !E.has(q.get("e")) || p === "#/kurum" && !S.has(q.get("s"))) dead.push(h);
      });
      /* a card's stretched link must not lie over the card's other links */
      [...V.querySelectorAll(".xcard a:not(.xstretch), .xcard button")].slice(0, 12).forEach((a) => {
        a.scrollIntoView({ block: "center" });
        const b = a.getClientRects()[0]; if (!b || !b.width) return;
        const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        if (t && t !== a && !a.contains(t) && !t.contains(a)) under.push(a.textContent.trim().slice(0, 40));
      });
      V.querySelectorAll(".v7-claim, .v7-dt td").forEach((el) => {
        const w = document.createTreeWalker(el, 4); let n;
        while ((n = w.nextNode())) {
          const s = n.textContent.trim().replace(/^.*?“/, "");
          if (s.length >= 30 && T.has(s.slice(0, 30)) && !n.parentElement.closest("a")) plain.push(s.slice(0, 40));
        }
      });
      /* outlet names that lead to no page: comparison lines and tables (an outlet without headlines has none, and its own page does not link to itself) */
      const O = new Set([...S].filter((s) => !location.hash.endsWith("s=" + s)).map((s) => (CM.data.S.find((o) => o.s === s) || {}).n || (CM.data.SN || {})[s]));
      const names = [...V.querySelectorAll(".cm3-diff-s b, .v7-dt td:first-child")].map((el) => !el.querySelector("a") && el.textContent.trim()).filter((t) => O.has(t));
      return { names, n: as.length, dead: [...new Set(dead)], under, plain };
    });
    checked += x.n;
    if (x.dead.length) fails.push(`${r}: links to nothing: ${x.dead.slice(0, 5).join(" ")}`);
    if (x.under.length) fails.push(`${r}: covered links: ${x.under.slice(0, 5).join("; ")}`);
    if (x.names.length) fails.push(`${r}: ${x.names.length} outlet names without a link, e.g. ${x.names[0]}`);
    if (x.plain.length) fails.push(`${r}: ${x.plain.length} event names without a link, e.g. ${x.plain[0]}`);
  }
  await browser.close(); srv.close();
  console.log(`${outlets.length} outlets, ${ROUTES.length} pages, ${checked} links`);
  if (fails.length) { console.error("FAIL\n" + [...new Set(fails)].join("\n")); process.exit(1); }
  console.log("links ok");
})();
