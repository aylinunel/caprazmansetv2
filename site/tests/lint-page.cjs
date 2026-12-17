#!/usr/bin/env node
// Page lint (ADR 0004): every name the assembled page calls must be defined somewhere in it.
// The site files share one global namespace and call each other by bare function name, so a rename
// in one file breaks callers in another; this catches it in seconds instead of in the browser smoke test.
// Usage: node site/tests/lint-page.cjs <dir with index.html built by capraz_pipeline.site.assemble>
// Does not catch calls built from strings (window[name]).
const fs = require("fs");
const path = require("path");
const { Linter } = require("eslint");
const globals = require("globals");

const dir = process.argv[2];
if (!dir) { console.error("usage: lint-page.cjs <site dir>"); process.exit(64); }
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");

// All executable inline scripts, in page order, joined: they share one global scope at run time.
const blocks = [...html.matchAll(/<script(?:\s+type="([^"]*)")?[^>]*>([\s\S]*?)<\/script>/g)]
  .filter((m) => !m[1] || m[1] === "text/x-cm")
  .map((m) => m[2].replace(/<\\\/script/g, "</script"));
if (blocks.length < 3) { console.error(`lint-page: expected the loader, Turkish layer and app scripts, found ${blocks.length}`); process.exit(1); }
const code = blocks.join("\n;\n");

// Libraries loaded at run time from vendor/, the Turkish layer's namespace, and two guarded names.
const known = ["CM3", "d3", "gsap", "ScrollTrigger", "Lenis", "G6", "NodeFilter", "module"];
const messages = new Linter().verify(code, {
  languageOptions: {
    ecmaVersion: "latest",
    sourceType: "script",
    globals: { ...globals.browser, ...Object.fromEntries(known.map((k) => [k, "readonly"])) },
  },
  rules: { "no-undef": "error" },
});

const lines = code.split("\n");
for (const m of messages) console.error(`line ${m.line}: ${m.message}  | ${(lines[m.line - 1] || "").trim().slice(0, 120)}`);
if (messages.length) { console.error(`lint-page: ${messages.length} problem(s)`); process.exit(1); }
console.log(`lint-page ok: ${blocks.length} scripts, ${lines.length} lines, no undefined names`);
