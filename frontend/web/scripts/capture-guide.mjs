/**
 * P0-43: captures the screenshots used by docs/USER_GUIDE.md (docs/images/guide/*.jpg).
 * P0-61: and the product tour of README.md (docs/images/screens/*.png).
 *
 * Read-only: it opens pages, opens a map card, opens the company switcher and fills the report
 * form without sending it. It creates no event, sends no report and signs nothing, so the demo
 * data stays as seeded.
 *
 * Needs: the stack running (web on :3000, API on :8000, seeded data) and Google Chrome or
 * Microsoft Edge installed (playwright-core drives the installed browser; it downloads none).
 *
 *   cd frontend/web
 *   node scripts/capture-guide.mjs                      # every shot
 *   node scripts/capture-guide.mjs --only admin-        # shots whose name starts with admin-
 *   node scripts/capture-guide.mjs --set readme         # only the README pictures (guide | readme)
 *   node scripts/capture-guide.mjs --base http://localhost:3000 --browser msedge
 *
 * A shot fails when the page shows an error box (API down or restarting), so a broken picture
 * never replaces a good one silently.
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "http://localhost:3000");
const ONLY = arg("only", "");
const SET = arg("set", "");
const CHANNEL = arg("browser", "chrome");
const LOCALE = "en";
const IMAGES = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "docs", "images");
const OUT = join(IMAGES, "guide");
const SCREENS = join(IMAGES, "screens");

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const MAX_HEIGHT = 2600; // a full-page shot is cut here
const JPEG_QUALITY = 85; // JPEG keeps 30+ pictures small enough for git
const CORP = "/corp/sample-energy";
const ERROR_TEXT = /The server had an error|The server cannot be reached|Something went wrong/;

/**
 * One shot = one picture in the guide.
 * persona: sample person signed in (none = resident) · full: whole page · map: wait for tiles ·
 * act: what to click before the picture · part: picture of one element only ·
 * expectError: the error box is the point of the picture.
 */
const SHOTS = [
  // everyone
  { name: "common-signin", path: "/signin" },
  { name: "common-about", path: "/about" },
  // residents, no account
  { name: "resident-map", path: "/", map: true, act: (p) => p.getByRole("button", { name: /A Vương 5/ }).first().click() },
  { name: "resident-map-phone", path: "/", map: true, viewport: PHONE },
  { name: "resident-project", path: "/projects/a-vuong-5", full: true, map: true },
  { name: "resident-report", path: "/report", full: true, map: true, act: fillReport },
  { name: "resident-check-report", path: "/check-report?code=EL-026-H7QK", full: true },
  { name: "resident-documents", path: "/documents", full: true },
  // corp (company) site
  { name: "corp-portfolio", path: `${CORP}/all/all`, persona: "minh-tran", full: true, map: true },
  { name: "corp-switcher", path: `${CORP}/all/all`, persona: "minh-tran", map: true, act: openSwitcher },
  { name: "corp-detail", path: `${CORP}/da-nang/a-vuong-5/detail`, persona: "minh-tran", full: true, map: true },
  { name: "corp-sensitivity", path: `${CORP}/da-nang/all/sensitivity`, persona: "minh-tran", full: true, map: true },
  { name: "corp-compare", path: `${CORP}/da-nang/all/compare`, persona: "minh-tran", full: true },
  { name: "corp-decision", path: `${CORP}/da-nang/song-tranh-5/decision`, persona: "minh-tran", full: true },
  { name: "corp-construction", path: `${CORP}/da-nang/a-vuong-5/construction`, persona: "minh-tran", full: true, map: true },
  { name: "corp-reports", path: `${CORP}/all/all/reports`, persona: "minh-tran", full: true },
  { name: "corp-commitments", path: `${CORP}/all/all/commitments`, persona: "minh-tran", full: true },
  { name: "corp-team", path: `${CORP}/all/all/team`, persona: "minh-tran", full: true },
  { name: "corp-out-of-scope", path: `${CORP}/all/all`, persona: "lan-nguyen", expectError: /You do not belong to this organisation/ },
  // staff: moderator Ha Le (administrator Quang Vo for the users page)
  { name: "admin-operations", path: "/admin", persona: "ha-le", full: true },
  { name: "admin-alerts", path: "/admin/alerts", persona: "ha-le", full: true },
  { name: "admin-events", path: "/admin/events", persona: "ha-le" },
  { name: "admin-event-step4", path: "/admin/events/AL-0142", persona: "ha-le", full: true },
  { name: "admin-event-closed", path: "/admin/events/AL-0141", persona: "ha-le", full: true },
  { name: "admin-live", path: "/admin/live", persona: "ha-le" },
  { name: "admin-reports", path: "/admin/reports", persona: "ha-le", full: true },
  { name: "admin-documents", path: "/admin/documents", persona: "ha-le", full: true },
  { name: "admin-campaigns", path: "/admin/campaigns", persona: "ha-le" },
  { name: "admin-devices", path: "/admin/devices", persona: "ha-le", full: true },
  { name: "admin-users", path: "/admin/users", persona: "quang-vo", full: true },
  { name: "admin-audit", path: "/admin/audit", persona: "ha-le" },
  // staff: ranger Tuan Ho opens the same step-4 event and cannot decide it
  { name: "ranger-event-step4", path: "/admin/events/AL-0142", persona: "tuan-ho", part: decisionCard },
];

