/* Çapraz Manşet data loader (ADR-0002, ADR-0005).
   Fetches start.bin, the data of the first screen, then runs the app scripts in page order. The app asks for every other file
   through window.cmLoad when a page needs it (site/js/stage.js); pipeline/capraz_pipeline/stage.cjs writes the files. */
(function () {
  "use strict";
  var BASE = "data/";
  // theme first, so the loading screen already has the reader's saved colours
  try { var t = localStorage.getItem("yh-theme");
    document.documentElement.setAttribute("data-theme", t || "light"); } catch (e) { document.documentElement.setAttribute("data-theme", "light"); }
  var app = document.getElementById("app");

  function status(title, detail, size) {
    app.innerHTML = '<section class="wrap page" id="cm-load" style="padding-top:48px;padding-bottom:48px"><div role="status">' +
      '<div class="eyebrow">Çapraz Manşet</div><h1 style="font-size:var(--fs-h2)">' + title + '</h1><p class="lede">' + detail + "</p>" +
      (size ? '<p class="xsmall">' + size + "</p>" : "") + "</div></section>";
  }

  // Packs are gzip JSON. Hosts that serve only text get them base64-encoded (".txt", see
  // pipeline/capraz_pipeline/site.py); a host may also have decoded the gzip already. Check the bytes.
  var SUFFIX = window.CM_PACK_SUFFIX || "";
  /* "yaklaşık 61 MB" for a file size in bytes; a host may compress further. */
  window.cmSize = function (n) {
    var mb = (SUFFIX ? n * 4 / 3 : n) / 1e6;
    return n ? "yaklaşık " + (mb < 10 ? Math.max(.1, mb).toFixed(1).replace(".", ",").replace(",0", "") : Math.round(mb)) + " MB" : "";
  };
  function gunzip(bytes) {
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  }
  function unbase64(text) {
    var bin = atob(text), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function load(name, fresh) {
    return fetch(BASE + name + ".bin" + SUFFIX, fresh ? { cache: "reload" } : {}).then(function (r) {
      if (!r.ok) throw new Error(name + " " + r.status);
      return r.arrayBuffer();
    }).then(function (buf) {
      var u = new Uint8Array(buf);
      if (u[0] === 0x1f && u[1] === 0x8b) return gunzip(u);
      if (u[0] === 0x48 && u[1] === 0x34 && u[2] === 0x73 && u[3] === 0x49) // "H4sI": base64 of a gzip header
        return gunzip(unbase64(new TextDecoder().decode(u)));
      return new TextDecoder().decode(u);
    }).then(JSON.parse);
  }

  /* One of the other files. stamp: what start.bin says the file must carry. A different one comes from another build (the site
     was refreshed while this page was open, or a cache kept an old copy): fetch past the cache once, then refuse it (e.stale). */
  var busy = {};
  window.cmLoad = function (name, stamp) {
    var check = function (o) { if (o.stamp !== stamp) { var e = new Error(name + ": " + o.stamp + " != " + stamp); e.stale = true; throw e; } return o; };
    var clear = function () { delete busy[name]; };
    if (!busy[name]) { busy[name] = load(name).then(check).catch(function (e) { if (!e.stale) throw e; return load(name, true).then(check); }); busy[name].then(clear, clear); }
    return busy[name];
  };

  function start() {
    [].forEach.call(document.querySelectorAll('script[type="text/x-cm"]'), function (tpl) {
      var s = document.createElement("script");
      s.text = tpl.textContent; // inline scripts run synchronously and at global scope, as before
      document.body.appendChild(s);
    });
  }

  window.CM_LOGO = JSON.parse(document.getElementById("cm-logo").textContent);
  function boot() {
    var size = window.cmSize(window.CM_START || 0);
    if (size) size = "Açılış için veri boyutu: " + size + ".";
    status("Veri yükleniyor", "Olaylar ve kurumlar hazırlanıyor…", size);
    load("start").then(function (d) {
      window.DATA = d;
      start();
    }).catch(function (err) {
      console.error("Çapraz Manşet data load failed", err);
      status("Veri yüklenemedi", 'Veri dosyalarına şu anda erişilemiyor. <button type="button" class="xbtn" id="cm-retry">Yeniden dene</button>');
      document.getElementById("cm-retry").onclick = boot;
    });
  }
  boot();
})();
