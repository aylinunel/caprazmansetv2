/* Do two builds of the page show the same text and numbers?
     node site/tests/parity.cjs <siteA> <siteB> [route ...]
   Each address is opened cold (its own page load) in both, left to settle, every <details> opened, and the text of #app plus the
   internal links compared. Use it when a change must not move a number (first use: staged loading, ADR 0005). */
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path");
const ROUTES = ["#/", "#/olaylar", "#/olaylar?s=genis", "#/olaylar?t=kor", "#/olaylar?t=ilan", "#/konu?k=siyaset", "#/ara?q=deprem",
  "#/anlati", "#/anlati?v=ag", "#/oruntu", "#/oruntu?q=secim", "#/oruntu?q=dil", "#/oruntu?q=dil&f=dil-yz-kavram", "#/oruntu?q=anlati",
  "#/oruntu?q=hiz", "#/oruntu?q=sozcuk", "#/kurumlar", "#/kurumlar?t=liste&v=harita", "#/kurumlar?t=siyaset", "#/kurumlar?t=siyaset&v=belediye", "#/kurumlar?t=kayit",
  "#/kurumlar?t=karsilastir&a=takvim&b=birgun", "#/kurum?s=takvim", "#/kurum?s=aa", "#/kurum?s=cumhuriyet", "#/benim",
  "#/yontem", "#/yontem?s=veri", "#/yontem?s=kavramlar", "#/yontem?s=sinirlar", "#/yeni82", "#/yenilikler", "#/yonetim", "#/yok"];
const serve = (dir) => new Promise((ok) => { const s = http.createServer((q, r) => {
  const f = path.join(dir, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { "content-type": f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "text/javascript" : "application/octet-stream" }); r.end(e ? "" : b); });
}).listen(0, "127.0.0.1", () => ok([`http://127.0.0.1:${s.address().port}/index.html`, s])); });
async function read(browser, base, route) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" }), errs = [];
  page.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  await page.goto(base + route);
  let last = "", same = 0;
  for (let i = 0; i < 160 && same < 4 && !errs.length; i++) {
    await page.waitForTimeout(250);
    const t = await page.evaluate(() => {
      if (!window.CM_ART || document.getElementById("cm-load") || document.querySelector("[data-cm-wait]")) return "";
      document.querySelectorAll("#view details:not([open])").forEach((d) => { d.open = true; });
      return document.getElementById("app").textContent;
    }).catch(() => "");
    same = t && t === last ? same + 1 : 0; last = t;
  }
  const links = await page.evaluate(() => [...document.querySelectorAll('#app a[href^="#/"]:not([href^="#/git"])')].map((a) => a.getAttribute("href")));
  await page.close();
  return { text: last.replace(/\s+/g, " ").replace(/yaklaşık [\d,]+ MB/g, "… MB").trim() /* download sizes may differ */, links: links.join("\n"), errs };
}
if (require.main === module) (async () => {
  const [a, b, ...only] = process.argv.slice(2), routes = only.length ? only : ROUTES;
  const [ua, sa] = await serve(a), [ub, sb] = await serve(b), browser = await chromium.launch();
  let bad = 0;
  const queue = routes.slice();
  await Promise.all([0, 1].map(async () => { for (let r; (r = queue.shift());) {
    const [x, y] = [await read(browser, ua, r), await read(browser, ub, r)];
    let k = 0; while (k < x.text.length && x.text[k] === y.text[k]) k++;
    const ok = x.text === y.text && x.links === y.links && !y.errs.length; if (!ok) bad++;
    console.log((ok ? "same  " : "DIFFER") + " " + r + " (" + x.text.length + " characters)" + (x.text === y.text ? (x.links === y.links ? "" : " links differ") :
      "\n   A: …" + x.text.slice(Math.max(0, k - 60), k + 100) + "\n   B: …" + y.text.slice(Math.max(0, k - 60), k + 100)) + (y.errs.length ? "\n   B errors: " + y.errs.join(" | ") : ""));
  } }));
  await browser.close(); sa.close(); sb.close();
  console.log(bad ? bad + " of " + routes.length + " addresses differ" : "parity ok: " + routes.length + " addresses");
  process.exit(bad ? 1 : 0);
})();