/** README product tour: one screen each (PNG), English except the Vietnamese phone. */
const README_SHOTS = [
  { name: "resident-map", path: "/", map: true },
  { name: "resident-map-vi-phone", path: "/", map: true, viewport: PHONE, locale: "vi", dpr: 2 },
  { name: "report-form", path: "/report", map: true, act: fillReport },
  { name: "event-graph", path: "/admin/events/AL-0144", persona: "ha-le" },
  { name: "live-listen", path: "/admin/live", persona: "ha-le" },
  { name: "corp-decision", path: `${CORP}/da-nang/song-tranh-5/decision`, persona: "minh-tran" },
  { name: "corp-overview", path: `${CORP}/all/all`, persona: "minh-tran", map: true },
  { name: "corp-detail", path: `${CORP}/da-nang/a-vuong-5/detail`, persona: "minh-tran", map: true },
  { name: "jeju-map", path: "/", map: true, act: openJeju },
  { name: "landing", path: "/about", map: true },
].map((s) => ({ ...s, dir: SCREENS, png: true }));

async function fillReport(page) {
  await page.locator("fieldset label:visible", { hasText: "Noise or blasting" }).first().click();
  await page.getByLabel("Which project is it about?").selectOption({ label: "A Vương 5" });
  const fill = (label, value) => page.getByLabel(label).first().fill(value);
  await fill("Place", "Near the bridge, forest edge");
  await fill("Short title", "Noise after 18:00");
  await fill("What did you see or hear?", "I heard machinery again after 18:00, close to the forest edge.");
}

async function openJeju(page) {
  await page.getByRole("button", { name: /^Jeju/ }).first().click();
  await page.waitForTimeout(400);
}

async function openSwitcher(page) {
  await page.locator("button[aria-expanded]:visible", { hasText: "Sample Energy Co." }).first().click();
  await page.waitForTimeout(400);
}

function decisionCard(page) {
  return page.locator("section", { has: page.getByRole("heading", { name: "Your decision" }) });
}

async function settle(page, map) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page
    .waitForFunction(() => !document.body.innerText.includes("Loading…"), null, { timeout: 15_000 })
    .catch(() => console.warn("  still loading after 15 s"));
  if (map) {
    await page.waitForSelector(".maplibregl-canvas", { timeout: 15_000 }).catch(() => {});
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(2_500); // tiles fade in
  }
  await page.waitForTimeout(400);
}

/** Grow the window to the page height so sticky full-height sidebars reach the bottom. */
async function growToPage(page, s) {
  const width = (s.viewport ?? DESKTOP).width;
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.min(height, MAX_HEIGHT) });
  await settle(page, s.map);
}

async function shoot(browser, s) {
  const viewport = s.viewport ?? DESKTOP;
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: s.dpr ?? 1,
    locale: s.locale ?? LOCALE,
    reducedMotion: "reduce",
    isMobile: viewport === PHONE,
    hasTouch: viewport === PHONE,
  });
  if (s.persona) await context.addCookies([{ name: "persona", value: s.persona, url: BASE }]);
  const page = await context.newPage();
  try {
    await page.goto(`${BASE}/${s.locale ?? LOCALE}${s.path === "/" ? "" : s.path}`, { waitUntil: "domcontentloaded" });
    await settle(page, s.map);
    if (s.act) {
      await s.act(page);
      await settle(page, false);
    }
    const text = await page.evaluate(() => document.body.innerText);
    if (s.expectError ? !s.expectError.test(text) : ERROR_TEXT.test(text)) {
      throw new Error(s.expectError ? "the expected error is missing" : "the page shows an error box");
    }
    if (s.full) await growToPage(page, s);
    const file = join(s.dir ?? OUT, `${s.name}.${s.png ? "png" : "jpg"}`);
    const opts = s.png
      ? { path: file, type: "png", animations: "disabled" }
      : { path: file, type: "jpeg", quality: JPEG_QUALITY, animations: "disabled" };
    await (s.part ? s.part(page).screenshot(opts) : page.screenshot(opts));
  } finally {
    await context.close();
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: CHANNEL });
  const sets = { guide: SHOTS, readme: README_SHOTS };
  const shots = (SET ? sets[SET] : [...SHOTS, ...README_SHOTS]).filter((s) => s.name.startsWith(ONLY));
  let failed = 0;
  for (const s of shots) {
    try {
      await shoot(browser, s);
      console.log(`ok   ${s.name}`);
    } catch (e) {
      failed += 1;
      console.error(`FAIL ${s.name}: ${e.message.split("\n")[0]}`);
    }
  }
  await browser.close();
  console.log(`${shots.length - failed}/${shots.length} screenshots in ${SET === "readme" ? SCREENS : SET === "guide" ? OUT : IMAGES}`);
  process.exitCode = failed ? 1 : 0;
}

main();
