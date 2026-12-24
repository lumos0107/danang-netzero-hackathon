#!/usr/bin/env node
/**
 * Draw the phase-0 architecture (P0-46) as docs/images/architecture.svg and a 2x PNG copy for slides.
 *
 * Layout: zones with a dashed border and a label pill; cards with an accent bar, icon tile, title,
 * one or two lines of detail, a tag pill and a route or port. Every fact on a card comes from the code:
 * apps/api/ecolisten_api/modules (one card per module), docker-compose.yml (ports), models/registry.json.
 *
 *   node scripts/draw-architecture.mjs [--browser chrome|msedge]
 *
 * It drives the installed Chrome (no browser download) only to render the PNG and to check that no text
 * runs past its box; it fails when one does.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "docs", "images");

const W = 1660;
const H = 1024;
const SANS = "Inter, 'Segoe UI', system-ui, -apple-system, Helvetica, Arial, sans-serif";
const MONO = "'JetBrains Mono', 'Cascadia Mono', Consolas, 'SFMono-Regular', Menlo, monospace";

/** accent, light tint, dark text */
const C = {
  orange: ["#F59E0B", "#FEF3C7", "#B45309"],
  rose: ["#E11D48", "#FFE4E6", "#BE123C"],
  blue: ["#2563EB", "#DBEAFE", "#1D4ED8"],
  indigo: ["#4F46E5", "#E0E7FF", "#4338CA"],
  violet: ["#7C3AED", "#EDE9FE", "#6D28D9"],
  teal: ["#0D9488", "#CCFBF1", "#0F766E"],
  green: ["#16A34A", "#DCFCE7", "#15803D"],
};
const GREY = "#64748B";

