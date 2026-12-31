// node smoke.cjs <siteDir> <outDir> [routes...]  — exits 1 on console error, h-scroll at 390px, or .v7-empty-bug
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const argv = process.argv.slice(2), ni = argv.indexOf("--expect-nav");
const expectNav = ni >= 0 ? argv.splice(ni, 2)[1] : null;
const evals = [];
for (let ei = argv.indexOf("--eval"); ei >= 0; ei = argv.indexOf("--eval")) { const v = argv.splice(ei, 2)[1], k = v.indexOf("|"); evals.push([v.slice(0, k), v.slice(k + 1)]); }
const clicks = [];
for (let ci = argv.indexOf("--click"); ci >= 0; ci = argv.indexOf("--click")) { const v = argv.splice(ci, 2)[1], k = v.indexOf(":"); clicks.push([v.slice(0, k), v.slice(k + 1)]); }
const [siteDir, outDir, ...argRoutes] = argv;
if (!siteDir || !outDir) { console.log("usage: node smoke.cjs <siteDir> <outDir> [routes...]"); process.exit(0); }
const ROUTES = argRoutes.length ? argRoutes : ["#/", "#/olaylar", "#/olay?e=s4374", "#/olay?e=s5031", "#/gundem?t=kor", "#/gundem?t=ortak", "#/gundem?t=once",
  "#/anlatim?t=yuklu", "#/anlatim?t=teknik", "#/anlatim?t=sozcuk", "#/anlatim?t=sorumlu", "#/siyaset?t=parti", "#/siyaset?t=belediye", "#/kurumlar", "#/kurum?s=takvim", "#/kurum?s=aa", "#/kurumlar?t=karsilastir&a=takvim&b=birgun", "#/karsilastir", "#/yontem", "#/ilan", "#/benim", "#/yonetim?t=bilissel", "#/anlati?t=nasil", "#/anlati?t=sezon", "#/anlati?t=olay", "#/yok", "#/git?a=yok"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".bin": "application/octet-stream", ".json": "application/json" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Re-read until ok(value) or ms pass: entrance and tint animations finish later on slow CI runners. Returns the last value. */
const settle = async (read, ok, ms = 8000) => { const end = Date.now() + ms; let v; while (!ok(v = await read()) && Date.now() < end) await sleep(400); return v; };
/* Poll the page until fn(arg) is truthy, up to ms; on timeout do nothing, so the assertion that follows reports the failure. */
const until = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).catch(() => {});
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const root = path.resolve(siteDir);
  const srv = http.createServer((q, s) => {
    const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
    if (!f.startsWith(root) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    s.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); s.end(fs.readFileSync(f));
  }).listen(0);
  const port = srv.address().port, browser = await chromium.launch(), fails = [];
  /* Route checks run in POOL browser contexts at once; each context has its own storage, so they cannot see each other. */
  const POOL = 3, jobs = [];
  for (const route of ROUTES) for (const w of [1280, 390]) for (const theme of ["light", "dark"]) jobs.push([route, w, theme]);
  /* Event page: step one side of the comparison to another outlet with buttons, arrow keys and a sideways swipe. */
  const stepper = async (w) => {
    const tag = `outlet steps ${w}`, touch = w === 390, ctx = await browser.newContext({ viewport: { width: w, height: 844 }, hasTouch: touch, isMobile: touch });
    const page = await ctx.newPage(), bad = (m) => fails.push(`${tag}: ${m}`);
    page.on("pageerror", (e) => bad(`pageerror ${e.message}`));
    await page.goto(`http://127.0.0.1:${port}/index.html#/olay?e=s4374`);
    await page.waitForFunction(() => document.getElementById("spwrap") && !document.getElementById("app").classList.contains("intro"), null, { timeout: 60000 });
    await sleep(1500);
    const read = () => page.evaluate(() => {
      const v = (i) => document.getElementById(i), up = (s) => s.toLocaleUpperCase("tr"), f = document.activeElement, sh = document.querySelector("#spwrap [data-share]").getAttribute("data-share");
      return { a: v("spA").value, b: v("spB").value, opts: [...v("spA").options].map((o) => o.value), n: history.length, hash: location.hash, share: sh, say: v("spsay") ? v("spsay").textContent : null,
        named: ["spA", "spB"].every((id, i) => ((document.querySelectorAll("#spcard .xvs-o")[i] || {}).textContent || "").startsWith(up(v(id).selectedOptions[0].textContent.split(" · ")[0]) + " · ")),
        nav: document.querySelectorAll("#spcard [data-step]").length, focus: [...document.querySelectorAll("#spcard [data-step]")].indexOf(f), link: [...document.querySelectorAll("#spcard .xvs-t a")].indexOf(f), y: scrollY };
    });
    const next = (r, side, d) => { const l = r.opts.filter((s) => s !== (side ? r.a : r.b)); return l[(l.indexOf(side ? r.b : r.a) + d + l.length) % l.length]; };
    /* act, then compare with what the list order says */
    const check = async (name, side, d, act) => {
      const r = await read(); await act(); await sleep(250); const s = await read(), k = side ? "b" : "a", o = side ? "a" : "b", want = d ? next(r, side, d) : r[k];
      if (s[k] !== want || s[o] !== r[o]) bad(`${name}: ${r.a}/${r.b} became ${s.a}/${s.b}, expected side ${k} = ${want}`);
      if (!s.named) bad(`${name}: the panel names other outlets than the selects`);
      if ("#" + s.share !== s.hash) bad(`${name}: address ${s.hash}, share link ${s.share}`);
      if (d && s.hash.includes("&a=") && !s.hash.endsWith(`&a=${s.a}&b=${s.b}`)) bad(`${name}: address does not hold the pair: ${s.hash}`);
      if (s.n !== r.n) bad(`${name}: history grew from ${r.n} to ${s.n}`);
      if (d && (!s.say || s.say === r.say)) bad(`${name}: change not announced`);
      return s;
    };
    if ((await read()).nav !== 4) { bad("no previous/next buttons"); await ctx.close(); return; }
    const btn = (i) => page.locator("#spcard [data-step]").nth(i), press = (i) => touch ? btn(i).tap() : btn(i).click();
    for (const i of [1, 0, 3, 2]) {
      await btn(i).scrollIntoViewIfNeeded(); await sleep(300);
      const y = (await btn(i).boundingBox()).y;
      for (let j = 0; j < 3; j++) {
        const s = await check(`button ${i}`, i >> 1, i % 2 ? 1 : -1, () => press(i));
        if (s.focus !== i) bad(`button ${i}: focus moved to ${s.focus}`);
        const y2 = (await btn(i).boundingBox()).y; if (Math.abs(y2 - y) > 1.5) bad(`button ${i}: moved ${y2 - y}px`);
      }
    }
    if (!touch) {
      await btn(2).focus();
      for (const [key, d] of [["ArrowRight", 1], ["ArrowLeft", -1]]) await check(`${key} on a button`, 1, d, () => page.keyboard.press(key));
      const on = await page.evaluate(() => { const l = document.querySelector("#spcard .xvs-t a"); l.focus(); return +!!l.closest(".xvs-p").previousElementSibling; });   /* a coded headline can lack a link */
      if ((await check("ArrowRight on a headline", on, 1, () => page.keyboard.press("ArrowRight"))).link !== 0) bad("focus left the headline");
      await check("Shift+ArrowRight", 0, 0, () => page.keyboard.press("Shift+ArrowRight"));
      await page.locator("#spwrap [data-share]").focus(); await check("ArrowRight outside the panel", 0, 0, () => page.keyboard.press("ArrowRight"));
      const y = (await read()).y; await btn(0).focus(); await page.keyboard.press("ArrowDown"); await sleep(600);
      if ((await read()).y <= y) bad("ArrowDown no longer scrolls the page");
    } else {
      const cdp = await ctx.newCDPSession(page);
      const swipe = async (i, dx, dy) => {
        await page.locator("#spcard .xvs-p").nth(i).evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await sleep(300);
        const t = await page.locator("#spcard .xvs-t").nth(i).boundingBox(), x = t.x + t.width / 2, y = t.y + 12;
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let j = 1; j <= 8; j++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + dx * j / 8, y: y + dy * j / 8 }] }); await sleep(16); }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };
      await check("swipe left on side 1", 0, 1, () => swipe(0, -110, 8));
      await check("swipe right on side 2", 1, -1, () => swipe(1, 110, -8));
      await check("short swipe", 0, 0, () => swipe(0, -25, 0));
      await check("diagonal swipe", 0, 0, () => swipe(0, -70, -90));
      await page.locator("#spcard .xvs-p").first().evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); const y = (await read()).y;
      await check("vertical swipe", 0, 0, () => swipe(0, 6, -160)); await sleep(400);
      if ((await read()).y - y < 60) bad("a vertical swipe on the panel does not scroll the page");
    }
    /* The data has no event below five outlets: cut one down to three, then two. */
    for (const n of [3, 2]) {
      const id = await page.evaluate((k) => {
        const D = CM.data, lean = new Set(D.S.filter((s) => s.lean != null).map((s) => s.s)), coded = JSON.stringify(D.N);
        const e = D.E.find((x) => !coded.includes(x.i) && !x.cut && x.s.filter((s) => lean.has(s)).length >= 3); if (!e) return null;
        e.cut = 1; e.s = e.s.filter((s) => lean.has(s)).slice(0, k); location.hash = "#/olay?e=" + e.i; return e.i;
      }, n);
      await until(page, (k) => document.querySelectorAll("#spA option").length === k, n); await sleep(600);
      const r = await read();
      if (r.opts.length !== n) { bad(`could not stage an event with ${n} outlets (${id}: ${r.opts.length})`); continue; }
      if (r.nav !== (n > 2 ? 4 : 0)) bad(`${n} outlets: ${r.nav} step buttons`);
      if (n > 2) { await check("3 outlets, next", 0, 1, () => press(1)); await check("3 outlets, back", 0, -1, () => press(0)); }
      else if (!touch) { await page.locator("#spcard .xvs-t a").first().focus(); await check("2 outlets, ArrowRight", 0, 0, () => page.keyboard.press("ArrowRight")); }
    }
    await ctx.close();
  };
  let started = 0;
  const one = async ([route, w, theme]) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 800 } });
    await ctx.addInitScript((t) => { try { localStorage.setItem("yh-theme", t); } catch (e) {} }, theme);
    const page = await ctx.newPage(), tag = `${route} ${w} ${theme}`;
    page.on("pageerror", (e) => fails.push(`${tag}: pageerror ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") fails.push(`${tag}: console ${m.text()}`); if (/Too many active WebGL contexts/.test(m.text())) fails.push(`${tag}: WebGL context leak: ${m.text()}`); });
    await page.goto(`http://127.0.0.1:${port}/index.html${route}`);
    await sleep(started++ < POOL ? 9000 : 2500); /* the first wave loads cold */
    await until(page, () => !document.querySelector("[data-cm-wait]"), null, 30000);
    await page.waitForFunction(() => !document.getElementById("app").classList.contains("intro"), null, { timeout: 6000 }).catch(() => {}); /* measure after the intro zoom */
    if (w === 390 && await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fails.push(`${tag}: horizontal scroll`);
    const polish = await page.evaluate(() => {
      const all = (s) => [...document.querySelectorAll(s)], bad = [];
      const wks = all(".v7-weeks .chip").map((b) => +b.dataset.w.slice(1));
      if (wks.some((n, i) => i && n > wks[i - 1])) bad.push("weeks are not newest first");
      if (all(".xbar i span").some((s) => s.getBoundingClientRect().right > s.parentElement.getBoundingClientRect().right + 0.5)) bad.push("coverage bar label cut");
      if (all(".xtab, .subtab").some((t) => /\p{L}\d/u.test(t.textContent))) bad.push("tab count glued to its label");
      const on = document.querySelector(".v7-vsw [aria-current]"), off = document.querySelector(".v7-vsw a:not([aria-current])");
      if (on && off && getComputedStyle(on).backgroundColor === getComputedStyle(off).backgroundColor) bad.push("view switch does not show the active view");
      const n = document.querySelector("#mnote + .xtopics");
      if (n && n.getBoundingClientRect().top - n.previousElementSibling.getBoundingClientRect().bottom < 8) bad.push("notice touches the first card");
      return bad;
    });
    if (polish.length) fails.push(`${tag}: ${polish.join(", ")}`);
    /* a pin-spacer around most of the page goes stale when late sections grow it (footer overlapped content on Partiler) */
    if (w === 1280 && await page.evaluate(() => [...document.querySelectorAll(".pin-spacer")].some((e) => e.offsetHeight > 0.6 * document.documentElement.scrollHeight))) fails.push(`${tag}: a pin spans most of the page`);
    /* links that leave the site carry "↗" (styles.css); in-site ones do not. textContent never sees it, so headlines compare and copy as before */
    const marks = await page.evaluate(() => [...document.querySelectorAll("#view a[href]")].filter((a) =>
      /^(https?:|#\/git\?)/.test(a.getAttribute("href")) !== getComputedStyle(a, "::after").content.includes("↗") || a.textContent.includes("↗") ||
      /^(https?:|#\/git\?)/.test(a.getAttribute("href")) && /flex|grid/.test(getComputedStyle(a).display))  /* flex would set the mark apart as its own column */
      .map((a) => a.getAttribute("href").slice(0, 40) + " " + a.textContent.trim().slice(0, 24)));
    if (marks.length) fails.push(`${tag}: ${marks.length} link(s) with a wrong outbound mark: ${marks.slice(0, 4).join(" | ")}`);
    if (route === "#/olay?e=s4374" && !(await page.evaluate(() => !!document.querySelector('.xart-t[href^="http"], .xart-t[href^="#/git?"]') && !!document.querySelector('#view a[href^="#/"]:not([href^="#/git?"])')))) fails.push(`${tag}: outbound mark check has no outbound and in-site link to compare`);
    if (w === 390) {
      /* Touch targets: every a/button/[role=link]/summary in #view is >= 44x44, unless inline text in a paragraph (.lnk, .gl always allowed). */
      const small = await settle(() => page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll("#view a, #view button, #view [role=link], #view summary")) {
          if (el.closest(".lnk, .gl, [hidden]") && (el.matches(".lnk, .gl") || el.closest("[hidden]"))) continue;
          /* EXEMPT: a.xstretch's ::after covers its whole card, so the card is the hit area */
          const r = (el.matches("a.xstretch") ? el.closest(".xcard, .v7-fc") || el : el).getBoundingClientRect();
          if (!r.width || !r.height || el.offsetParent === null && getComputedStyle(el).position !== "fixed") continue;
          if (r.width >= 43.5 && r.height >= 43.5) continue;
          const p = el.closest("p, li, dd, figcaption, .sub, .lede");
          if (p && p !== el && getComputedStyle(el).display === "inline" && p.textContent.replace(el.textContent, "").trim().length > 12) continue; // inline text link
          /* EXEMPT_SMALL: add selectors here only with a comment saying why 44px is impossible */
          out.push((el.tagName + "." + (el.className || "").toString().split(" ")[0] + " " + el.textContent.trim().slice(0, 24) + " " + Math.round(r.width) + "x" + Math.round(r.height)));
        }
        return out;
      }), (v) => !v.length);
      /* EXEMPT: #/yonetim is the dense admin review table, out of scope for the phone pass (spec section 7); it still gets the no-overflow rule below */
      if (small.length && !route.startsWith("#/yonetim")) fails.push(`${tag}: ${small.length} touch target(s) < 44px: ${[...new Set(small)].slice(0, 6).join(" | ")}`);
      const wide = await page.evaluate(() => [...document.querySelectorAll("#view *")].filter((e) => {
        const r = e.getBoundingClientRect(); if (!(r.width && (r.right > innerWidth + 1 || r.left < -1)) || getComputedStyle(e).position === "fixed") return false;
        /* wide content is fine inside its own scrolling or clipping box */
        for (let a = e.parentElement; a && a.id !== "view"; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") return false;
        return true;
      }).slice(0, 3).map((e) => e.tagName + "." + e.className));
      if (wide.length) fails.push(`${tag}: element wider than viewport: ${wide.join(" | ")}`);
    }
    if (expectNav && w === 1280) {
      const got = (await page.$$eval(".xnav-l a", (as) => as.map((a) => a.textContent.trim()))).join(",");
      if (got !== expectNav) fails.push(`${tag}: nav "${got}" != "${expectNav}"`);
    }
    if (route === "#/olaylar") {
      /* marked words: a row for each outlet that has one, never an empty row; whole words of at most two per outlet */
      const d = await page.evaluate(() => ({ cards: document.querySelectorAll(".xcard:not(.compact)").length, two: [...document.querySelectorAll(".cm3-diff")].filter((p) => p.children.length === 2).length,
        bad: [...document.querySelectorAll(".cm3-diff")].filter((p) => !p.children.length || [...p.children].some((s) => { const n = s.querySelectorAll("mark.mw").length; return n < 1 || n > 2 || /—/.test(s.textContent); })).length }));
      if (!d.cards || !d.two || d.bad) fails.push(`${tag}: marked-word rows: ${JSON.stringify(d)}`);
    }
    if (route === "#/olaylar" && w === 1280 && theme === "light") {
      /* the bare address opens on the last 7 days behind a removable chip; one tap shows the whole period */
      const def = () => page.evaluate(() => [location.hash, +document.querySelector("#fcount").textContent.replace(/\D/g, ""), document.querySelectorAll("#fchips .xfchip").length, (document.querySelector('#fchips [data-fx=""]') || {}).textContent || ""]);
      const d0 = await def(); await page.click('#fchips [data-fx=""]'); const d1 = await def();
      if (d0[0] !== "#/olaylar" || d0[2] !== 1 || d0[3] !== "Bütün dönem" || d1[0] !== "#/olaylar?t=liste" || d1[2] !== 0 || !(d1[1] > d0[1])) fails.push(`${tag}: default week: ${d0} then ${d1}`);
      await page.evaluate(() => { location.hash = "#/yontem"; }); await until(page, () => !document.querySelector("#fcount"));
      await page.evaluate(() => { location.hash = "#/olaylar"; }); await until(page, () => document.querySelector("#fcount") && document.querySelector("#fcount").textContent);
      /* filters live in the address: they survive a reload, and the plain #name a shared link carries restores the same view */
      const view = () => page.evaluate(() => [location.hash, document.querySelector("#fcount").textContent, document.querySelector("#fq").value, document.querySelector("#fmin").value, document.querySelector('[data-fv2="table"]').getAttribute("aria-pressed")].join("|"));
      const n0 = await page.evaluate(() => history.length);
      await page.fill("#fq", "ankara"); await page.click("#fbtn"); await page.selectOption("#fmin", "8"); await page.click('[data-fv2="table"]');
      const v0 = await view(), n1 = await page.evaluate(() => history.length);
      if (!v0.startsWith("#/olaylar?t=liste&q=ankara&min=8&view=table|") || n1 !== n0) fails.push(`${tag}: filters not kept in the address, or new history entries (${n0} to ${n1}): ${v0}`);
      await page.reload(); await until(page, () => document.querySelector("#fcount") && document.querySelector("#fcount").textContent);
      if (await view() !== v0) fails.push(`${tag}: after reload ${await view()}, want ${v0}`);
      await page.evaluate(() => { location.hash = "#/yontem"; }); await until(page, () => !document.querySelector("#fcount"));
      await page.evaluate(() => { location.hash = "#olaylar-t-liste-q-ankara-min-8-view-table"; }); await until(page, () => document.querySelector("#fcount") && document.querySelector("#fcount").textContent);
      if (await view() !== v0) fails.push(`${tag}: shared name gave ${await view()}, want ${v0}`);
    }
    if (route.startsWith("#/olaylar?t=liste&f=konu") && w === 1280) {
      /* the topic link lands on the topic select; every other filter waits behind one button; chips undo filters one by one */
      const st = () => page.evaluate(() => { const q = (s) => document.querySelector(s); return { n: q("#fcount").textContent, chips: document.querySelectorAll("#fchips .xfchip").length,
        btn: q("#fbtn").textContent, open: !q("#fpanel").hidden && q("#fbtn").getAttribute("aria-expanded") === "true", focus: document.activeElement.id || document.activeElement.dataset.fx }; });
      const s0 = await st();
      if (s0.focus !== "ftopic" || s0.open || s0.chips) fails.push(`${tag}: topic link landed wrong: ${JSON.stringify(s0)}`);
      await page.selectOption("#ftopic", { index: 1 });
      const s1 = await st();
      if (s1.n === s0.n || s1.chips !== 1) fails.push(`${tag}: topic did not change event count (${s0.n}) or add a chip (${s1.chips})`);
      await page.click("#fbtn"); await page.selectOption("#fmin", "8"); await page.selectOption("#fvmin", "10");
      const s2 = await st();
      if (!s2.open || s2.chips !== 3 || !/2 etkin/.test(s2.btn)) fails.push(`${tag}: filter panel or count wrong: ${JSON.stringify(s2)}`);
      await page.click("#fchips [data-fx=topic]");
      const s3 = await st();
      if (s3.chips !== 2 || s3.focus !== "min" || await page.inputValue("#ftopic")) fails.push(`${tag}: removing a chip: ${JSON.stringify(s3)}`);
      await page.fill("#fq", "zzqxw");
      const empty = await page.$eval("#flist", (e) => e.textContent);
      if (!/zzqxw/.test(empty) || !/≥ 8 kurum/.test(empty)) fails.push(`${tag}: empty result does not name its filters: ${empty}`);
      await page.click("#flist [data-fx]");
      const s4 = await st();
      if (s4.n !== s0.n || s4.chips || s4.focus !== "fbtn") fails.push(`${tag}: clearing all: ${JSON.stringify(s4)}, want ${s0.n}`);
    }
    if (route.startsWith("#/olay?e=")) {
      // 8.2: every AI finding is an evidence card with exactly one "AI hipotezi" stamp, and no line reports a zero as a result.
      const hasYz = await page.evaluate(() => { const d = document.querySelector('details.v7-deep[data-deep="yz"]'); if (d) d.open = true; return !!d; });
      if (hasYz) await sleep(400);   // the block builds on first open
      const rv = await page.evaluate(() => {
        const fs = [...document.querySelectorAll(".v7-grp .ai-card")];
        const bad = fs.filter((f) => { const b = [...f.querySelectorAll(".yz-badge")]; return b.length !== 1 || b[0].textContent.trim() !== "AI hipotezi" || !b[0].title; }).length;
        const line = (document.querySelector(".rv-line") || {}).textContent || "";
        return { n: fs.length, bad, zero: /(^|\D)0 bulgu/.test(line), line };
      });
      if (hasYz && !rv.n) fails.push(`${tag}: AI review block opened but no finding rendered`);
      // Medyanın oyunları comes first; without a media review it says "incelenemedi" rather than showing an empty group.
      const grp = await page.evaluate(() => [...document.querySelectorAll(".v7-grp")].map((g) => [g.dataset.grp, g.textContent.includes("incelenemedi"), g.querySelectorAll(".ai-card").length]));
      if (hasYz && (!grp.length || grp[0][0] !== "medya")) fails.push(`${tag}: Medyanın oyunları group is not first`);
      if (hasYz && grp[0] && !grp[0][1] && !grp[0][2]) fails.push(`${tag}: empty Medyanın oyunları group without an incelenemedi note`);
      if (route === "#/olay?e=s5031") {   // every live finding of both passes is shown (pending media cards stay in Yönetim)
        const want = await page.evaluate(() => [DATA.BG, DATA.BGM].reduce((n, B) => {
          const x = B && B.events.find((ev) => ev.event === "s5031");
          return n + (x && x.status === "review_complete" ? x.supported.length + x.uncertain.length : 0); }, 0));
        if (!want || rv.n !== want) fails.push(`${tag}: expected the ${want} live findings of s5031, saw ${rv.n}`);
      }
      if (rv.bad) fails.push(`${tag}: ${rv.bad} of ${rv.n} AI finding(s) without exactly one review badge`);
      if (rv.zero) fails.push(`${tag}: review line reports a zero count`);
      if (w === 1280 && theme === "light") console.log(`review status on ${route}: ${rv.n} findings; ${rv.line}`);
      const ok = await page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        const seq = [q(".xstory .xh1") || q(".phead"), q(".xspwrap"), q(".v7-kisaca"), q("#alist"), q(".v7-time")]
          .concat([...document.querySelectorAll("details.v7-deep")], [q(".v7-outsec")]);
        const nm = ["header", ".xspwrap", ".v7-kisaca", "#alist", ".v7-time", "deep", "deep", "deep", "deep", ".v7-outsec"];
        let prev = null;
        for (let i = 0; i < seq.length; i++) {
          if (!seq[i]) { if (i < 5 || i === seq.length - 1) return "missing " + nm[i]; continue; }
          if (prev && !(prev.compareDocumentPosition(seq[i]) & 4)) return "order wrong at " + nm[i];
          prev = seq[i];
        }
        if (document.querySelectorAll("details.v7-deep").length > 3) return "more than 3 deep rows";
        for (const i of document.querySelectorAll(".xbar.big i")) {
          const sp = i.querySelector("span"); if (!sp || sp.offsetParent === null) continue;
          const a = sp.getBoundingClientRect(), b = i.getBoundingClientRect();
          if (a.left < b.left - 0.5 || a.right > b.right + 0.5) return "coverage bar label clipped: " + sp.textContent;
        }
        /* the bar shares cover placed outlets only: the note and the bar's name say so exactly when some have no placement */
        const m = q(".xstory").textContent.match(/kurum verdi · (\d+) sol, (\d+) merkez, (\d+) sağ(, \d+ yerleşimsiz)?/), note = (q(".xbar-n") || {}).textContent || "";
        if (m && note !== (m[4] ? `yerleşimi bilinen ${+m[1] + +m[2] + +m[3]} kurum içinde` : "")) return "coverage bar note: " + note;
        if (!q(".xbar.big").getAttribute("aria-label").endsWith(note || "kurum")) return "coverage bar name";
        const sh = q(".xspwrap h2"), coded = !!q(".xspwrap .xvs-n");
        if (!sh || sh.textContent.trim() !== (coded ? "En uzak iki anlatı" : "En soldaki ve en sağdaki kurum")) return "split block title";
        if (document.querySelectorAll(".xspwrap .xvs-t").length !== 2) return "side-by-side panel needs two headlines";
        const shown = [...document.querySelectorAll(".xspwrap .xvs-o")].map((o) => o.textContent.split(" · ")[0]);
        if (["spA", "spB"].some((id, i) => { const s = document.getElementById(id); return s.selectedOptions[0].textContent.split(" · ")[0].toLocaleUpperCase("tr") !== shown[i]; })) return "pickers name other outlets than the panel";
        if (coded && document.querySelectorAll(".xspwrap .xvs-r").length < 2) return "furthest narratives without their rows";
        if (!/Başka iki kurumu karşılaştır/.test(q(".xspwrap").textContent)) return "picker label";
        const tab = +q('[data-as="all"] .num').textContent, links = document.querySelectorAll("#alist a.xart-t").length;
        if (links !== tab) return `headline list links ${links} of ${tab} headlines`;
        if ([...document.querySelectorAll("#alist details.xart-g")].some((d) => d.querySelectorAll("a.xart-t").length < 2)) return "headline group with fewer than 2 headlines";
        if (!q("#asort") || q("#asort").value !== "lean") return "headline sort not lean";
        if (!/kurum verdi · \d+ sol, \d+ merkez, \d+ sağ/.test(q(".xstory").textContent)) return "header count line";
        for (const el of document.querySelectorAll("[data-cm3], .cm3-voices, .cm3-counter, .xvoices"))
          if (el.compareDocumentPosition(q(".v7-kisaca")) & 4) return "v3 block before kisaca: " + el.className;
        const yz = [].map.call(document.querySelectorAll(".yz"), (x) => x.textContent).join(" ");
        return /bağlam gerekli|desteklendi|inceleyiciler ayrıştı/.test(yz) ? "status label in .yz" : "ok";
      });
      if (ok !== "ok") fails.push(`${tag}: ${ok}`);
      if (route === "#/olay?e=s4374" && theme === "light") await stepper(w);
    }
    if (["#/gundem?t=kor", "#/gundem?t=once", "#/anlatim?t=yuklu", "#/siyaset?t=parti", "#/siyaset?t=belediye"].includes(route)) { /* guess first: the answer waits, one press shows it, and the question is asked once */
      const look = () => page.evaluate(() => { const s = document.querySelector(".v7-find:has(.gs)"), c = s && s.querySelector(".v7-claim"); return !s ? "none" : [!!s.querySelector(".gs-ask"), getComputedStyle(c).visibility, c.offsetHeight > 0, /Önce tahmin edin/.test((document.querySelector(`[data-or-a="${s.id}"]`) || {}).textContent) ? "kept" : "told", (s.querySelector(".gs-a") || {}).textContent || "", document.querySelectorAll(".gs-ask").length].join("|"); });
      const ask = await look();
      if (await page.$(".gs-ask")) { await page.focus(".gs-ask input"); await page.keyboard.press("ArrowRight"); await page.click("[data-gs-go]"); }
      const ans = await look(); await page.reload(); await until(page, () => document.querySelector(".v7-find .v7-claim")); await sleep(1500); const again = await look();
      if (ask !== "true|hidden|false|kept||1" || !/^false\|visible\|true\|told\|Tahmininiz %51, yanıt %\d+\.\|0$/.test(ans) || again !== ans) fails.push(`${tag}: guess first: ${ask} / ${ans} / ${again}`);
    }
    if (route === "#/anlatim?t=yuklu") {   // an outlet without a placement never looks like the centre, and the legend names its look
      const bad = await page.evaluate(() => {
        const row = (k) => document.querySelector(`.vz-r[data-k="${k}"] .vz-d`), key = (document.querySelector("#cmean .vz-key") || {}).textContent || "";
        const css = getComputedStyle(document.documentElement), col = (k) => css.getPropertyValue(k).trim();
        if (!row("aksam") || !row("mynet")) return "no row for aksam (unplaced) or mynet (centre)";
        if (!row("aksam").classList.contains("o") || row("mynet").classList.contains("o")) return "unplaced outlet is not a hollow dot";
        if (!col("--none") || col("--none") === col("--mid")) return "unplaced colour equals the centre";
        return key.includes("yerleşimsiz") ? "" : "legend lacks yerleşimsiz: " + key;
      });
      if (bad) fails.push(`${tag}: ${bad}`);
    }
    if (route === "#/kurumlar") {
      const [n, all] = await page.evaluate(() => [document.querySelectorAll("#kp-liste a").length, Object.keys(window.CM.data.T.STAT).length]);
      if (n !== all) fails.push(`${tag}: the picker lists ${n} of ${all} outlets`);
    }
    if (/^#\/(gundem|anlatim|siyaset)\?t=/.test(route)) {   /* one shape: question, short answers, then every finding under its own question */
      const bad = await page.evaluate(() => {
        const heads = [...document.querySelectorAll(".or-q")], rows = [...document.querySelectorAll("[data-or-go]:not(.or-jump a, .or-next a)")];
        const bar = document.querySelectorAll(".or-jump a").length;
        if (bar && (bar !== heads.length || document.querySelectorAll(".or-next a").length !== heads.length - 1)) return `question bar ${bar}, next links for ${heads.length} findings`;
        if (!document.querySelector(".phead h1 + .lede")) return "no question with a line under it";
        if (!heads.length || rows.length !== heads.length) return `${rows.length} short answers for ${heads.length} findings`;
        for (const [i, h] of heads.entries()) {
          const f = h.querySelector(".v7-find"), q = h.querySelector("h2").textContent, r = rows.find((x) => x.dataset.orGo === f.id);
          if (!r || !r.textContent.includes(q)) return `no short answer for "${q}"`;
          if (!h.querySelector(".p-kick").textContent.startsWith(`${i + 1} · `)) return `"${q}" is not number ${i + 1}`;
        }
        const a = [...document.querySelectorAll("[data-or-a]")].find((x) => !x.textContent.trim() || /…$|NaN|undefined/.test(x.textContent));
        return a ? `empty or broken answer: ${a.dataset.orA} "${a.textContent}"` : "";
      });
      if (bad) fails.push(`${tag}: page shape: ${bad}`);
    }
    if (route === "#/gundem?t=ortak" || route === "#/kurumlar?t=karsilastir&a=takvim&b=birgun") {   /* a short answer only scrolls: the address keeps its other parts, the focus follows, and the address opens at the finding */
      const id = route.startsWith("#/gundem") ? "secim-gundem" : "genel-kurum", want = route + "&f=" + id, land = () => page.evaluate((i) => {
        const h = document.getElementById(i).closest(".or-q").querySelector("h2"), n = document.querySelector("header, .xnav").getBoundingClientRect();
        return [location.hash, Math.round(h.getBoundingClientRect().top), document.activeElement === h].join("|"); }, id);
      const ok = (x) => x[0] === want && +x[1] > 60 && +x[1] < 320;
      await page.click(`[data-or-go="${id}"]`); const a = (await land()).split("|");
      await page.reload(); await until(page, (i) => document.getElementById(i) && !document.querySelector("[data-cm-wait]"), id, 20000); await sleep(1500); const b = (await land()).split("|");
      if (!ok(a) || a[2] !== "true" || !ok(b)) fails.push(`${tag}: jump to a finding: ${a} / opened: ${b}`);
      await page.evaluate((r) => { location.hash = r; scrollTo(0, 0); }, route); await sleep(800);
    }
    if (/^#\/(gundem|anlatim|siyaset)\?t=/.test(route)) {
      const bad = await page.evaluate(() => {
        const fs = [...document.querySelectorAll(".v7-find")];
        if (fs.length < 2) return `only ${fs.length} .v7-find`;
        if (fs.some((f) => !((f.querySelector(".v7-means") || {}).textContent || "").replace("Bu ne anlama geliyor.", "").trim())) return "empty .v7-means";
        const v = document.querySelector(".v7-viz");
        if (!v || !v.querySelector("[data-go],[data-tip],[data-vtip],.vz-dp,.vz-lp")) return "first .v7-viz has no interactive mark";
        if (/bağlam gerekli/i.test(document.body.innerText)) return "text 'bağlam gerekli'";
        const stat = /φ|ρ| r = | p = |%95 (güven|CI)|%95’lik|güven aralığı|PCA|Mantel|binom|Wilson|permütasyon/;
        for (const f of fs) {
          const c = (f.querySelector(".v7-claim") || {}).textContent || "";
          if (stat.test(c)) return `#${f.id} claim has a statistical term: ${c.slice(0, 90)}`;
          if (/NaN|undefined/.test(c)) return `#${f.id} claim has NaN/undefined`;
          if (!f.querySelector(".v7-read")) return `#${f.id} has no .v7-read caption`;
          if (f.querySelector(".v7-viz").querySelector(".vz-r,.vz-dp,.vz-lp,.g6-box,.fig-body,.or-sc,.or-bar") && !f.querySelector(".v7-tbl table")) return `#${f.id} chart has no .v7-tbl table`;
        }
        return "";
      });
      if (bad) fails.push(`${tag}: finding ${bad}`);
    }
    if (route === "#/kurum?s=takvim" && w === 1280 && theme === "light") {
      for (const key of ["arts", "evs"]) {
        const sel = `details[data-lazy="${key}"]`;
        if (!(await page.$(sel))) { fails.push(`${tag}: missing ${key} row`); continue; }
        if (await page.$eval(sel + " .v7-lz", (e) => e.childElementCount)) fails.push(`${tag}: ${key} built before open`);
        await page.click(sel + " summary"); await until(page, (s) => document.querySelector(s + " .v7-lz").childElementCount, sel);
        if (!(await page.$eval(sel + " .v7-lz", (e) => e.childElementCount))) fails.push(`${tag}: ${key} row empty after open`);
      }
    }
    if (route === "#/kurum?s=takvim") {
      /* single-source lens: heading, slice switch, one row per measure shown, one AI badge in the extra-findings box, slice switch changes the distance */
      const bad = await page.evaluate(() => {
        const s = document.querySelector("section.lens"); if (!s) return "no section.lens";
        if (s.querySelector("h2").textContent.trim() !== "Bu kaynağı tek başına okusaydınız") return "wrong h2";
        if (![...s.querySelectorAll(".lens-sw button")].some((b) => b.textContent.trim() === "Bütün sezon")) return "no Bütün sezon button";
        if (!s.querySelectorAll(".lens-row").length) return "no .lens-row";
        if (s.querySelectorAll(".lens-ai .yz-badge").length !== 1) return "need exactly one AI hipotezi badge in .lens-ai";
        return "";
      });
      if (bad) fails.push(`${tag}: lens ${bad}`);
      if (w === 1280 && theme === "light") {
        const d0 = await page.$eval(".lens-dist", (e) => e.textContent);
        await page.evaluate(() => [...document.querySelectorAll(".lens-sw button")].find((b) => b.textContent.trim() === "Eylül").click()); await sleep(300);
        const d1 = await page.$eval(".lens-dist", (e) => e.textContent);
        if (d0 === d1) fails.push(`${tag}: lens-dist did not change for the Eylül slice (${d0})`);
      }
    }
    if (route === "#/kurum?s=aa") {
      const bad = await page.evaluate((reason) => {
        if (document.querySelector("section.lens")) return "excluded outlet has a lens section";
        const n = document.querySelector(".lens-none"); return n && n.textContent.trim() === reason ? "" : "lens-none missing or not the registry reason";
      }, JSON.parse(fs.readFileSync(path.join(__dirname, "../../data/reference/lens-groups.json"), "utf8")).exclude.aa);
      if (bad) fails.push(`${tag}: lens ${bad}`);
    }
    if (route === "#/kurumlar" && w === 1280 && theme === "light" && !(await page.evaluate(() => document.querySelectorAll(".lens-rl li a").length >= 3))) fails.push(`${tag}: lens ranking missing`);
    if (route.startsWith("#/kurum?s=")) {
      const bad = await page.evaluate(() => {
        const n = document.querySelectorAll('.v7-kurum-lines a:is([href^="#/gundem"],[href^="#/anlatim"])').length;
        if (n < 4) return `only ${n} links to findings`;
        if (document.querySelectorAll(".v7-kurum-lines .yz").length !== 1) return "need exactly one .yz";
        if (/bağlam gerekli|desteklendi/i.test(document.querySelector(".v7-kurum-lines").textContent)) return "status word in lines";
        return "";
      });
      if (bad) fails.push(`${tag}: kurum ${bad}`);
    }
    if (route === "#/yontem") {   /* it once loaded the whole archive, 54 MB: one week file, its example's, is enough */
      const packs = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => /\/[wr]-20/.test(n)).length);
      if (packs > 1) fails.push(`${tag}: the method page loaded ${packs} headline files`);
    }
    if (route === "#/yontem" && !(await page.evaluate(() => document.body.textContent.includes("Bu veriyle ölçülemiyor") && document.body.textContent.includes("niyet hakkında bir şey söylemez")))) fails.push(`${tag}: method page lacks the Medyanın oyunları lists`);
    if (route === "#/yontem" && !(await page.evaluate(() => document.body.textContent.includes("bütün AI bulguları hipotez olarak gösterilir")))) fails.push(`${tag}: method page lacks the 8.2 explanation of how AI findings are shown`);
    if (route === "#/yontem") {
      const l = await page.evaluate(() => [...document.querySelectorAll('[data-ch="veri"] a[href^="#/yeni"]')].map((a) => a.getAttribute("href")).join());
      if (l !== "#/yeni82,#/yenilikler") fails.push(`${tag}: release notes links under Veri: "${l}"`);
    }
    if (route === "#/yok" || route === "#/git?a=yok") {
      /* R8: its own page inside the shell, with search and a way home, and no nav item marked current */
      const want = route === "#/yok" ? "Sayfa bulunamadı" : "Haber bulunamadı";
      const got = await page.evaluate(() => [(document.querySelector("#view h1") || {}).textContent, document.title.split(" · ")[0],
        !!document.getElementById("nav") && !!document.querySelector("footer"), document.querySelectorAll('[aria-current="page"], .xnav-a.on, .mobmenu .is-active').length,
        !!document.querySelector('#view a[href="#/"]'), location.hash]);
      if (got.join("|") !== [want, want, true, 0, true, route].join("|")) fails.push(`${tag}: not-found page (h1, title, shell, current, home link, hash): ${got.join("|")}`);
      await page.fill("#view input[type=search]", "deprem").catch((e) => console.log(tag, e.message)); await page.press("#view input[type=search]", "Enter").catch((e) => console.log(tag, e.message));
      await until(page, () => document.querySelector("#sq"));
      const q = await page.evaluate(() => [location.hash, (document.querySelector("#sq") || {}).value].join("|"));
      if (q !== "#/ara?q=deprem|deprem") fails.push(`${tag}: search box gave ${q}`);
    }
    if (route === "#/yok" && w === 1280 && theme === "light") {
      /* valid, old and shared addresses and in-page anchor names never reach the not-found page */
      const open = async (h) => {
        await page.evaluate((x) => { location.hash = x; }, h); await sleep(700); await until(page, () => !document.querySelector("[data-cm-wait]"), null, 20000);
        return page.evaluate(() => (document.querySelector("#view h1, #view h2") || {}).textContent || "");
      };
      for (const h of ["", "#/", "#/olaylar", "#/gundem", "#/anlatim", "#/siyaset", "#/olaylar?t=kor", "#/oruntu", "#/oruntu?q=yz", "#/oruntu?q=constructor&f=__proto__", "#/kurumlar?t=siyaset&v=belediye", "#/olaylar?t=ilan", "#/benim?t=denge", "#/anlati", "#/kurumlar?t=partiler", "#/yontem", "#/oruntu?q=hiz",
        "#/ara", "#/kurum?s=aa", "#/olay?e=s4374", "#/yonetim", "#/yenilikler", "#/yeni82", "#/?shadow=1", "#/bulgular", "#/yz", "#/yanlilik", "#/harita", "#/karsilastir", "#/ilan",
        "#olay-s4374", "#olaylar-t-kor", "#kurumlar-t-partiler", "#view", "#bu-hafta"]) {
        const t = await open(h);
        if (!t || /bulunamadı/.test(t)) fails.push(`${tag}: "${h}" shows "${t}"`);
      }
      for (const h of ["#/yok", "#/olaylar/yok", "#/git", "#/git?a=constructor"]) {
        const t = await open(h);
        if (!/bulunamadı/.test(t)) fails.push(`${tag}: "${h}" shows "${t}", want a not-found page`);
      }
      /* the skip link moves focus and leaves the page and address alone */
      const before = await open("#/olaylar");
      await page.focus(".skip"); await page.keyboard.press("Enter"); await sleep(700);
      const after = await page.evaluate(() => [location.hash, (document.querySelector("#view h1, #view h2") || {}).textContent, document.activeElement.id].join("|"));
      if (after !== `#/olaylar|${before}|view`) fails.push(`${tag}: skip link gave ${after}`);
      /* a known story whose links cannot load keeps the loading message */
      const dctx = await browser.newContext(), dp = await dctx.newPage();
      await dp.route(/\/data\/[wr]u-/, (r) => r.abort());
      const id = await page.evaluate(() => Object.keys(window.CM_ART)[0]);
      await dp.goto(`http://127.0.0.1:${port}/index.html#/git?a=${encodeURIComponent(id)}`);
      await until(dp, () => /açılamadı/.test(document.body.textContent), null, 30000);
      if (!(await dp.evaluate(() => /Haber bağlantısı açılamadı/.test(document.body.textContent)))) fails.push(`${tag}: a failed link load lost its message`);
      await dctx.close();
    }
    if (route.startsWith("#/yontem")) {
      const bad = await page.evaluate((r) => {
        const ids = ["veri", "olay", "dil", "anlati", "yz", "yzicerik", "turkiye", "kavramlar", "sinir", "kaynak"];
        const miss = ids.filter((i) => !document.getElementById(i));
        if (miss.length) return "missing section ids " + miss.join(",");
        const yz = [].map.call(document.querySelectorAll(".yz"), (x) => x.textContent).join(" ");
        if (/bağlam gerekli|desteklendi|inceleyiciler ayrıştı/i.test(yz + " " + document.querySelector(".xpaper").textContent)) return "status label on page";
        const tb = [...document.querySelectorAll(".v7-tr-block")];
        if (tb.length < 9) return `only ${tb.length} .v7-tr-block`;
        if (tb.some((b) => [...b.querySelectorAll("dt")].map((d) => d.textContent).join("|") !== "Sorun|Ne yaptık|Sınır" || [...b.querySelectorAll("dd")].some((d) => d.textContent.trim().length < 20))) return "tr-block parts incomplete";
        if (/NaN|undefined|\[object/.test(document.querySelector(".v7-tr").textContent)) return "NaN/undefined in tr blocks";
        const cs = document.querySelectorAll(".v7-concept").length;
        if (cs < 129) return `only ${cs} .v7-concept`;
        if (document.querySelectorAll(".v7-concept .yz-badge").length < 1) return "no yz badge in concepts";
        document.querySelector(".v7-concept .yz-badge").click();   // the stamp opens its glossary popup, not the card it sits in
        const pop = document.querySelector(".v7-concept .gl-pop"), dlg = document.getElementById("mdlB");
        if (!pop || !document.querySelector(".ym " + "#" + pop.querySelector("a").getAttribute("href").split("s=")[1])) return "badge popup or its link target missing";
        if (dlg && dlg.textContent) return "badge click opened the concept card";
        document.body.click(); if (document.querySelector(".gl-pop")) return "badge popup does not close";
        return "";
      }, route);
      if (bad) fails.push(`${tag}: yontem ${bad}`);
      if (route === "#/yontem?s=kavramlar") {
        const all = await page.evaluate(() => [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).length);
        await page.fill("#cq", "kisiye saldiri"); await until(page, (a) => [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).length !== a, all);
        const n = await page.evaluate(() => [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).length);
        if (n < 1 || n > 20) fails.push(`${tag}: folded search 'kisiye saldiri' shows ${n}`);
        await page.fill("#cq", ""); await page.click('.v7-cl-chips [data-tier="detected"]'); await until(page, () => [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).length && [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).every((c) => c.dataset.tier === "detected"));
        const d = await page.evaluate(() => [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).every((c) => c.dataset.tier === "detected") && [...document.querySelectorAll(".v7-concept")].filter((c) => !c.hidden).length);
        if (!d) fails.push(`${tag}: tier chip filter wrong`);
        await page.click('.v7-cl-chips [data-tier="all"]');
      }
    }
    if (route === "#/ilan") {
      const ov = await page.evaluate(() => ({ line: !!document.querySelector(".vz-line"), rows: !!document.querySelector(".vz .vz-r"), cv: [...document.querySelectorAll("canvas.vz-cv")].map((c) => c.width > 0 && !!c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 3 && v)) }));
      if (!ov.line || !ov.rows || !ov.cv.length || !ov.cv.every(Boolean)) fails.push(`${tag}: ilan overview missing .vz-line / .vz lollipop / painted canvas.vz-cv ${JSON.stringify(ov)}`);
      const rows = async (t, ready) => { await page.fill("#ilanq", t); await until(page, ready); return page.evaluate(() => [document.querySelectorAll(".v7-ilan-row").length, (document.querySelector("#ilanres") || {}).textContent || ""]); };
      const [n] = await rows("icra", () => document.querySelectorAll(".v7-ilan-row").length);
      if (n < 1) fails.push(`${tag}: ilan 'icra' gives no .v7-ilan-row`);
      const [, txt] = await rows("zzzz", () => ((document.querySelector("#ilanres") || {}).textContent || "").includes("eşleşen ilan"));
      if (!txt.includes("Bu aramayla eşleşen ilan bizim derlemimizde yok. Resmî ilanların tamamı için ilan.gov.tr adresine bakabilirsiniz.")) fails.push(`${tag}: ilan empty-state text missing`);
      await rows("", () => document.querySelectorAll(".v7-ilan-row").length);
      if (w === 390 && await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fails.push(`${tag}: ilan horizontal scroll after typing`);
    }
    if (/^#\/anlati(\?|$)/.test(route)) {
      await until(page, () => !document.querySelector(".cz .ai-wait"));
      const bad = await page.evaluate(async () => {
        const q = (s) => document.querySelector(s);
        const ph = q(".phead"); if (!ph || ph.querySelector("p:not(.v7-period, .an-help), details, section, .lede, .p-lead") || !ph.querySelector(".eyebrow") || !ph.querySelector("h1")) return "phead must hold only eyebrow, h1, the coded-weeks note and the link to the explainer";
        const page = new URLSearchParams(location.hash.split("?")[1] || "").get("t"), kind = ["nasil", "sezon", "olay"].includes(page) ? page : "olay";
        const sub = q(".subtab.on"), want = { sezon: "Sezon haritası", olay: "Olay haritası" }[kind];
        if ((sub ? sub.textContent : undefined) !== want) return `sub-tab should be ${want}, is ${sub && sub.textContent}`;
        if (!!q('.an-help a[href="#/anlati?t=nasil"]') === (kind === "nasil")) return "each map links to the explainer, the explainer not to itself";
        const pill = q(".xnav-a.on"); if (!pill || pill.textContent !== "Olaylar") return "nav pill should be Olaylar";
        const chart = (k) => {
          const b = q(`.cz[data-cz=${k}]`); if (!b) return `no .cz ${k}`;
          if (k === "ornek") {
            const n = b.querySelectorAll(".cz-row").length;
            if (n < 2 || b.querySelectorAll(".cz-plot path[d]").length !== n) return "ornek: every outlet needs its row and its thread";
            if (b.querySelectorAll("[aria-current=step]").length !== 1) return "ornek: needs one current step";
          } else if (!b.querySelector(".cz-fr") || b.querySelectorAll(".cz-fr[aria-pressed=true]").length !== 1 || b.querySelectorAll(".cz-ink .two b").length !== 2) return "bulgu: needs one chosen finding, read out with both shares";
          return b.nextElementSibling.querySelector("table") ? "" : `${k} has no table twin`;
        };
        if (kind === "nasil") {
          if (!q(".an-room .an-h") || document.querySelectorAll(".an-ideas>li").length < 3 || !q(".an-room .an-ex")) return "reading room incomplete";
          const cz = chart("ornek"); if (cz) return cz;
          const dd = [...document.querySelectorAll(".an-room details.an-dd summary")].map((s) => s.textContent).join("|");
          if (dd !== "Veri nereden geliyor?|Dokuz boyut ne demek?|Nasıl okunur|Neyi göstermez?") return "deep-dives: " + dd;
          if (document.querySelectorAll(".an-toc a").length !== 2) return "explainer must link to the two map pages";
          if (q("#an-season") || q("#an-flow") || q("#v7-flow")) return "maps must not be on the explainer";
        }
        if (kind === "sezon") {
          for (const id of ["an-season", "an-time"]) if (!document.getElementById(id)) return "missing #" + id;
          const cz = chart("bulgu"); if (cz) return cz;
          for (const id of ["an-rep", "an-skip", "an-timeline"]) { const f = document.getElementById(id); if (!f) return "missing #" + id; if (!f.querySelector(".v7-tbl table")) return `#${id} has no table twin`; }
          if (!q("#an-time .an-led")) return "chart marks missing";
          if (q(".an-room")) return "explainer must not be on the season page";
        }
        if (kind === "olay") {
          for (const id of ["an-event", "an-matrix", "an-flow"]) if (!document.getElementById(id)) return "missing #" + id;
          if (!q("#an-flow svg .an-rb") || !q("#an-matrix table.an-mx td .an-cell")) return "chart marks missing";
          if (!q("#v7-flow svg, #v7-map table, .g6-box")) return "Akış/Ağ/Tablo view missing";
          if (!q("#an-flow .v7-tbl table")) return "#an-flow has no table twin";
          const order = ["#an-event", ".an-brief", ".an-ix", "#an-cmp", ".an-vs", ".an-split", "#an-paths", "#v7-flow, #v7-map, .g6-box", "#an-flow", "#an-nine", "#an-matrix", "#an-week"].map((s) => q(s));
          if (order.some((x, i) => !x || (i && !(order[i - 1].compareDocumentPosition(x) & 4)))) return "sections missing or out of order";
          for (const x of document.querySelectorAll(".an-ix button")) if (!document.getElementById(x.dataset.goId)) return "index points nowhere: " + x.textContent;
          if (!!q("#an-ai") !== !!q('.an-ix [data-go-id="an-ai"]')) return "AI review and its index entry disagree";
          const dq = q(".an-q"); dq.open = true;
          if (dq.querySelectorAll(".an-ans dd > span").length !== dq.querySelectorAll(".an-dts .an-dt").length) return "a question names other outlets than it draws";
          dq.open = false;
          const hit = q(".nflow-hit");
          if (hit) { hit.dispatchEvent(new PointerEvent("pointerenter")); const on = document.querySelectorAll(".nflow-path.on").length; hit.dispatchEvent(new PointerEvent("pointerleave")); if (on !== 1 || q(".nflow-path.on, .nflow-path.dim")) return "line chart does not answer beside a line"; }
          const mb = q(".an-mbox"), over = mb.scrollWidth > mb.clientWidth + 2;
          if (mb.classList.contains("is-r") !== over) return "table edge fade wrong at rest";
          mb.style.scrollBehavior = "auto"; mb.scrollLeft = mb.scrollWidth; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          if (mb.classList.contains("is-r")) return "table edge fade hides the last column"; mb.scrollLeft = 0;
        }
        if (/NaN|undefined|\[object/.test(q("#view").textContent)) return "NaN/undefined on page";
        return "";
      });
      if (bad) fails.push(`${tag}: anlati ${bad}`);
      if (route === "#/anlati?t=sezon" && w === 1280 && theme === "light") { /* the editor's reviews arrive after the first draw: a rejected story leaves the season's numbers */
        const p2 = await page.context().newPage();
        await p2.addInitScript(() => {
          window.claude = { use: async (k) => k === "user" ? { isOwner: async () => false } : { collection: () => ({ onSnapshot: (cb) => { window.__reviews = cb; } }) } };
        });
        await p2.goto(page.url()); await p2.waitForFunction(() => window.__reviews && document.querySelector("#an-season .an-sub"), null, { timeout: 60000 });
        const events = () => p2.evaluate(() => parseInt(document.querySelector("#an-season .an-sub").textContent, 10)), n0 = await events();
        await p2.evaluate(() => { const k = CM.data.NW.filter((x) => x.k !== "v1" && x.keys.length).pop().keys[0]; window.__reviews({ docs: [{ id: "narr__" + k, data: () => ({ status: "rejected" }) }] }); });
        const n1 = await settle(events, (n) => n === n0 - 1);
        if (n1 !== n0 - 1) fails.push(`${tag}: a rejected story still counts in the season (${n0} -> ${n1})`);
        await p2.close();
      }
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      if (await page.$(".cz1")) { /* walk the three steps, open an outlet, close it with Escape */
        for (const n of [2, 3, 1]) {
          await page.locator(`.cz-steps [data-go="${n}"]`).click(); await sleep(700);
          if (await page.getAttribute(".cz1", "data-step") !== String(n) || await wide()) fails.push(`${tag}: example step ${n} does not show, or scrolls sideways`);
        }
        await page.locator(".cz-row").last().click();
        if (await page.locator(".cz-sheet dd").count() !== 9) fails.push(`${tag}: example outlet sheet does not list nine answers`);
        await page.keyboard.press("Escape");
        if (await page.locator(".cz-sheet:visible").count()) fails.push(`${tag}: Escape does not close the outlet sheet`);
      }
      if (await page.$(".cz2")) { /* choosing the last finding changes what the panel reads */
        const said = await page.textContent(".cz2 .cz-ink h4");
        await page.locator(".cz-fr").last().click(); await sleep(300);
        if (await page.textContent(".cz2 .cz-ink h4") === said || await wide()) fails.push(`${tag}: choosing a finding does not change the panel, or it scrolls sideways`);
      }
    }
    /* Broadsheet components each page must carry (spec §5), by route prefix */
    const KINDS = { "#/kurum?s=": "head lead tickets scene cascade", "#/gundem?t=": "head scene", "#/anlatim?t=": "head scene", "#/ilan": "head tickets scene cascade" };
    const want = Object.keys(KINDS).find((p) => p.endsWith("=") ? route.startsWith(p) : route === p);
    if (want) {
      const miss = await page.evaluate((ks) => ks.split(" ").filter((k) => !document.querySelector(`#view [data-m=${k}]`)), KINDS[want]);
      if (miss.length) fails.push(`${tag}: missing [data-m] ${miss.join(",")}`);
    }
    if (route.startsWith("#/yontem")) {
      /* methodology page: no motion hooks; chapter panels (one visible), a 13-entry chapter nav, prev/next, deep links open their chapter */
      const q = await page.evaluate(() => {
        const ps = [...document.querySelectorAll(".ym-panel")], vis = ps.filter((p) => !p.hidden && p.offsetParent !== null);
        const nums = [...document.querySelectorAll(".ym-panel>h2.ym-h:not(.ym-ch0)")];
        return { m: document.querySelectorAll("#view [data-m]").length, bad: document.querySelectorAll("#view .p-cap,#view .ayn,#view .p-glass,#view .panel.xwalk-s").length,
          panels: ps.length, vis: vis.length, chap: vis[0] && vis[0].dataset.ch, toc: document.querySelectorAll(".ym-toc a").length,
          on: [...document.querySelectorAll(".ym-toc a.on")].map((a) => a.getAttribute("href")),
          h2: nums.length === 12 && nums.every((h, i) => h.textContent.startsWith((i + 1) + ".")),
          pn: vis[0] ? vis[0].querySelectorAll(".ym-pn a").length : 0, nextHref: vis[0] && (vis[0].querySelector(".ym-pn .next") || {}).getAttribute && vis[0].querySelector(".ym-pn .next").getAttribute("href") };
      });
      if (q.m || q.bad) fails.push(`${tag}: yontem has motion/press components ${JSON.stringify(q)}`);
      if (!q.h2 || q.toc !== 13 || q.panels !== 13 || q.vis !== 1 || q.on.length !== 1 || q.pn < 1) fails.push(`${tag}: yontem chapter layout wrong ${JSON.stringify(q)}`);
      const wantCh = { "#/yontem": "cm3method", "#/yontem?s=sozluk": "sozluk", "#/yontem?s=kaynak": "kaynak" }[route];
      if (wantCh && q.chap !== wantCh) fails.push(`${tag}: deep link opened ${q.chap}, wanted ${wantCh}`);
      if (route === "#/yontem") {
        if (q.chap === "cm3method" && (q.pn !== 1 || !/s=veri$/.test(q.nextHref || ""))) fails.push(`${tag}: first chapter should have only a next link to veri ${JSON.stringify(q)}`);
        await page.evaluate(() => document.querySelector(".ym-pn .next").click()); await until(page, () => location.hash === "#/yontem?s=veri" && document.activeElement && document.activeElement.tagName === "H2");
        const n2 = await page.evaluate(() => ({ chap: [...document.querySelectorAll(".ym-panel")].filter((p) => !p.hidden).map((p) => p.dataset.ch).join(), hash: location.hash, focus: document.activeElement && document.activeElement.tagName }));
        if (n2.chap !== "veri" || n2.hash !== "#/yontem?s=veri" || n2.focus !== "H2") fails.push(`${tag}: next button ${JSON.stringify(n2)}`);
      }
      /* every legacy s= anchor still lands in a chapter that contains it */
      if (route === "#/yontem?s=sozluk") {
        const miss = await page.evaluate(() => ["cm3method", "cm3status", "skayit", "sv5", "s3", "s5", "sinir", "kaynak", "yz", "kavramlar", "sozluk", "veri", "olay", "dil", "anlati", "yzicerik", "turkiye", "kapsama"].filter((id) => { const e = document.getElementById(id); return e && !e.closest(".ym-panel"); }));
        if (miss.length) fails.push(`${tag}: anchors outside a chapter ${miss.join(",")}`);
      }
    }
    if (await page.$(".xtick")) fails.push(`${tag}: .xtick present`);
    if (route === "#/") {
      const q = (f, a) => page.evaluate(f, a);
      /* the masthead runs from edge to edge without spilling; four steps in order, each with its rung on the ladder */
      const m = await q(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".hm-mast h1")); const b = r.getBoundingClientRect();
        return { l: b.left, r: innerWidth - b.right, h1: document.querySelector(".hm-mast h1").textContent, over: document.documentElement.scrollWidth > innerWidth,
          steps: [...document.querySelectorAll("[data-hm-go]")].map((a) => a.dataset.hmGo).join(), there: [...document.querySelectorAll("[data-hm-go]")].every((a) => document.getElementById(a.dataset.hmGo)),
          top: document.querySelectorAll(".hm-lead,.hm-rest li").length,
          news: [...document.querySelectorAll(".hm-end a")].map((a) => a.getAttribute("href")).join(), foot: (document.querySelector(".xfoot-b .mono") || {}).textContent, text: document.querySelector(".hm").innerText }; });
      if (m.l < 0 || m.r < 0 || w > 860 && m.l + m.r > w * .08) fails.push(`${tag}: masthead does not fill the window: left ${m.l}, right ${m.r}`);
      if (m.h1 !== "Aynı olay, farklı manşet.") fails.push(`${tag}: masthead reads "${m.h1}"`);
      if (m.over) fails.push(`${tag}: home horizontal scroll`);
      if (m.steps !== "hm-kelime,hm-olay,bu-hafta,hm-donem" || !m.there || m.top !== 10) fails.push(`${tag}: home steps wrong: ${JSON.stringify({ ...m, text: 0 })}`);
      if (m.news !== "#/olaylar,#/yontem,#/anlatim?t=teknik&f=dil-yz-kavram") fails.push(`${tag}: home end links wrong: ${m.news}`);
      if (!/^\d\.\d · statik anlık görüntü · \d{4}-\d\d-\d\d$/.test(m.foot)) fails.push(`${tag}: footer lacks the version or the build date: ${m.foot}`);
      if (/NaN|undefined|\[object|" \+ /.test(m.text)) fails.push(`${tag}: homepage text shows leaked code`);
      /* the two sentences: one shown at a time, the button names it, nothing moves */
      const st = () => q(() => ({ on: [...document.querySelectorAll(".hm-s")].map((x) => getComputedStyle(x).visibility === "visible").join(), press: [...document.querySelectorAll("[data-hm-read]")].map((b) => b.getAttribute("aria-pressed")).join(),
        y: document.querySelector(".hm-score").getBoundingClientRect().top + scrollY, marks: document.querySelectorAll(".hm-word mark.mw").length }));
      for (const k of [0, 1]) { const y = (await st()).y; await page.click(`[data-hm-read="${k}"]`); const s = await st(), want = k ? "false,true" : "true,false";
        if (s.on !== want || s.press !== want || s.y !== y || !s.marks) fails.push(`${tag}: sentence ${k}: ${JSON.stringify(s)}, was at ${y}`); }
      /* a chip puts its own headline in the panel */
      const say = await q(() => { const b = [...document.querySelectorAll("[data-hm-say]")].pop(); b.click(); const a = CM.data.ART[b.dataset.hmSay]; return [document.querySelector("#hm-say .hm-phl").textContent === a.t, b.getAttribute("aria-pressed"), document.querySelectorAll('[data-hm-say][aria-pressed="true"]').length].join(); });
      if (say !== "true,true,1") fails.push(`${tag}: outlet chip: ${say}`);
      /* every compared pair is at most 12 hours apart */
      const far = await q(() => { const H = CM.data.T.home, A = CM.data.ART; return [H.twin, H.gap].concat(H.top.map((t) => t[1])).filter(Boolean).filter((p) => Math.abs(Date.parse(A[p.a].d) - Date.parse(A[p.b].d)) > 432e5).length; });
      if (far) fails.push(`${tag}: ${far} pairs more than 12 hours apart`);
      if (w === 1280 && theme === "light") {
        await page.click('[data-hm-go="bu-hafta"]'); await sleep(2200);
        const go = await q(() => [Math.round(document.getElementById("bu-hafta").getBoundingClientRect().top), location.hash, document.documentElement.classList.contains("lenis")]);
        if (Math.abs(go[0]) > 90 || go[1] !== "#/" || !go[2]) fails.push(`${tag}: ladder did not glide to the week with Lenis (top, hash, lenis): ${go}`);
      }
      /* the week chart: one dot per event, none outside the chart; a press picks the nearest event and the panel names it, the keys go from most outlets to fewest */
      await (await page.$(".hm-wkc")).scrollIntoViewIfNeeded(); await until(page, () => document.querySelector(".hm-wkr") && CM.data.E.length && true); await sleep(300);
      const wk = () => q(() => { const p = document.querySelector(".hm-wk .hm-day"), i = document.querySelector(".hm-wkc input"), t = (p.querySelector("h3 a") || {}).textContent; return { t, n: parseInt(p.querySelector(".hm-big").textContent), v: +i.value, says: !!t && i.getAttribute("aria-valuetext").startsWith(t) }; });
      const all = await q(() => { const b = document.querySelector(".hm-wks").getBoundingClientRect(), c = [...document.querySelectorAll(".hm-wks circle:not(.hm-wkr)")]; return [c.length === CM.data.T.home.n, c.every((x) => { const r = x.getBoundingClientRect(); return r.left >= b.left && r.right <= b.right && r.top >= b.top && r.bottom <= b.bottom; }), document.querySelectorAll(".hm-wks .on").length].join(); });
      if (all !== "true,true,10") fails.push(`${tag}: week chart dots (one per event, all inside, dark ones): ${all}`);
      const w0 = await wk(), dot = await q(() => { const c = document.querySelector(".hm-wks circle:not(.on)").getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2]; });
      await page.mouse.click(...dot); const w1 = await wk(); await page.focus(".hm-wkc input"); await page.keyboard.press("Home"); const w2 = await wk(); await page.keyboard.press("ArrowRight"); const w3 = await wk();
      if (!w1.says || !w2.says || !w3.says || w1.t === w0.t || w2.v !== 0 || w3.v !== 1 || w2.n < w3.n || w3.n < w1.n) fails.push(`${tag}: week chart choice: ${JSON.stringify([w0, w1, w2, w3])}`);
      /* the day strip: a press picks its day, the keys and the button move one day, the panel and the spoken text follow */
      const strip = await page.$(".hm-strip"); await strip.scrollIntoViewIfNeeded(); await sleep(400);
      const box = await strip.boundingBox(), day = () => q(() => { const r = document.querySelector(".hm-strip input"), b = [...document.querySelectorAll(".hm-bars i")]; return [r.value, b.findIndex((x) => x.classList.contains("on")), r.getAttribute("aria-valuetext").startsWith(document.querySelector(".hm-days .hm-day .hm-big").textContent + ":"), b.length === Object.keys(CM.data.meta.perDay).length].join(); });
      await page.mouse.click(box.x + 1, box.y + 30); const d0 = await day(); await page.focus(".hm-strip input"); await page.keyboard.press("ArrowRight"); const d1 = await day(); await page.click('[data-hm-day="1"]'); const d2 = await day();
      if ([d0, d1, d2].join(" ") !== "0,0,true,true 1,1,true,true 2,2,true,true") fails.push(`${tag}: day strip ${d0} / ${d1} / ${d2}`);
      /* a week with no stories still draws */
      await q(() => { window.__H = CM.data.T.home; CM.data.T.home = { ...window.__H, n: 0, twin: null, twins: 0, say: null, top: [], gap: null }; location.hash = "#/yontem"; });
      await sleep(600); await q(() => { location.hash = "#/"; }); await until(page, () => document.querySelector(".hm-mast"));
      const zero = await q(() => { CM.data.T.home = window.__H; return [document.querySelectorAll("[data-hm-go]").length, document.querySelectorAll(".hm-lead,.hm-word,#hm-olay").length, document.querySelector("#bu-hafta .hm-note").textContent].join("|"); });
      if (zero !== "2|0|Bu hafta en az 6 kurumun verdiği olay yok.") fails.push(`${tag}: empty week wrong: ${zero}`);
    }
    for (const [er, js] of evals) if (er === route && !(await page.evaluate(js))) fails.push(`${tag}: eval false: ${js}`);
    if (route === "#/" || route === "#/anlatim?t=sorumlu") { /* shares on one baseline: every bar as long as its figure says, and nothing runs past the row */
      const bad = await page.evaluate(() => { const rs = [...document.querySelectorAll(".or-sh")], w = rs.map((r) => r.querySelector("i").getBoundingClientRect().width), v = rs.map((r) => +r.querySelector("b").textContent.slice(1)), W = Math.max(...w), V = Math.max(...v);
        return rs.length < 2 ? ["no share bars"] : rs.filter((r, i) => Math.abs(w[i] / W - v[i] / V) > .04 || r.lastElementChild.getBoundingClientRect().right > r.getBoundingClientRect().right + 1).map((r) => r.textContent); });
      if (bad.length) fails.push(`${tag}: share bars ${JSON.stringify(bad)}`);
    }
    if (route === "#/anlatim?t=sorumlu") { /* the network waits, library included, until its box is opened */
      const early = await page.evaluate(() => document.querySelectorAll(".or-net canvas").length);
      await page.click(".or-net>summary"); await until(page, () => document.querySelector(".or-net canvas"));
      if (early || !(await page.$(".or-net canvas"))) fails.push(`${tag}: blame network drawn early ${early}, or missing after opening`);
    }
    if (route === "#/anlatim?t=sozcuk") { /* the summary: every row leads to its finding, and each bar is as long as its figure says */
      const bad = await page.evaluate(() => [...document.querySelectorAll(".sz-led a")].filter((a) => {
        const f = document.getElementById(new URLSearchParams(a.getAttribute("href").split("?")[1]).get("f")), bars = [...a.querySelectorAll(".sz-pb")];
        return !f || bars.length !== 2 || a.offsetHeight < 44 || bars.some((b) => Math.abs(parseFloat(b.querySelector("u").style.width) - +b.querySelector("b").textContent.slice(1)) > .51);
      }).map((a) => a.textContent).concat(document.querySelectorAll(".sz-led a").length === document.querySelectorAll('.v7-find[id^="sozcuk-"]').length ? [] : ["one row per finding"]));
      if (bad.length) fails.push(`${tag}: word-choice summary ${JSON.stringify(bad)}`);
    }
    if (route === "#/siyaset?t=parti") { /* Partiler: five findings, a table twin for every chart, heatmap scrolls inside its own box */
      const r = await page.evaluate(() => {
        const ids = ["parti-yakin", "parti-eksen", "parti-anma", "parti-ton", "parti-sahip"], f = ids.map((i) => document.getElementById(i));
        return { missing: ids.filter((_, i) => !f[i]), noTable: ids.filter((_, i) => f[i] && !f[i].querySelector("table.v7-dt")),
          noChart: ids.filter((_, i) => f[i] && !f[i].querySelector(".v7-viz svg, .v7-viz .vz")), pc: !!document.querySelector("#pt-pc svg polyline"),
          heat: [...document.querySelectorAll(".pt-scroll")].every((e) => getComputedStyle(e).overflowX === "auto") };
      });
      if (r.missing.length || r.noTable.length || r.noChart.length || !r.pc || !r.heat) fails.push(`${tag}: partiler ${JSON.stringify(r)}`);
    }
    if (await page.$(".v7-empty-bug")) fails.push(`${tag}: .v7-empty-bug present`);
    await page.screenshot({ path: path.join(outDir, `${route.replace(/[^a-z0-9]+/gi, "_")}-${w}-${theme}.png`) });
    for (const [cr, sel] of clicks) if (cr === route) {
      const el = await page.$(sel);
      if (!el) { fails.push(`${tag}: click target ${sel} missing`); continue; }
      if (sel.includes(".bx-b") && await page.evaluate(() => [...document.querySelectorAll(".bx-t")].some((x) => x.offsetParent !== null))) fails.push(`${tag}: bias explanations must be collapsed before the click`);
      await el.click(); await sleep(300);
      if (sel.includes("data-vtip") && !(await page.$eval("#tip", (t) => t.classList.contains("on")))) fails.push(`${tag}: after click ${sel} #tip is not .on`);
      if (sel.includes(".bx-b")) { /* bias explainer opens in place and never navigates (cards carry a stretched link) */
        const o = await page.evaluate(() => ({ h: location.hash, v: [...document.querySelectorAll(".bx-t")].filter((x) => !x.hidden && x.offsetParent !== null).length }));
        if (o.v < 1) fails.push(`${tag}: after click ${sel} no visible .bx-t`);
        if (o.h !== route.slice(route.indexOf("#"))) fails.push(`${tag}: ${sel} navigated to ${o.h}`);
      }
      const want = sel.includes("th[data-dim]") ? ".v7-group" : sel.includes(".v7-out") ? ".v7-hl" : sel.startsWith(".gl") ? ".gl-pop" : null;
      if (want) {
        const n = await page.$$eval(want, (xs) => xs.filter((x) => x.offsetParent !== null).length);
        if (n < 1) fails.push(`${tag}: after click ${sel} no visible ${want}`);
      }
      if (w === 390 && await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) fails.push(`${tag}: horizontal scroll after click ${sel}`);
      await page.screenshot({ path: path.join(outDir, `${route.replace(/[^a-z0-9]+/gi, "_")}-click-${w}-${theme}.png`) });
    }
    if (route === "#/anlatim?t=teknik" && w === 1280 && theme === "light") {
      await page.$eval(".gl", (e) => e.focus()); await page.keyboard.press("Tab"); await sleep(200);
      if (!(await page.evaluate(() => { const a = document.activeElement; return !!(a && a.closest(".gl-pop") && a.tagName === "A"); }))) fails.push(`${tag}: Tab from .gl does not reach popover link`);
      if (!(await page.$(".gl-pop"))) fails.push(`${tag}: .gl-pop missing after Tab`);
      await page.keyboard.press("Escape"); await sleep(200);
      if (await page.$(".gl-pop") || !(await page.evaluate(() => document.activeElement.classList.contains("gl")))) fails.push(`${tag}: Escape did not close popover and refocus .gl`);
      await page.keyboard.press("Tab"); await sleep(100); await page.keyboard.press("Shift+Tab"); await sleep(200);
      if (!(await page.$(".gl-pop"))) fails.push(`${tag}: .gl-pop missing before navigation`);
      await page.evaluate(() => { location.hash = "#/kurumlar"; }); await sleep(800);
      if (await page.$(".gl-pop")) fails.push(`${tag}: .gl-pop survives navigation`);
    }
    await ctx.close();
  };
  await Promise.all(Array.from({ length: POOL }, async () => { while (jobs.length) await one(jobs.shift()); }));
  /* Touch: a tap on a chart row pins its tooltip; a tap elsewhere closes it. */
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => fails.push(`touch: pageerror ${e.message}`));
    await page.goto(`http://127.0.0.1:${port}/index.html#/gundem?t=ortak`); await until(page, () => document.querySelector(".vz-r[data-vtip]"), null, 15000);
    const row = await page.$(".vz-r[data-vtip]");
    if (!row) fails.push("touch: no .vz-r[data-vtip] on #/gundem?t=ortak");
    else {
      await row.scrollIntoViewIfNeeded(); await row.tap(); await until(page, () => document.getElementById("tip").classList.contains("on"));
      const on = () => page.$eval("#tip", (t) => t.classList.contains("on"));
      if (!(await on())) fails.push("touch: tap on .vz-r did not show #tip.on");
      else {
        await sleep(1500);
        if (!(await on())) fails.push("touch: pinned tooltip vanished by itself");
        await page.evaluate(() => { const h = document.querySelector("#view h1, #view h2"); h.scrollIntoView({ block: "center" }); });   /* not "start": the sticky nav covers it there, and a tap on it goes home */
        await sleep(300);
        const pt = await page.evaluate(() => { const h = document.querySelector("#view h1, #view h2").getBoundingClientRect(); return [h.left + 4, h.top + h.height / 2]; });
        await page.touchscreen.tap(pt[0], pt[1]); await until(page, () => !document.getElementById("tip").classList.contains("on"));
        if (await on()) fails.push("touch: tap elsewhere did not hide the pinned tooltip");
      }
      /* a non-navigating mark pins without changing the hash */
      const nav = await page.$(".vz-r[data-vtip]:not([data-go])");
      if (nav) { const h0 = await page.evaluate(() => location.hash); await nav.scrollIntoViewIfNeeded(); await nav.tap(); await sleep(400);
        if (!(await on()) || (await page.evaluate(() => location.hash)) !== h0) fails.push("touch: non-navigating .vz-r tap must pin #tip and keep the hash"); }
      const hint = await page.evaluate(() => [...document.querySelectorAll("#view .or-hint, #view .v7-read")].map((e) => e.textContent).join(" "));
      if (/\bgelin\b/.test(hint)) fails.push("touch: hint text still says 'gelin' under (hover:none)");
    }
    /* anything that navigates does so on the FIRST tap */
    await page.evaluate(() => { location.hash = "#/gundem?t=once"; }); await sleep(2500);
    /* dots overlap and the sticky nav can cover them: tap the centre of the first dot that is really on top there */
    const pos = await page.evaluate(() => {
      for (const d of document.querySelectorAll(".or-dot")) {
        d.scrollIntoView({ block: "center" });
        const r = d.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, h = document.elementFromPoint(x, y);
        if (h && h.closest(".or-dot") === d) return [x, y];
      }
      return null;
    });
    if (!pos) fails.push("touch: no tappable .or-dot on #/gundem?t=once");
    else { await page.touchscreen.tap(pos[0], pos[1]); await sleep(800);
      if (!/^#\/kurum\?s=/.test(await page.evaluate(() => location.hash))) fails.push("touch: first tap on .or-dot did not navigate to #/kurum?s=..."); }
    await ctx.close();
  }
  /* Reduced motion: the motion libraries are never requested, the intro ends, the page still renders. */
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    const page = await ctx.newPage(), libs = [];
    page.on("pageerror", (e) => fails.push(`reduced motion: pageerror ${e.message}`));
    page.on("request", (q) => { if (/gsap|ScrollTrigger|lenis/i.test(q.url())) libs.push(q.url()); });
    await page.goto(`http://127.0.0.1:${port}/index.html#/`); await until(page, () => document.querySelector("#view h1, #view h2"), null, 15000);
    await sleep(2500);
    if (libs.length) fails.push(`reduced motion: motion libraries requested: ${libs.join(" ")}`);
    if (await page.evaluate(() => document.getElementById("app").classList.contains("intro"))) fails.push("reduced motion: intro still running after 2.5 s");
    await ctx.close();
  }
  /* Motion runtime (GSAP, ScrollTrigger, Lenis): lifecycle, races, offline fallback, scroll boxes. */
  {
    const url = (r) => `http://127.0.0.1:${port}/index.html${r}`;
    const open = async (tag, vh, offline) => {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: vh || 800 } }), page = await ctx.newPage();
      /* offline: the browser itself logs each aborted script as "Failed to load resource"; only app errors count */
      if (offline) await page.route(/\/vendor\/(gsap|ScrollTrigger|lenis)|cdnjs\.cloudflare\.com|unpkg\.com/, (r) => r.abort());
      /* counts Lenis instances: wraps the global once the library script defines it */
      await page.addInitScript(() => { let L; window.__lenisCount = 0; Object.defineProperty(window, "Lenis", { configurable: true, get: () => L, set: (v) => { L = class extends v { constructor(...a) { super(...a); window.__lenisCount++; } }; } }); });
      page.on("pageerror", (e) => fails.push(`${tag}: pageerror ${e.message}`));
      page.on("console", (m) => { if (m.type() === "error" && !(offline && /Failed to load resource/.test(m.text()))) fails.push(`${tag}: console ${m.text()}`); });
      return [ctx, page];
    };
    const nST = (page) => page.evaluate(() => typeof ScrollTrigger === "undefined" ? -1 : ScrollTrigger.getAll().length);
    /* polls the ScrollTrigger count every 250 ms until it is > 0 and unchanged for 4 polls (cap 15 s); returns it */
    const settle = async (page) => { let last = -2, same = 0; for (let i = 0; i < 60; i++) { const n = await nST(page); same = n === last ? same + 1 : 0; last = n; if (n > 0 && same >= 4) break; await sleep(250); } return last; };
    /* (a) home -> event -> outlet -> home leaves as many ScrollTriggers as a fresh home load */
    let [ctx, page] = await open("motion a");
    await page.goto(url("#/")); const fresh = await settle(page);
    for (const h of ["#/olay?e=s4374", "#/kurum?s=takvim", "#/"]) { await page.evaluate((x) => { location.hash = x; }, h); await settle(page); }
    const after = await settle(page);
    if (fresh < 0 || after !== fresh) fails.push(`motion a: ScrollTrigger count fresh ${fresh}, after round trip ${after}`);
    /* the event page really registers ScrollTriggers, so the round-trip count above is a real leak check */
    await page.evaluate(() => { location.hash = "#/olay?e=s4374"; }); await settle(page);
    await page.mouse.wheel(0, 1500); await sleep(1200);
    const onEvent = await settle(page);
    if (!(onEvent > 0)) fails.push(`motion a: ScrollTrigger count on the event page is ${onEvent}`);
    await ctx.close();
    /* ilan: after "more" re-renders the cascade and the page is scrolled to the bottom, no result card stays hidden */
    [ctx, page] = await open("ilan more");
    await page.goto(url("#/ilan")); await settle(page);
    await page.click("#ilanmore"); await sleep(300);
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await settle(page);
    const hiddenRows = () => page.evaluate(() => [...document.querySelectorAll(".v7-ilan-row")].filter((r) => +getComputedStyle(r).opacity < 1).length);
    let hid = await hiddenRows(); for (let i = 0; i < 20 && hid; i++) { await sleep(250); hid = await hiddenRows(); } /* entering cards fade over ~1.5 s */
    if (hid) fails.push(`ilan more: ${hid} result cards still hidden after scrolling to the bottom`);
    await ctx.close();
    /* Broadsheet Kısaca: components present, readable fallback without a coded narrative, no transformed pin ancestor */
    for (const w of [1280, 390]) {
      [ctx, page] = await open(`kisaca ${w}`);
      await page.setViewportSize({ width: w, height: w === 390 ? 844 : 800 });
      await page.goto(url("#/olay?e=s4374")); await settle(page);
      const tfProbe = async () => { await page.waitForFunction(() => !document.getElementById("app").classList.contains("intro"), null, { timeout: 6000 }).catch(() => {}); return page.evaluate(() => ["app", "view"].map((i) => document.getElementById(i)).concat([document.querySelector("main")]).filter(Boolean)
        .map((e) => { const s = getComputedStyle(e); return [s.transform, s.filter, s.willChange].join(" "); })
        .filter((s) => s !== "none none auto")); };
      const k = await page.evaluate(() => ({
        lead: document.querySelectorAll(".v7-kisaca [data-m=lead]").length,
        panels: document.querySelectorAll("[data-m=splits] .ayn-c").length,
        hs: document.documentElement.scrollWidth > innerWidth }));
      k.tf = await tfProbe();
      if (k.lead !== 1) fails.push(`kisaca ${w}: ${k.lead} [data-m=lead] in .v7-kisaca`);
      if (k.panels < 2) fails.push(`kisaca ${w}: ${k.panels} Ayrışan nokta cards`);
      if (k.tf.length) fails.push(`kisaca ${w}: transformed ancestor ${k.tf.join(" | ")}`);
      if (k.hs) fails.push(`kisaca ${w}: horizontal scroll`);
      /* Ayrışan nokta: wide, the last card fills the stage and the height stays; phone, only the sentences show until a fold opens */
      const ay = () => page.evaluate(() => { const vis = (q) => [...document.querySelectorAll(q)].filter((x) => x.offsetWidth && getComputedStyle(x).visibility === "visible").length;
        return { h: document.querySelector(".ayn").offsetHeight, on: [...document.querySelectorAll(".ayn-c")].findIndex((x) => x.classList.contains("on")), stages: vis(".ayn-o"), names: vis(".ayn-nm"), pressed: vis('.ayn-k[aria-pressed="true"]') }; });
      const a0 = await ay();
      await page.locator(w === 390 ? ".ayn-fold" : ".ayn-k").last().click(); await sleep(500);
      const a1 = await ay();
      if (w === 390 ? a0.stages !== k.panels || a0.names !== 0 || a1.names !== 1 : a1.on !== k.panels - 1 || a1.stages !== 1 || a1.pressed !== 1 || a1.h !== a0.h) fails.push(`kisaca ${w}: Ayrışan nokta ${JSON.stringify([a0, a1])}`);
      await page.evaluate(() => { location.hash = "#/olay?e=s5316"; }); await sleep(1500);
      const t = await page.evaluate(() => document.querySelectorAll("[data-m=tickets] .tix").length);
      if (t !== 3) fails.push(`kisaca ${w}: s5316 has ${t} tickets, want 3`);
      const tf2 = await tfProbe();
      if (tf2.length) fails.push(`kisaca ${w}: transformed ancestor after navigation ${tf2.join(" | ")}`);
      /* scroll in steps past the ticket block and back: every counter shows its exact figure at every stop */
      const cnt = new Set();
      for (let i = 0; i < 28; i++) {
        await page.mouse.wheel(0, i < 12 ? 350 : -350); await sleep(250);
        for (const x of await page.evaluate(() => [...document.querySelectorAll(".tix-n")].filter((b) => b.textContent !== (+b.dataset.n).toLocaleString("tr")).map((b) => b.textContent + "≠" + b.dataset.n))) cnt.add(x);
      }
      if (cnt.size) fails.push(`kisaca ${w}: counters off while scrolling ${[...cnt].slice(0, 4).join(" ")}`);
      await page.evaluate(() => { location.hash = "#/olay?e=s5450"; }); await sleep(1500);
      const n = await page.evaluate(() => [".v7-kisaca [data-m=lead]", "[data-m=tickets]", "[data-m=splits]"].map((s) => document.querySelectorAll(s).length).join(","));
      if (n !== "1,0,0") fails.push(`kisaca ${w}: uncoded event s5450 lead,tickets,splits = ${n}, want 1,0,0`);
      await ctx.close();
    }
    /* cold load: the first ready-path mount must not slide the page in */
    [ctx, page] = await open("cold no slide");
    await page.goto(url("#/olay?e=s5316")); await page.waitForFunction(() => window.ScrollTrigger && ScrollTrigger.getAll().length, null, { timeout: 15000 }); await sleep(100);
    const ns = await page.evaluate(() => { const s = getComputedStyle(document.getElementById("view")); return s.opacity + " " + s.transform; });
    if (ns !== "1 none") fails.push(`cold #/olay?e=s5316 ~100 ms after motion starts: #view ${ns}, want "1 none"`);
    await ctx.close();
    /* intro: class on #app at first paint of a cold #/ (empty sessionStorage), gone after ~2 s with no transform/filter left;
       a reload in the same session has no intro; home -> event leaves no transform */
    [ctx, page] = await open("intro");
    const introState = () => page.evaluate(() => ({ cls: document.getElementById("app").classList.contains("intro"),
      tf: ["app", "view"].map((i) => document.getElementById(i)).concat([document.querySelector("main")]).filter(Boolean).map((e) => { const s = getComputedStyle(e); return s.transform + " " + s.filter; }).filter((s) => s !== "none none") }));
    await page.goto(url("#/"), { waitUntil: "commit" }); await page.waitForSelector("#app.intro", { timeout: 3000 }).catch(() => {});
    if (!(await introState()).cls) fails.push("intro: #app.intro missing at first paint of a cold #/");
    await sleep(2200);
    const i1 = await introState();
    if (i1.cls || i1.tf.length) fails.push(`intro: after 2.2 s class ${i1.cls}, transform/filter ${i1.tf.join(" | ")}`);
    const h1Lines = () => page.evaluate(() => new Set([...document.querySelectorAll(".hm-mast h1 .iw")].map((e) => Math.round(e.getBoundingClientRect().top))).size);
    const l1 = await h1Lines(); if (l1 !== 1) fails.push(`intro: h1 renders on ${l1} lines after the intro, want 1`);
    await page.reload(); await sleep(300);
    if ((await introState()).cls) fails.push("intro: second load in the same session got the intro");
    await sleep(2000);
    const l2 = await h1Lines(); if (l2 !== 1) fails.push(`intro: h1 renders on ${l2} lines on a same-session reload, want 1`);
    await page.evaluate(() => { location.hash = "#/olay?e=s5316"; });
    // a slow runner can take longer than a fixed wait to mount the page: poll up to 20 s, then judge
    await page.waitForFunction(() => document.querySelector("[data-m=tickets]") && getComputedStyle(document.getElementById("view")).transform === "none",
      null, { timeout: 20000 }).catch(() => {});
    const i2 = await page.evaluate(() => [document.querySelectorAll("[data-m=tickets]").length, getComputedStyle(document.getElementById("view")).transform]);
    if (!i2[0] || i2[1] !== "none") fails.push(`intro: home -> event ticket blocks ${i2[0]}, #view transform ${i2[1]}`);
    await ctx.close();
    /* UX audit 2026-12-22: unplaced outlets carry no position, search folds accents and word order, Benim is paged, charts stay out of the tab order */
    [ctx, page] = await open("ux audit");
    await page.goto(url("#/olay?e=s4374")); await settle(page);
    await until(page, () => document.querySelector(".g6-box canvas"));
    const ux = await page.evaluate(() => [/· null/.test(document.getElementById("view").innerText), document.querySelectorAll('[tabindex="1"]').length]);
    if (ux[0]) fails.push("ux audit: an unplaced outlet prints a null placement");
    if (ux[1]) fails.push(`ux audit: ${ux[1]} element(s) with tabindex=1 come before the skip link`);
    const found = async (q) => { await page.evaluate((x) => { location.hash = "#/ara?q=" + encodeURIComponent(x); }, q); await sleep(1500); return page.evaluate(() => (document.querySelector("#sres h2 .num") || {}).textContent); };
    const s1 = await found("Erdoğan"), s2 = await found("erdogan"); if (!(+s1 > 0) || s1 !== s2) fails.push(`ux audit: search "Erdoğan" ${s1}, "erdogan" ${s2}`);
    /* an empty search offers places to browse before any download; with data saver on, each large download says so */
    await found("zzqxwv");
    const none = () => page.evaluate(() => { const n = document.getElementById("snone"), l = document.getElementById("slede"), b = document.getElementById("sallb");
      return { links: n ? [...n.querySelectorAll("a")].map((a) => a.getAttribute("href")).join() : "", order: !!(n && b && n.nextElementSibling === l && n.compareDocumentPosition(b) & 4), warn: document.querySelectorAll(".saver").length }; });
    const e1 = await none();
    if (e1.links !== "#/olaylar?t=liste&f=konu,#/kurumlar" || !e1.order || e1.warn) fails.push(`ux audit: empty search ${JSON.stringify(e1)}`);
    await found("Erdoğan");
    if (!(await page.evaluate(() => !document.getElementById("snone") && document.getElementById("slede").nextElementSibling.id === "sres"))) fails.push("ux audit: a search with results keeps the empty-search layout");
    {
      const sc = await browser.newContext(), sp = await sc.newPage();
      await sp.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
      await sp.goto(url("#/ara?q=zzqxwv")); await until(sp, () => document.querySelector("#sallb"), null, 60000);
      const w = await sp.evaluate(() => ["#slede [data-ledes5]", "#sallb"].map((q) => { const b = document.querySelector(q); return !b || !!(b.nextElementSibling && b.nextElementSibling.matches(".saver")); }).join());
      if (w !== "true,true") fails.push(`ux audit: data saver warning missing beside a download: ${w}`);
      await sc.close();
    }
    await page.evaluate(() => { location.hash = "#/benim"; }); await until(page, () => document.querySelector("[data-fk=t]"));
    await page.click("[data-fk=t]");
    if (!(await page.evaluate(() => /^1 konu/.test(document.getElementById("mcount").textContent) && document.getElementById("mshow")))) fails.push("ux audit: Benim does not acknowledge a follow");
    await page.evaluate(() => { location.hash = "#/olaylar"; }); await sleep(1200);
    if (await page.evaluate(() => /null%/.test(document.getElementById("view").innerHTML))) fails.push("ux audit: a card places an outlet at left:null%");
    await page.evaluate(() => { location.hash = "#/benim"; }); await sleep(1500);
    const mine = await page.evaluate(() => document.querySelectorAll("#view .xcard").length); if (!mine || mine > 60) fails.push(`ux audit: Benim renders ${mine} cards at once, want 1-60`);
    await ctx.close();
    /* (b) three hash changes within 300 ms of a cold load: one Lenis, no errors */
    [ctx, page] = await open("motion b");
    await page.goto(url("#/")); await page.waitForSelector("#view");
    for (const h of ["#/olaylar", "#/olay?e=s4374", "#/"]) { await page.evaluate((x) => { location.hash = x; }, h); await sleep(100); }
    await sleep(3000);
    const lc = await page.evaluate(() => window.__lenisCount);
    if (lc !== 1) fails.push(`motion b: ${lc} Lenis instances after quick hash changes, want 1`);
    await ctx.close();
    /* (c) libraries blocked: the page still reads, without console errors */
    [ctx, page] = await open("motion c", 800, true);
    await page.goto(url("#/olay?e=s4374")); await until(page, () => ((document.getElementById("view") || {}).innerText || "").length > 500, null, 15000);
    const len = await page.evaluate(() => (document.getElementById("view") || {}).innerText.length || 0);
    if (len <= 500) fails.push(`motion c: #view text ${len} chars with libraries blocked`);
    await ctx.close();
    /* (d) the wheel inside a dialog scrolls the dialog, not the page */
    [ctx, page] = await open("motion d", 400);
    await page.goto(url("#/olay?e=s4374")); await until(page, () => document.querySelector("[data-fix]") && document.documentElement.classList.contains("lenis"), null, 15000); /* the check is about Lenis wheel handling */
    await page.click("[data-fix]"); await until(page, () => document.querySelector(".xfix-f"));
    const box = await page.$(".xfix-f"), bb = box && await box.boundingBox();
    if (!bb) fails.push("motion d: .xfix-f did not open");
    else {
      const y0 = await page.evaluate(() => scrollY);
      await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.wheel(0, 300); await sleep(800);
      const [st, y1] = await page.evaluate(() => [document.querySelector(".xfix-f").scrollTop, scrollY]);
      if (!(st > 0) || y1 !== y0) fails.push(`motion d: wheel in .xfix-f scrolled box ${st}, page ${y0}->${y1}`);
    }
    await ctx.close();
    /* (e) URLs load after the page is drawn (wu-*, ru-*; stage.js stagePrefetch): a headline clicked before they arrive opens
       its own story; links on the page become real links once they arrive; a placeholder opened directly resolves too */
    {
      const uctx = await browser.newContext(), up = await uctx.newPage(), asked = [];
      uctx.on("request", (r) => { if (!r.url().startsWith("http://127.0.0.1")) asked.push(r.url()); });
      await uctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());   /* outlet sites: record the request, never fetch */
      await up.route(/\/data\/[wr]u-/, async (r) => { await sleep(4000); r.continue(); });
      up.on("pageerror", (e) => fails.push(`urls: pageerror ${e.message}`));
      await up.goto(url("#/olay?e=s4374")); await up.waitForSelector('a[href^="#/git?a="]', { timeout: 20000 }).catch(() => {});
      const ph = await up.$eval('a[href^="#/git?a="]', (a) => a.getAttribute("href")).catch(() => null);
      if (!ph) fails.push("urls: no placeholder link before the URL packs arrived");
      else {
        await up.click(`a[href="${ph}"]`);
        /* the click waits for the URL packs (13 MB a month in the daily build): allow 20 s on slow CI machines */
        let want = null;
        for (let t = 0; t < 40 && !(want && asked.includes(want)); t++) {
          await sleep(500);
          want = await up.evaluate((h) => { const id = new URLSearchParams(h.split("?")[1]).get("a"); return window.CM_ART[id] && window.CM_ART[id].u; }, ph);
        }
        if (!want || !asked.includes(want)) fails.push(`urls: early click did not open its story (${want})`);
        const left = await up.$$eval('a[href^="#/git?a="]', (l) => l.length);
        if (left) fails.push(`urls: ${left} placeholder link(s) left after the URLs arrived`);
        const dp = await uctx.newPage(); asked.length = 0;
        await dp.goto(url(ph)); for (let t = 0; t < 40 && !asked.includes(want); t++) await sleep(500);
        if (!asked.includes(want)) fails.push("urls: a placeholder opened directly did not reach its story");
      }
      await uctx.close();
    }
  }
  /* Staged loading (ADR 0005): home needs start.bin alone and opens without the index, which comes later; a file that fails can be asked for again; a page left while it loads
     does not draw over the next one; all headlines are searched only on request; a file of another build is refused. */
  {
    const url = (r) => `http://127.0.0.1:${port}/index.html${r}`, bad = (m) => fails.push(`staged loading: ${m}`), waiting = () => !document.querySelector("[data-cm-wait]") && !!document.querySelector("#view h1");
    const open = async (hash, setup) => { const c = await browser.newContext(), p = await c.newPage(), got = []; p.on("pageerror", (e) => bad(`${hash}: pageerror ${e.message}`));
      p.on("request", (r) => { const m = r.url().match(/\/data\/(.+?)\.bin/); if (m) got.push(m[1]); }); if (setup) await setup(p); await p.goto(url(hash)); return [p, got, c]; };
    await Promise.all([async () => {
      const [p, got, c] = await open("#/", (x) => x.route(/\/data\/index/, (r) => r.abort())); await until(p, () => document.querySelector(".hm"), null, 20000);
      if (!(await p.evaluate(waiting)) || got.join() !== "start") bad(`home did not open on start.bin alone: ${got}`);
      await sleep(4000); if (got.join() !== "start,index" || !(await p.evaluate(() => !!document.querySelector(".hm")))) bad(`home after its background load: ${got}`); await c.close();
    }, async () => {
      let n = 0; const [p, , c] = await open("#/gundem", (x) => x.route(/\/data\/w-/, (r) => n++ ? r.continue() : r.abort()));
      await until(p, () => document.querySelector("[data-retry]"), null, 20000);
      if (!(await p.evaluate(() => /erişilemiyor/.test(document.getElementById("view").textContent)))) bad("no message for a file that failed");
      else { await p.click("[data-retry]"); await until(p, waiting, null, 30000); if (!(await p.evaluate(waiting))) bad("the retry did not draw the page"); }
      await c.close();
    }, async () => {
      const [p, , c] = await open("#/kurum?s=takvim", (x) => x.route(/\/data\/w-/, async (r) => { await sleep(2500); r.continue().catch(() => {}); }));
      await until(p, () => document.querySelector("[data-tick]"), null, 20000); await p.evaluate(() => { location.hash = "#/yok"; }); await sleep(400);
      const read = () => p.evaluate(() => document.getElementById("view").textContent), a = await read(); await sleep(5000);
      if (!/bulunamadı|yok/i.test(a) || (await read()) !== a) bad("a page left while it loaded changed the next page"); await c.close();
    }, async () => {
      const [p, got, c] = await open("#/ara?q=deprem"); await until(p, () => document.querySelector("#sallb"), null, 20000);
      if (got.some((n) => /^[wr]-/.test(n))) bad(`search loaded ${got} before it was asked to`);
      await p.click("#sallb").catch(() => {}); await until(p, () => !document.querySelector("#sall"), null, 60000);
      if (!(await p.evaluate(() => document.querySelectorAll("#view .xart-t[data-a], #view a[data-a]").length))) bad("searching all headlines shows none"); await c.close();
    }, async () => {
      const [p, , c] = await open("#/olaylar", (x) => x.route(/\/data\/index/, (r) => r.fulfill({ body: require("zlib").gzipSync('{"stamp":"other"}') })));
      await until(p, () => document.querySelector("[data-retry]"), null, 20000);
      if (!(await p.evaluate(() => /Site bu arada yenilendi/.test(document.getElementById("view").textContent)))) bad("a file of another build was not refused"); await c.close();
    }].map((f) => f()));
  }
  /* Compare page (R4) and dialogs (R7): picking an outlet folds its picker and shows the result; dialogs close on Escape and Back,
     keep Tab inside, return focus and keep typed text until it is saved. */
  {
    const url = (r) => `http://127.0.0.1:${port}/index.html${r}`, ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
    const bad = (m) => fails.push(`compare/dialogs: ${m}`), go = async (h, sel) => { await page.evaluate((x) => { location.hash = x; }, h); await until(page, (s) => document.querySelector(s), sel); await sleep(300); };
    page.on("pageerror", (e) => bad(`pageerror ${e.message}`));
    await page.goto(url("#/kurum?s=aa")); await until(page, () => document.querySelector(".xsrc-top a.xfollow"), null, 15000);
    await page.click(".xsrc-top a.xfollow"); await until(page, () => document.querySelector("#cmpp-b"));
    if (await page.evaluate(() => document.querySelector("#cmpp-a").open || !document.querySelector("#cmpp-b").open)) bad("profile link: want A chosen and folded, B open");
    const none = await page.evaluate(() => { const s = DATA.S.find((x) => x.lean == null && x.s !== "aa" && document.querySelector(`#kp-b [data-s="${x.s}"]`)); return s && s.s; });
    if (!none) bad("no unplaced outlet in picker B");
    else {
      await page.focus(`#kp-b [data-s="${none}"]`); await page.keyboard.press("Enter"); await sleep(300);
      const o = await page.evaluate(() => ({ open: document.querySelector("#cmpp-b").open, f: document.activeElement === document.querySelector("#cmpp-b summary"), say: document.querySelector("#cmpsay").textContent, y: document.querySelector("#cmpbox").getBoundingClientRect().top + scrollY, h: location.hash }));
      if (o.open || !o.f || !/ ve .+: ./.test(o.say) || o.y > 600 || !o.h.endsWith("&b=" + none)) bad(`after picking B: ${JSON.stringify(o)}`);
    }
    /* quick search: opens by key and by click, matches without accents, keyboard only, and never over another dialog or on the admin page */
    {
      const qs = () => page.evaluate(() => { const i = document.querySelector("#qs input"), on = document.querySelectorAll("#qs [aria-selected=true]");
        return { n: document.querySelectorAll("#qs").length, v: i && i.value, foc: !!i && document.activeElement === i, on: on.length, ok: on.length === 1 && i.getAttribute("aria-activedescendant") === on[0].id,
          href: on.length ? on[0].getAttribute("href") : "", first: ((document.querySelector("#qs-l [role=option]") || {}).textContent || "").trim(), exp: i && i.getAttribute("aria-expanded"),
          say: (document.querySelector("#qs [role=status]") || {}).textContent, lock: document.documentElement.classList.contains("menu-lock"), h: location.hash }; });
      const q = (m, o) => bad(`quick search: ${m} ${JSON.stringify(o)}`);
      await go("#/yontem", ".navq"); await page.evaluate(() => scrollTo(0, 600)); await sleep(500);
      await page.focus(".xfoot [data-fix]"); const y = await page.evaluate(() => scrollY);
      await page.keyboard.press("Control+k"); let o = await qs(); if (o.n !== 1 || !o.foc || !o.lock || o.exp !== "false") q("Ctrl+K", o);
      if (await page.evaluate(() => Math.round(document.getElementById("nav").getBoundingClientRect().top))) q("the header left its place behind the dialog", {});
      await page.keyboard.type("sozcu"); o = await qs(); if (o.first !== "Sözcü" || o.exp !== "true" || !/^1 kurum, /.test(o.say)) q('"sozcu" does not find Sözcü first', o);
      await page.keyboard.press("Control+k"); o = await qs(); if (o.n !== 1 || o.v !== "sozcu") q("a second Ctrl+K", o);
      for (const k of ["Tab", "Shift+Tab"]) for (let i = 0; i < 4; i++) { await page.keyboard.press(k); if (!(await page.evaluate(() => !!document.activeElement.closest("#qs")))) { q(`${k} left the dialog`, {}); break; } }
      await page.keyboard.press("Escape");
      const back = await page.evaluate(() => [document.activeElement.matches(".xfoot [data-fix]"), scrollY]); o = await qs(); if (o.n || o.lock || !back[0] || Math.abs(back[1] - y) > 1) q("Escape", [o, back, y]);
      await page.click(".navq"); o = await qs(); if (o.n !== 1 || o.h !== "#/yontem") q("header box", o);
      await page.fill("#qs input", "sozcu"); await page.keyboard.press("ArrowUp"); await page.keyboard.press("ArrowDown"); o = await qs(); if (o.on) q("a step past the end should highlight nothing", o);
      await page.keyboard.press("ArrowDown"); o = await qs(); if (!o.ok || o.href !== "#/kurum?s=sozcu") q("ArrowDown", o);
      await page.keyboard.press("Enter"); await until(page, () => location.hash === "#/kurum?s=sozcu" && !document.querySelector("#qs")); o = await qs(); if (o.n || o.lock || o.h !== "#/kurum?s=sozcu") q("Enter on a result", o);
      await page.keyboard.press("Control+k"); await page.fill("#qs input", "deprem"); const n = ((await qs()).say.match(/([\d.]+) olay/) || [])[1];
      await page.keyboard.press("Enter"); await until(page, () => document.querySelector("#sres h2 .num"), null, 20000);
      const full = await page.evaluate(() => [location.hash, (document.querySelector("#sres h2 .num") || {}).textContent]);
      if (full[0] !== "#/ara?q=deprem" || !(+full[1] > 0) || n.replace(/\./g, "") !== full[1]) q("Enter without a highlight, or the two counts differ", [n, full]);
      await page.keyboard.press("Control+k"); o = await qs(); if (o.v !== "deprem") q("the results page's words are not taken over", o);
      await page.fill("#qs input", '"><img src=x onerror=alert(1)> zzqx'); o = await qs(); if (o.exp !== "false" || !/yok\.$/.test(o.say) || await page.$("#qs img")) q("no results", o);
      await page.click("#qs .qs-all"); await until(page, () => /zzqx/.test(location.hash)); if (!/zzqx/.test((await qs()).h)) q("link to the results page", await qs());
      await go("#/yonetim", "#view"); await page.keyboard.press("Control+k"); if ((await qs()).n) q("opened on the admin page", {});
      await go("#/", ".xfoot [data-fix]"); await page.focus(".xfoot [data-fix]"); await page.keyboard.press("Enter"); await sleep(100); await page.fill(".xfix [name=what]", "Yazdığım not");
      await page.keyboard.press("Control+k"); if ((await qs()).n || await page.inputValue(".xfix [name=what]") !== "Yazdığım not") q("opened over another dialog", {});
      await page.fill(".xfix [name=what]", ""); await page.keyboard.press("Escape");
      await page.setViewportSize({ width: 390, height: 844 }); await go("#/olaylar", ".navqi"); await page.click(".navqi"); await page.fill("#qs input", "haber");
      const m = await page.evaluate(() => { const r = document.querySelector(".qs-f").getBoundingClientRect(); return { w: r.width / document.getElementById("qs").clientWidth, end: r.bottom <= innerHeight, side: document.documentElement.scrollWidth > innerWidth,
        fs: parseFloat(getComputedStyle(document.querySelector("#qs input")).fontSize), small: [...document.querySelectorAll("#qs input, #qs a:not([hidden]), #qs button")].filter((e) => e.getBoundingClientRect().height < 44).length }; });
      if (m.w < .95 || !m.end || m.side || m.fs < 16 || m.small) q("phone layout", m);
      await page.keyboard.press("Escape"); await page.setViewportSize({ width: 1280, height: 800 });
    }
    for (const [name, btn, dlg, field] of [["note", ".xfoot [data-fix]", ".xfix", "what"], ["objection", ".cm3-appeal", ".cm3-dlg", "text"]]) {
      if (name === "objection") await page.evaluate(() => { CM3.CONFIG.correctionEndpoint = "https://test.invalid"; window.fetch = async () => ({ json: async () => ({ result: { data: { json: { id: 7 } } } }) }); });
      await go("#/", "#view"); await go("#/olay?e=s4374", btn);
      const show = async () => { await page.focus(btn); await page.keyboard.press("Enter"); await until(page, (s) => document.querySelector(s), dlg); await sleep(100); };
      const st = () => page.evaluate(([b, d, f]) => ({ n: document.querySelectorAll(d).length, back: document.activeElement === document.querySelector(b), in: !!document.activeElement.closest(d), v: (document.querySelector(`${d} [name=${f}]`) || {}).value }), [btn, dlg, field]);
      const T = "Bu kelime alıntının içinde geçiyor.";
      await show(); await page.fill(`${dlg} [name=${field}]`, T);
      for (const k of ["Tab", "Shift+Tab"]) for (let i = 0; i < 14; i++) { await page.keyboard.press(k); if (!(await st()).in) { bad(`${name}: ${k} left the dialog`); break; } }
      await page.click(`${dlg} h2`); await page.keyboard.press("Escape");
      let s = await st(); if (s.n || !s.back) bad(`${name}: Escape after a click on text ${JSON.stringify(s)}`);
      await show(); s = await st(); if (s.v !== T) bad(`${name}: draft lost on Escape`);
      await page.mouse.click(5, 5); s = await st(); if (s.n || !s.back) bad(`${name}: outside click ${JSON.stringify(s)}`);
      await show(); await page.goBack(); await sleep(800); s = await st(); if (s.n) bad(`${name}: still open after Back`);
      await page.goForward(); await until(page, (b) => document.querySelector(b), btn); await sleep(800);
      await show(); s = await st(); if (s.v !== T) bad(`${name}: draft lost on Back`);
      if (name === "objection") { await page.fill(`${dlg} [name=name]`, "Deneme"); await page.fill(`${dlg} [name=email]`, "deneme@example.com"); await page.check(`${dlg} [name=consent]`); }
      await page.click(`${dlg} [type=submit]`); await until(page, (d) => !document.querySelector(d + " textarea"), dlg);
      await page.click(`${dlg} [data-x]`); s = await st(); if (s.n || !s.back) bad(`${name}: close after saving ${JSON.stringify(s)}`);
      await show(); s = await st(); if (s.v !== "") bad(`${name}: draft kept after saving`);
      await page.keyboard.press("Escape");
    }
    await ctx.close();
  }
  /* Keyboard focus: a page the reader opens takes it to its heading; loading, typing and filtering leave it alone; the skip link comes first. */
  {
    const url = (r) => `http://127.0.0.1:${port}/index.html${r}`, ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), bad = (m, o) => fails.push(`focus: ${m} ${JSON.stringify(o || "")}`);
    page.on("pageerror", (e) => bad(`pageerror ${e.message}`));
    await ctx.addInitScript(() => { window.__tab = 0; setInterval(() => document.querySelectorAll("canvas").forEach((c) => { window.__tab = Math.max(window.__tab, c.tabIndex); }), 4); });
    /* act, then wait for a page drawn after it: the address changes before the old page is replaced */
    const open = async (act, h) => {
      await page.evaluate(() => { document.querySelector("#view").firstElementChild._old = 1; }); await act();
      await until(page, (x) => { const v = document.querySelector("#view"); return location.hash === x && v && v.querySelector("h1") && !v.firstElementChild._old && !v.querySelector("[data-cm-wait]"); }, h, 30000);
      await sleep(900);
    };
    const go = (h) => open(() => page.evaluate((x) => { location.hash = x; }, h), h);
    const at = () => page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return { el: e.id || e.localName, h1: e === document.querySelector("#view h1"), href: e.getAttribute("href"), cur: e.getAttribute("aria-current"), v: e.value, text: e.textContent.slice(0, 200), ring: c.outlineStyle, y: scrollY, h: location.hash }; });
    const enter = async (sel, h) => { await page.focus(sel); await open(() => page.keyboard.press("Enter"), h); return at(); };
    let o;
    /* no move on load, also when the address is an old one that we redirect */
    for (const [from, to] of [["#/bulgular", null], ["#/olaylar", "#/olaylar"]]) {
      await page.goto("about:blank"); await page.goto(url(from));
      await until(page, () => document.querySelector("#view h1") && !document.querySelector("[data-cm-wait]") && location.hash !== "#/bulgular", null, 30000); await sleep(1500);
      o = await at(); if (o.el !== "body" || to && o.h !== to) bad(`${from}: focus moved on load`, o);
    }
    /* a filter keeps its focus while it changes the list and the address */
    await page.focus("#fq"); await page.keyboard.type("deprem"); await until(page, () => /deprem/.test(location.hash)); await sleep(500);
    o = await at(); if (o.el !== "fq" || o.v !== "deprem" || !/deprem/.test(o.h)) bad("typing in the filter", o);
    await page.focus("#fsort"); await page.selectOption("#fsort", "l"); await sleep(500); o = await at(); if (o.el !== "fsort") bad("sort menu", o);
    /* Enter on a card: focus on the new heading, without a ring, and Tab goes on from there. Back: heading again, old scroll position. */
    const card = "#flist .xcard:nth-child(9) a.xstretch"; await page.focus(card); await sleep(700);
    const y = (await at()).y, list = (await at()).h, href = await page.getAttribute(card, "href");
    o = await enter(card, href); const title = await page.evaluate(() => document.title);
    if (!o.h1 || !title.startsWith(o.text.slice(0, 40)) || o.ring !== "none" || o.y) bad("Enter on a card", { ...o, title });
    await page.keyboard.press("Tab"); if (!(await page.evaluate(() => !!document.activeElement.closest("#view") && getComputedStyle(document.activeElement).outlineStyle !== "none"))) bad("Tab after the heading", await at());
    await open(() => page.goBack(), list); o = await at(); if (!o.h1 || !y || Math.abs(o.y - y) > 2) bad(`Back: want y ${y}`, o);
    /* a tab of the same page stays under the reader's finger; the main menu opens a page */
    o = await enter('.subtab[href="#/olaylar?t=ilan"]', "#/olaylar?t=ilan"); if (o.href !== "#/olaylar?t=ilan" || o.cur !== "page") bad("sub-tab", o);
    await open(() => page.goBack(), list); o = await at(); if (!o.h1) bad("Back from a sub-tab", o);
    o = await enter('#nav a[href^="#/kurumlar"]', await page.getAttribute('#nav a[href^="#/kurumlar"]', "href")); if (!o.h1) bad("main menu", o);
    /* an address that scrolls to a chapter puts the focus there, not at the top */
    await go("#/yontem?s=kavramlar");
    if (!(await page.evaluate(() => document.activeElement.matches(".ym-panel:not([hidden]) h2")))) bad("chapter address", await at());
    /* the page's own redraw of the same address gives the control its focus back */
    await go("#/benim?t=denge"); await page.focus("#clearread"); await page.keyboard.press("Enter"); await sleep(600);
    o = await at(); if (o.el !== "clearread") bad("redraw of the same address", o);
    /* the charts never come before the skip link, not even while they are drawn */
    await page.goto("about:blank"); await page.goto(url("#/gundem?t=ortak")); await until(page, () => document.querySelector(".g6-box canvas"), null, 30000); await sleep(1500);
    if (!(await page.$(".g6-box canvas")) || await page.evaluate(() => window.__tab) > 0) bad("a chart canvas has a positive tabindex");
    await page.keyboard.press("Tab"); if (!(await page.evaluate(() => document.activeElement.matches(".skip")))) bad("first Tab is not the skip link", await at());
    await ctx.close();
  }
  await browser.close(); srv.close();
  fails.forEach((f) => console.error("FAIL", f));
  console.log(fails.length ? `${fails.length} failure(s)` : "smoke ok");
  process.exit(fails.length ? 1 : 0);
})();
