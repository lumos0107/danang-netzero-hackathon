#!/usr/bin/env node
/**
 * Take the API snapshot behind the static GitHub Pages copy of the web app (P0-48).
 *
 *   wsl docker compose run --rm api python -m ecolisten_api.seed --reset
 *   node scripts/snapshot-demo.mjs [--api http://localhost:8000]
 *
 * Asks the running API every GET the pages make, for nobody and for each sample persona (the persona
 * cookie the sign-in page sets), and writes:
 *   demo/snapshot.json  routes "<persona|-|*> <path>" -> body hash, bodies hash -> {status, body}
 *   demo/params.json    the projects, events and corp scopes the export pre-renders
 * Only seeded sample data is asked for. The base map is the open OpenFreeMap style for every region:
 * the Vietmap style needs the key, which stays on the server. The script fails if a map key, a Vietmap
 * address or a coordinate in recorder or event answers would be written.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const API = arg("api", process.env.API_URL ?? "http://localhost:8000");
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "demo");
const SAMPLE_LOOKUP_CODES = ["EL-026-H7QK", "EL-019-W3CX"]; // src/lib/reportCode.ts
const CORP_PARTS = ["portfolio", "detail", "decisions", "reports", "commitments", "team", "impact"];

const routes = {};
const bodies = {};
let asked = 0;

async function get(persona, path) {
  const headers = persona === "-" ? {} : { cookie: `persona=${encodeURIComponent(persona)}` };
  const res = await fetch(API + path, { headers });
  asked++;
  let body = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  const answer = { status: res.status, body };
  const hash = createHash("sha1").update(JSON.stringify(answer)).digest("hex").slice(0, 12);
  bodies[hash] = answer;
  routes[`${persona} ${path}`] = hash;
  return res.ok ? body : null;
}

function keep(persona, path, answer) {
  const hash = createHash("sha1").update(JSON.stringify(answer)).digest("hex").slice(0, 12);
  bodies[hash] = answer;
  routes[`${persona} ${path}`] = hash;
}

const health = await fetch(`${API}/api/health`).catch(() => null);
if (!health?.ok) {
  console.error(`The API does not answer at ${API}/api/health. Start it: wsl docker compose up -d`);
  process.exit(1);
}

const personas = await get("-", "/api/personas");
const regions = await get("-", "/api/regions");
const projects = await get("-", "/api/projects");
const everyone = ["-", ...personas.map((p) => p.id)];

// every page, any visitor
const shared = [
  "/api/me",
  "/api/personas",
  "/api/regions",
  "/api/projects",
  "/api/documents",
  "/api/detector/status",
  ...regions.map((r) => `/api/map?region=${r.code}`),
  ...projects.map((p) => `/api/projects/${p.id}`),
];
for (const who of everyone) for (const path of shared) await get(who, path);

// staff site
const events = new Map();
const lookups = new Set(SAMPLE_LOOKUP_CODES);
for (const p of personas.filter((x) => x.site === "admin")) {
  for (const path of [
    "/api/admin/alerts",
    "/api/admin/operations",
    "/api/admin/audit?limit=500",
    "/api/admin/campaigns?region=da-nang",
    "/api/admin/devices",
    "/api/admin/documents",
    "/api/admin/users",
  ])
    await get(p.id, path);
  for (const ev of (await get(p.id, "/api/events?limit=60")) ?? []) events.set(ev.code, ev);
  for (const ev of (await get(p.id, "/api/admin/alerts")) ?? []) events.set(ev.code, ev);
  for (const code of events.keys()) await get(p.id, `/api/events/${code}`);
  for (const r of (await get(p.id, "/api/reports?region=da-nang")) ?? []) {
    const full = await get(p.id, `/api/reports/${r.code}/review`);
    await get(p.id, `/api/reports/${r.code}`);
    if (full?.lookup_code) lookups.add(full.lookup_code);
  }
}

// a resident follows a report with its lookup code (any visitor may open that page)
for (const who of everyone) for (const code of lookups) await get(who, `/api/reports/${code}`);

// corp site: every company, region and project the switcher can open
const corp = new Map();
for (const p of personas.filter((x) => x.site === "corp")) {
  const scope = await get(p.id, "/api/corp/scopes");
  for (const o of scope?.organisations ?? []) {
    const combos = [
      ["all", "all"],
      ...o.regions.map((r) => [r.code, "all"]),
      ...o.projects.flatMap((x) => [
        [x.region, x.id],
        ["all", x.id],
      ]),
    ];
    for (const [region, project] of combos) {
      const base = `/api/corp/${o.id}/${region}/${project}`;
      for (const part of CORP_PARTS) await get(p.id, `${base}/${part}`);
      corp.set(`${o.id}/${region}/${project}`, { org: o.id, region, project });
    }
  }
}

// base map: the open style for every region (the Vietmap style needs the key, kept on the server)
const open = await fetch(`${API}/api/basemap/style.json?region=jeju`).then((r) => r.json());
if (open?.metadata?.["ecolisten:provider"] !== "openfreemap") {
  console.error("The API did not serve the OpenFreeMap style for Jeju; cannot take the base map.");
  process.exit(1);
}
for (const r of regions) keep("*", `/api/basemap/style.json?region=${r.code}`, { status: 200, body: open });

// privacy and key checks before anything is written
const text = JSON.stringify({ routes, bodies });
if (/apikey/i.test(text) || /maps\.vietmap\.vn/.test(text)) {
  console.error("The snapshot would hold a map key or a Vietmap address; nothing written.");
  process.exit(1);
}
const hasCoords = (v) =>
  Array.isArray(v)
    ? v.some(hasCoords)
    : v && typeof v === "object"
      ? Object.entries(v).some(([k, x]) => k === "lon" || k === "lat" || hasCoords(x))
      : false;
for (const [key, hash] of Object.entries(routes)) {
  const path = key.split(" ")[1];
  if (/^\/api\/(admin\/devices|admin\/alerts|admin\/operations|events)/.test(path) && hasCoords(bodies[hash].body)) {
    console.error(`${path} holds coordinates; recorder and detection points are never public. Nothing written.`);
    process.exit(1);
  }
}

const snapshot = { taken: new Date().toISOString(), routes, bodies };
const params = {
  projects: projects.map((p) => ({ id: p.id })),
  events: [...events.keys()].sort().map((code) => ({ code })),
  corp: [...corp.values()],
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "snapshot.json"), JSON.stringify(snapshot));
writeFileSync(join(OUT, "params.json"), `${JSON.stringify(params, null, 2)}\n`);
console.log(
  `${asked} answers, ${Object.keys(bodies).length} distinct, ${(Buffer.byteLength(JSON.stringify(snapshot)) / 1024).toFixed(0)} KiB;`,
  `${params.projects.length} projects, ${params.events.length} events, ${params.corp.length} corp scopes`,
);