/** 24x24 stroke icons drawn for this diagram */
const ICON = {
  logo: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14c2.9.3 5 2.8 5 6"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 12.5h18"/>',
  shield: '<path d="M12 3l7 3v5.5c0 4.4-3 8-7 9.5-4-1.5-7-5.1-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/>',
  map: '<path d="M3 6.5l6-3 6 3 6-3v14l-6 3-6-3-6 3z"/><path d="M9 3.5v14M15 6.5v14"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  clipboard: '<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 10h6M9 14h6M9 18h3.5"/>',
  pulse: '<path d="M3 12h4l2.5-6.5 5 13L17 12h4"/>',
  steps: '<path d="M3.5 6.5l1.8 1.8 3-3.3M3.5 13.5l1.8 1.8 3-3.3M11.5 7h9M11.5 14h9M11.5 20h9M4.5 20h2"/>',
  message: '<path d="M4 4.5h16v11.5H9.5L4 20.5z"/><path d="M8 9h8M8 12.3h5"/>',
  scale: '<path d="M12 3.5v17M7 20.5h10M5.5 7h13M12 5l0 2"/><path d="M5.5 7l-3 6.5a3 3 0 0 0 6 0zM18.5 7l-3 6.5a3 3 0 0 0 6 0z"/>',
  key: '<circle cx="8" cy="15.5" r="4"/><path d="M11 12.5l9-9M16.5 7l3 3M14 9.5l2 2"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
  layers: '<path d="M12 3.5l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  bars: '<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>',
  database:
    '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  file: '<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5M9 12.5h7M9 16.5h7"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4.2 4.2 0 0 1 .3 8.5"/><path d="M12 12v8M9 17l3 3 3-3"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
/** rough width for sizing pills; the render step measures the real width and fails on overflow */
const est = (s, px, mono = false) => Math.ceil(String(s).length * px * (mono ? 0.62 : 0.56));

const out = [];
const put = (s) => out.push(s);
const nodes = []; // connector start nodes, drawn after the cards so no card hides them
let pills = 0;
/**
 * Pill background whose width the render step sets from the measured text: data-pill links it to its
 * text (data-fit), data-pad is the padding, data-cx keeps a centred pill centred.
 */
const pill = (attrs, pad, cx) => {
  pills += 1;
  put(`<rect data-pill="${pills}" data-pad="${pad}"${cx === undefined ? "" : ` data-cx="${cx}"`} ${attrs}/>`);
  return pills;
};

function text(x, y, s, { size = 13, weight = 400, fill = "#0F172A", anchor = "start", mono = false, cls, w, fit, role } = {}) {
  const a = [`x="${x}"`, `y="${y}"`, `font-size="${size}"`, `fill="${fill}"`];
  if (weight !== 400) a.push(`font-weight="${weight}"`);
  if (anchor !== "start") a.push(`text-anchor="${anchor}"`);
  if (mono) a.push(`font-family="${MONO}"`);
  if (cls) a.push(`class="${cls}"`);
  if (w) a.push(`data-w="${w}"`);
  if (fit) a.push(`data-fit="${fit}"`);
  if (role) a.push(`data-role="${role}"`);
  put(`<text ${a.join(" ")}>${esc(s)}</text>`);
}

function icon(name, x, y, color, size = 24, width = 1.8) {
  const k = size / 24;
  put(
    `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${color}" stroke-width="${width / k}" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</g>`,
  );
}

/** label pill sitting on a zone's top border */
function zoneLabel(x, y, label, dot, size = 15) {
  const id = pill(`x="${x}" y="${y - 15}" width="${est(label, size) + 48}" height="30" rx="15" fill="#FFFFFF" stroke="#E2E8F0"`, 48);
  put(`<circle cx="${x + 18}" cy="${y}" r="4.5" fill="${dot}"/>`);
  text(x + 31, y + 5, label, { size, weight: 700, fit: id });
}

function zone(x, y, w, h, color, tint, label) {
  put(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${tint}" fill-opacity="0.55" stroke="${color}" stroke-width="1.5" stroke-dasharray="6 5"/>`,
  );
  zoneLabel(x + 24, y, label, color);
}

function nest(x, y, w, h, label) {
  put(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#FFFFFF" fill-opacity="0.6" stroke="#86EFAC" stroke-width="1.2"/>`);
  const id = pill(`x="${x + 16}" y="${y - 13}" width="${est(label, 13) + 42}" height="26" rx="13" fill="#FFFFFF" stroke="#BBF7D0"`, 42);
  put(`<circle cx="${x + 32}" cy="${y}" r="4" fill="${C.green[0]}"/>`);
  text(x + 44, y + 4.5, label, { size: 13, weight: 700, fill: "#14532D", fit: id });
}

const CARD_H = 112;
function card(x, y, w, { color, ic, title, lines, tag, port }) {
  const [accent, tint, dark] = C[color];
  put(`<rect x="${x}" y="${y}" width="${w}" height="${CARD_H}" rx="14" fill="#FFFFFF" stroke="#E5E9F0" filter="url(#sh)"/>`);
  put(`<rect x="${x}" y="${y + 14}" width="4" height="${CARD_H - 28}" rx="2" fill="${accent}"/>`);
  put(`<rect x="${x + 18}" y="${y + 16}" width="38" height="38" rx="10" fill="${tint}"/>`);
  icon(ic, x + 25, y + 23, accent);
  text(x + 70, y + 34, title, { size: 15.5, weight: 700, cls: "title", w: w - 84 });
  lines.forEach((l, i) => text(x + 70, y + 55 + i * 17, l, { size: 12.5, fill: GREY, w: w - 84 }));
  const tw = est(tag, 12) + 22;
  const id = pill(`x="${x + 18}" y="${y + CARD_H - 32}" width="${tw}" height="22" rx="7" fill="${tint}"`, 22);
  text(x + 18 + 11, y + CARD_H - 16.5, tag, { size: 12, weight: 600, fill: dark, fit: id });
  text(x + w - 16, y + CARD_H - 16.5, port, { size: 12, fill: "#334155", anchor: "end", mono: true, w: w - tw - 50 });
}

const LINE = {
  grey: { stroke: GREY, dash: "", marker: "ag" },
  red: { stroke: C.rose[0], dash: "7 5", marker: "ar" },
  indigo: { stroke: C.indigo[0], dash: "7 5", marker: "ai" },
};
/** polyline with a hollow node at the start and an arrowhead at the end */
function wire(points, kind, { node = true, arrow = true } = {}) {
  const s = LINE[kind];
  const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  put(
    `<path d="${d}" fill="none" stroke="${s.stroke}" stroke-width="2"${s.dash ? ` stroke-dasharray="${s.dash}"` : ""}${arrow ? ` marker-end="url(#${s.marker})"` : ""}/>`,
  );
  if (node) nodes.push(`<circle cx="${points[0][0]}" cy="${points[0][1]}" r="4.5" fill="#FFFFFF" stroke="${s.stroke}" stroke-width="2"/>`);
}

/** monospace pill centred on a connector */
function tagOn(cx, cy, label, kind) {
  const w = est(label, 11.5, true) + 24;
  const [fill, stroke, ink] =
    kind === "red" ? ["#FFF1F2", "#FECDD3", C.rose[2]] : kind === "indigo" ? ["#EEF2FF", "#C7D2FE", C.indigo[2]] : ["#FFFFFF", "#CBD5E1", "#1E293B"];
  const id = pill(`x="${cx - w / 2}" y="${cy - 11}" width="${w}" height="22" rx="11" fill="${fill}" stroke="${stroke}"`, 24, cx);
  text(cx, cy + 4, label, { size: 11.5, fill: ink, anchor: "middle", mono: true, fit: id });
}

// ---------------------------------------------------------------- layout
const ROW = (i) => 176 + i * 124; // card tops in the upper zones
const MID = (i) => ROW(i) + CARD_H / 2;
const A = 40; // people column
const B = 496; // web column
const C1 = 952; // API column 1
const C2 = 1294; // API column 2
const CW = 300;
const CWC = 326;
const TOP = 140;
const TOP_END = ROW(3) + CARD_H + 16; // 676
const BOT = TOP_END + 92; // 768
const BOT_CARD = BOT + 64; // 832
const BOT_END = BOT_CARD + CARD_H + 32; // 976

put(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${SANS}">`);
put("<title>EcoListen phase-0 architecture</title>");
put(
  "<desc>People and sound sources use three web sites (Next.js) that call a FastAPI API of ten modules; the API keeps state in PostgreSQL, reads reference files, fetches three Zenodo clips once and proxies Vietmap tiles.</desc>",
);
put("<defs>");
put('<filter id="sh" x="-10%" y="-15%" width="120%" height="140%"><feDropShadow dx="0" dy="2" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.07"/></filter>');
put('<pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="#D5DCE6"/></pattern>');
for (const [id, color] of [
  ["ag", GREY],
  ["ar", C.rose[0]],
  ["ai", C.indigo[0]],
]) {
  put(
    `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`,
  );
}
put('<linearGradient id="logo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2F9E63"/><stop offset="1" stop-color="#1B6B44"/></linearGradient>');
put("</defs>");

// background and header
put(`<rect width="${W}" height="${H}" fill="#F8FAFC"/>`);
put(`<rect y="104" width="${W}" height="${H - 104}" fill="url(#dots)"/>`);
put(`<rect width="${W}" height="104" fill="#FFFFFF"/>`);
put(`<path d="M0 104.5H${W}" stroke="#E2E8F0"/>`);
put('<rect x="24" y="22" width="58" height="58" rx="15" fill="url(#logo)"/>');
icon("logo", 37, 35, "#FFFFFF", 32, 2.4);
text(100, 50, "EcoListen · Phase-0 architecture", { size: 26, weight: 800, w: 470, role: "headline" });
// the render step moves the badge to just after the measured headline
const badge = "Runs today on one laptop · pitch 29 Dec 2026";
const bid = pill(`x="590" y="28" width="${est(badge, 13.5) + 28}" height="28" rx="14" fill="#ECFDF3" stroke="#86D9A8" data-role="badge"`, 28);
text(590 + 14, 47, badge, { size: 13.5, weight: 600, fill: "#15803D", fit: bid, role: "badge-text" });
text(
  100,
  80,
  "Next.js web and FastAPI API in Docker Compose inside WSL. Every alert waits for a person; sample data and simulated events are labelled in the UI.",
  { size: 14.5, fill: "#475569", w: 1100 },
);
// legend
for (const [x, kind, label] of [
  [1062, "red", "Sound path (1-s WAV)"],
  [1288, "indigo", "Outside call via the API"],
  [1528, "grey", "Request"],
]) {
  const s = LINE[kind];
  put(`<path d="M${x} 43H${x + 34}" stroke="${s.stroke}" stroke-width="2.5"${s.dash ? ' stroke-dasharray="7 5"' : ""}/>`);
  text(x + 44, 48, label, { size: 14, fill: "#334155", w: 180 });
}

// zones
zone(24, TOP, 332, TOP_END - TOP, C.orange[0], "#FFF8EB", "People and sound");
zone(480, TOP, 332, TOP_END - TOP, C.blue[0], "#EFF5FF", "Web · Next.js 16 · vi / en / ko");
zone(936, TOP, 700, TOP_END - TOP, C.indigo[0], "#F1F2FF", "API · FastAPI · 10 modules · :8000");
zone(24, BOT, 1612, BOT_END - BOT, C.green[0], "#EFFCF3", "Data and outside sources");
nest(40, BOT + 34, 780, BOT_END - BOT - 50, "Docker Compose in WSL");
nest(840, BOT + 34, 780, BOT_END - BOT - 50, "Outside, over the internet");

// connectors first, so cards and pills sit on top
const people = ["no account", "demo sign-in", "demo sign-in"];
people.forEach((label, i) => {
  wire([[A + CW, MID(i)], [B - 2, MID(i)]], "grey");
  tagOn((A + CW + B) / 2, MID(i), label, "grey");
});
wire([[A + CW, MID(3)], [B - 2, MID(3)]], "red");
tagOn((A + CW + B) / 2, MID(3), "sound ~1 m", "red");

const bus = 874;
[0, 2].forEach((i) => wire([[B + CW, MID(i)], [bus, MID(i)]], "grey", { arrow: false }));
put(`<path d="M${bus} ${MID(0)}V${MID(2)}" stroke="${GREY}" stroke-width="2"/>`);
wire([[B + CW, MID(1)], [934, MID(1)]], "grey");
tagOn(bus, (MID(0) + MID(1)) / 2, "REST /api/*", "grey");
wire([[B + CW, MID(3)], [C1 - 2, MID(3)]], "red");
tagOn(bus, MID(3), "1-s WAV", "red");

const pgX = 400;
const refX = 740;
wire([[976, TOP_END], [976, 712], [pgX, 712], [pgX, BOT_CARD - 2]], "grey");
tagOn(560, 712, "SQL · state + audit log", "grey");
wire([[1016, TOP_END], [1016, 736], [refX, 736], [refX, BOT_CARD - 2]], "grey");
tagOn(880, 736, "configs · CSV", "grey");
wire([[1180, TOP_END], [1180, BOT_CARD - 2]], "indigo");
tagOn(1180, 712, "3 clips, once", "indigo");
wire([[1500, TOP_END], [1500, BOT_CARD - 2]], "indigo");
tagOn(1500, 712, "raster tiles", "indigo");

// people
card(A, ROW(0), CW, {
  color: "orange", ic: "users", title: "Residents and the public",
  lines: ["Map, report an issue, follow it", "with a private key; /about page"], tag: "No account", port: "browser",
});
card(A, ROW(1), CW, {
  color: "orange", ic: "briefcase", title: "Corp users",
  lines: ["Owner, site manager, contractor,", "consultant (sample personas)"], tag: "Sample data", port: "browser",
});
card(A, ROW(2), CW, {
  color: "orange", ic: "shield", title: "Moderators and rangers",
  lines: ["Confirm every alert (step 4),", "check the field (step 6)"], tag: "Human review", port: "browser",
});
card(A, ROW(3), CW, {
  color: "rose", ic: "mic", title: "Phone and laptop mic",
  lines: ["A phone plays a real clip about", "1 m from the laptop microphone"], tag: "Sound source", port: "demo",
});

// web
card(B, ROW(0), CW, {
  color: "blue", ic: "map", title: "Resident site",
  lines: ["MapLibre map: 42 plants, 13", "candidates; report and check it"], tag: "Public", port: ":3000 /{locale}",
});
card(B, ROW(1), CW, {
  color: "blue", ic: "grid", title: "Corp site",
  lines: ["Org → region → project in the URL;", "alerts by zone, decision support"], tag: "Corp scope", port: "/{locale}/corp/…",
});
card(B, ROW(2), CW, {
  color: "blue", ic: "clipboard", title: "Admin site",
  lines: ["Queue by urgency, 7-step event", "page, reports, devices, audit log"], tag: "Staff", port: "/{locale}/admin",
});
card(B, ROW(3), CW, {
  color: "rose", ic: "pulse", title: "Live listen",
  lines: ["Level meter in the admin site;", "sends the mic in 1-s WAV chunks"], tag: "Sound path", port: "/admin/live",
});

// API modules (apps/api/ecolisten_api/modules)
card(C1, ROW(0), CWC, {
  color: "indigo", ic: "steps", title: "events",
  lines: ["7 steps; windows within 2 s merge;", "the log is locked on close"], tag: "Human review", port: "/api/events",
});
card(C2, ROW(0), CWC, {
  color: "indigo", ic: "message", title: "reports",
  lines: ["The reporter stays hidden from the", "corp; only a moderator closes"], tag: "Residents", port: "/api/reports",
});
card(C1, ROW(1), CWC, {
  color: "violet", ic: "scale", title: "decisions",
  lines: ["Ruleset da-nang-0.1: avoid or survey", "more, shown as a range, not AI"], tag: "Ruleset", port: "/api/corp/…",
});
card(C2, ROW(1), CWC, {
  color: "indigo", ic: "key", title: "identity + corp",
  lines: ["Persona cookie (demo sign-in);", "person ↔ org ↔ project scopes"], tag: "Roles", port: "/api/corp",
});
card(C1, ROW(2), CWC, {
  color: "blue", ic: "sliders", title: "admin",
  lines: ["Operations, alerts, documents,", "devices, users and the audit log"], tag: "Staff", port: "/api/admin",
});
card(C2, ROW(2), CWC, {
  color: "teal", ic: "globe", title: "sites · public",
  lines: ["Species on a 0.1° grid, 72 h after", "a person confirms them"], tag: "Public", port: "/api/map",
});
card(C1, ROW(3), CWC, {
  color: "rose", ic: "bars", title: "ingest + detectors",
  lines: ["Loudness threshold today;", "0 of 3 ONNX models delivered"], tag: "Sound in", port: "/api/ingest",
});
card(C2, ROW(3), CWC, {
  color: "indigo", ic: "layers", title: "basemap proxy",
  lines: ["Vietmap raster tiles; OpenFreeMap", "when Vietmap refuses the key"], tag: "Key on server", port: "/api/basemap",
});

// data and outside
card(56, BOT_CARD, 366, {
  color: "teal", ic: "database", title: "PostgreSQL 18",
  lines: ["Events, reports, audit log, people,", "orgs and projects"], tag: "Storage", port: ":5432",
});
card(438, BOT_CARD, 366, {
  color: "teal", ic: "file", title: "Reference data in git",
  lines: ["data/reference CSV, configs/regions", "and configs/rulesets"], tag: "Files", port: "read once",
});
card(856, BOT_CARD, 366, {
  color: "green", ic: "cloud", title: "Zenodo recordings",
  lines: ["3 real clips (CC BY 4.0), fetched once,", "SHA-256 checked, not in git"], tag: "Real audio", port: "at setup",
});
card(1238, BOT_CARD, 366, {
  color: "green", ic: "pin", title: "Vietmap · OpenFreeMap",
  lines: ["Raster tiles for Vietnam; OpenStreetMap", "data for the open fallback"], tag: "Base map", port: "tiles",
});

put(nodes.join("\n"));
text(
  24,
  H - 20,
  "Ports bind to 127.0.0.1 · the Vietmap key is added by the proxy and lives only in .env · recorder locations are never public · sample data and simulated events are labelled in the UI",
  { size: 12.5, fill: GREY, w: W - 48 },
);
put("</svg>");

// ---------------------------------------------------------------- check, write, render
const withWidths = out.join("\n");
const browser = await chromium.launch({ channel: arg("browser", "chrome") });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><html><body style="margin:0">${withWidths}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => {
    const len = (t) => Math.ceil(t.getComputedTextLength());
    // pills take the width of their measured text
    for (const r of document.querySelectorAll("rect[data-pill]")) {
      const t = document.querySelector(`text[data-fit="${r.dataset.pill}"]`);
      const w = len(t) + Number(r.dataset.pad);
      r.setAttribute("width", String(w));
      if (r.dataset.cx) r.setAttribute("x", String(Number(r.dataset.cx) - w / 2));
    }
    // the badge sits 18 px after the headline
    const head = document.querySelector('text[data-role="headline"]');
    const bx = Number(head.getAttribute("x")) + len(head) + 18;
    document.querySelector('rect[data-role="badge"]').setAttribute("x", String(bx));
    document.querySelector('text[data-role="badge-text"]').setAttribute("x", String(bx + 14));
    const bad = [...document.querySelectorAll("text[data-w]")]
      .map((t) => ({ s: t.textContent, len: len(t), max: Number(t.dataset.w) }))
      .filter((r) => r.len > r.max);
    for (const el of document.querySelectorAll("svg *")) {
      for (const a of [...el.attributes]) if (a.name.startsWith("data-")) el.removeAttribute(a.name);
    }
    return bad;
  });
  if (over.length) {
    for (const r of over) console.error(`too long (${r.len} > ${r.max}): ${r.s}`);
    process.exitCode = 1;
  } else {
    const svg = await page.evaluate(() => new XMLSerializer().serializeToString(document.querySelector("svg")));
    writeFileSync(join(OUT, "architecture.svg"), `${svg}\n`);
    await page.locator("svg").first().screenshot({ path: join(OUT, "architecture.png") });
    console.log(`architecture.svg and architecture.png (${W * 2}x${H * 2}) in ${OUT}`);
  }
} finally {
  await browser.close();
}
