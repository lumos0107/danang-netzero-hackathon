#!/usr/bin/env node
/**
 * Check the static GitHub Pages copy (P0-48) before it is published.
 *
 *   npm run build:pages && node scripts/check-pages.mjs [--browser chrome|msedge]
 *
 * Serves out-pages/ under /ecolisten the way GitHub Pages does (folder -> index.html, else 404.html),
 * opens the main page of each actor in the installed Chrome (no browser download) as the matching
 * sample persona, and fails when a page shows an error box, throws, asks for a file that is not there,
 * or makes an /api read the snapshot cannot answer. Read-only: it clicks nothing.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "out-pages");
const BASE = arg("base", "/ecolisten");
const CHANNEL = arg("browser", "chrome");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const VISITS = [
  // residents, no account
  ["-", "/vi/"],
  ["-", "/en/about/"],
  ["-", "/en/net-zero/"],
  ["-", "/vi/net-zero/"],
  ["-", "/ko/signin/"],
  ["-", "/vi/documents/"],
  ["-", "/vi/report/"],
  ["-", "/vi/check-report/?code=EL-026-H7QK"],
  ["-", "/vi/projects/a-vuong-5/"],
  // staff
  ["ha-le", "/vi/admin/"],
  ["ha-le", "/vi/admin/alerts/"],
  ["ha-le", "/vi/admin/events/"],
  ["ha-le", "/vi/admin/events/AL-0144/"],
  ["ha-le", "/vi/admin/live/"],
  ["ha-le", "/vi/admin/reports/"],
  ["ha-le", "/vi/admin/documents/"],
  ["quang-vo", "/vi/admin/campaigns/"],
  ["quang-vo", "/vi/admin/devices/"],
  ["quang-vo", "/vi/admin/users/"],
  ["quang-vo", "/vi/admin/audit/"],
  // corp
  ["minh-tran", "/vi/corp/"],
  ["minh-tran", "/vi/corp/sample-energy/all/all/"],
  ...["", "detail/", "sensitivity/", "compare/", "decision/", "construction/", "impact/", "reports/", "commitments/", "team/"].map(
    (s) => ["minh-tran", `/en/corp/sample-energy/da-nang/a-vuong-5/${s}`],
  ),
];

function serve(req, res) {
  const url = new URL(req.url, "http://x");
  let path = decodeURIComponent(url.pathname);
  const send = (code, file) => {
    res.writeHead(code, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
    res.end(readFileSync(file));
  };
  if (!path.startsWith(`${BASE}/`)) return send(404, join(OUT, "404.html"));
  path = normalize(path.slice(BASE.length)).replace(/\\/g, "/");
  let file = join(OUT, path);
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith("/")) {
      res.writeHead(301, { Location: `${BASE}${path}/${url.search}` });
      return res.end();
    }
    file = join(file, "index.html");
  }
  return existsSync(file) ? send(200, file) : send(404, join(OUT, "404.html"));
}

if (!existsSync(join(OUT, "index.html"))) {
  console.error("out-pages/ is missing: run npm run build:pages first.");
  process.exit(1);
}
const server = createServer(serve).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ channel: CHANNEL });
let failed = 0;
try {
  for (const [persona, path] of VISITS) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    if (persona !== "-") await context.addCookies([{ name: "persona", value: persona, url: origin }]);
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (e) => problems.push(`script error: ${e.message}`));
    page.on("console", (m) => m.text().includes("static demo:") && problems.push(m.text()));
    page.on("response", (r) => {
      if (r.url().startsWith(origin) && r.status() >= 400) problems.push(`${r.status()} ${r.url().slice(origin.length)}`);
    });
    await page.goto(origin + BASE + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    // Next's route announcer is an empty role="alert" too; error boxes have text
    const boxes = (await page.locator('[role="alert"]').allInnerTexts()).filter((b) => b.trim());
    for (const b of boxes) problems.push(`error box: ${b.replace(/\s+/g, " ").slice(0, 120)}`);
    const banner = await page.locator('[role="note"]').first().innerText().catch(() => "");
    if (!banner) problems.push("no online-demo banner");
    console.log(`${problems.length ? "FAIL" : "ok  "} ${persona.padEnd(9)} ${path}${problems.map((p) => `\n       ${p}`).join("")}`);
    if (problems.length) failed++;
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
console.log(`${VISITS.length - failed}/${VISITS.length} pages clean`);
process.exit(failed ? 1 : 0);
