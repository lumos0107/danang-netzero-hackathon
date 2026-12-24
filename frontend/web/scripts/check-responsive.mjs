#!/usr/bin/env node
/**
 * Responsive check (P0-60): open every page of the web app at phone, tablet and desktop widths in the
 * installed Chrome (no browser download) and fail when a page scrolls sideways or a box runs past the
 * edge of the screen. Boxes inside a container that scrolls or clips sideways (tables, maps) are fine.
 * Read-only: it signs in by the persona cookie and clicks nothing.
 *
 *   node scripts/check-responsive.mjs [--base http://localhost:3000] [--locale vi] [--browser chrome]
 *                                     [--only /admin] [--width 390] [--shots <folder>]
 *
 * --shots saves a full-page picture of every page and width, for a person to look at.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/** Small phone, phone, tablet, small laptop, desktop. */
export const VIEWPORTS = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

const CORP = "/corp/sample-energy/da-nang/a-vuong-5";

/** One visit per page.tsx (tests/responsive.test.ts checks that none is missing), with its persona. */
export const VISITS = [
  // residents, no account
  { persona: null, path: "/" },
  { persona: null, path: "/about" },
  { persona: null, path: "/net-zero" },
  { persona: null, path: "/signin" },
  { persona: null, path: "/documents" },
  { persona: null, path: "/report" },
  { persona: null, path: "/check-report?code=EL-026-H7QK" },
  { persona: null, path: "/projects/a-vuong-5" },
  // staff
  { persona: "ha-le", path: "/admin" },
  { persona: "ha-le", path: "/admin/alerts" },
  { persona: "ha-le", path: "/admin/events" },
  { persona: "ha-le", path: "/admin/events/AL-0144" },
  { persona: "ha-le", path: "/admin/live" },
  { persona: "ha-le", path: "/admin/reports" },
  { persona: "ha-le", path: "/admin/documents" },
  { persona: "quang-vo", path: "/admin/campaigns" },
  { persona: "quang-vo", path: "/admin/devices" },
  { persona: "quang-vo", path: "/admin/users" },
  { persona: "quang-vo", path: "/admin/audit" },
  // corp
  { persona: "minh-tran", path: "/corp" },
  { persona: "minh-tran", path: "/corp/sample-energy/all/all" },
  ...["detail", "sensitivity", "compare", "decision", "construction", "impact", "reports", "commitments", "team"].map((s) => ({
    persona: "minh-tran",
    path: `${CORP}/${s}`,
  })),
];

/** Runs in the page: sideways scroll and the outermost boxes past the screen edge. */
function measure() {
  const vw = document.documentElement.clientWidth;
  const clippedByParent = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true;
    }
    return false;
  };
  const found = [];
  for (const el of document.body.querySelectorAll("*")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.position === "fixed") continue;
    if ((r.right > vw + 1 || r.left < -1) && !clippedByParent(el)) found.push(el);
  }
  const outer = found.filter((el) => !found.some((o) => o !== el && o.contains(el)));
  const name = (el) => {
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 3).join(".") : "";
    const text = (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 50);
    const r = el.getBoundingClientRect();
    return `<${el.tagName.toLowerCase()}${cls ? `.${cls}` : ""}> ${Math.round(r.left)}..${Math.round(r.right)} px "${text}"`;
  };
  return { sideways: document.documentElement.scrollWidth - vw, boxes: outer.slice(0, 5).map(name) };
}

async function main() {
  const { chromium } = await import("playwright-core");
  const arg = (name, fallback) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? process.argv[i + 1] : fallback;
  };
  const BASE = arg("base", "http://localhost:3000");
  const LOCALE = arg("locale", "vi");
  const ONLY = arg("only", "");
  const WIDTH = Number(arg("width", "0"));
  const SHOTS = arg("shots", "");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ channel: arg("browser", "chrome") });
  let failed = 0;
  let total = 0;
  try {
    for (const vp of VIEWPORTS.filter((v) => !WIDTH || v.width === WIDTH)) {
      const phone = vp.width < 768;
      for (const v of VISITS.filter((x) => x.path.startsWith(ONLY))) {
        total++;
        const context = await browser.newContext({ viewport: vp, isMobile: phone, hasTouch: phone, locale: LOCALE });
        if (v.persona) await context.addCookies([{ name: "persona", value: v.persona, url: BASE }]);
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(`script error: ${e.message}`));
        await page.goto(`${BASE}/${LOCALE}${v.path === "/" ? "" : v.path}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(700);
        const m = await page.evaluate(measure);
        const problems = [...errors];
        if (m.sideways > 1) problems.push(`page scrolls sideways by ${m.sideways} px`);
        for (const b of m.boxes) problems.push(`past the edge: ${b}`);
        if (SHOTS) {
          const file = `${vp.width}-${v.path.replace(/^\//, "").replace(/[/?=]/g, "_") || "home"}.jpg`;
          await page.screenshot({ path: join(SHOTS, file), fullPage: true, type: "jpeg", quality: 70 });
        }
        console.log(`${problems.length ? "FAIL" : "ok  "} ${String(vp.width).padStart(4)} ${v.path}${problems.map((p) => `\n       ${p}`).join("")}`);
        if (problems.length) failed++;
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  console.log(`${total - failed}/${total} page widths without sideways scroll or boxes past the edge`);
  process.exit(failed ? 1 : 0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
