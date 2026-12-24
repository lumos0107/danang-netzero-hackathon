#!/usr/bin/env node
/**
 * Build the static GitHub Pages copy of the web app (P0-48) into out-pages/.
 *
 *   node scripts/snapshot-demo.mjs          # once, against the seeded API
 *   npm run build:pages [-- --base /ecolisten]
 *
 * Next exports every page (one per sample project, event and corp scope in demo/params.json) under the
 * base path; demo/snapshot.json answers the /api reads in the browser (src/lib/demo.ts). The locale
 * redirect (src/proxy.ts) cannot run on a static host, so it is set aside during the build and the
 * site root sends visitors to /vi/.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = arg("base", "/ecolisten");
const DIST = ".next-pages";
const OUT = join(WEB, "out-pages");
const snapshot = join(WEB, "demo", "snapshot.json");
if (!existsSync(snapshot)) {
  console.error("demo/snapshot.json is missing: run node scripts/snapshot-demo.mjs against the seeded API first.");
  process.exit(1);
}
const { taken } = JSON.parse(readFileSync(snapshot, "utf8"));

const proxy = join(WEB, "src", "proxy.ts");
const aside = join(WEB, "src", "proxy.ts.pages-build");
renameSync(proxy, aside);
let status = 1;
try {
  rmSync(join(WEB, DIST), { recursive: true, force: true });
  const r = spawnSync("npx", ["next", "build"], {
    cwd: WEB,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      PAGES_EXPORT: "1",
      PAGES_BASE_PATH: BASE,
      PAGES_DIST_DIR: DIST,
      NEXT_PUBLIC_DEMO_TAKEN: taken,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  status = r.status ?? 1;
} finally {
  renameSync(aside, proxy);
}
if (status !== 0) process.exit(status);

// with output "export", Next writes the site into distDir
rmSync(OUT, { recursive: true, force: true });
cpSync(join(WEB, DIST), OUT, { recursive: true });
cpSync(snapshot, join(OUT, "demo", "snapshot.json"));

// Next writes each page's segment prefetch files as folders (__next.$d$locale/corp/__PAGE__.txt) but the
// browser asks for them by one dotted name (__next.$d$locale.corp.__PAGE__.txt): copy them to that name.
let flattened = 0;
function flatten(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const sub = join(dir, e.name);
    if (!e.name.startsWith("__next.")) {
      flatten(sub);
      continue;
    }
    const walk = (d, rel) => {
      for (const f of readdirSync(d, { withFileTypes: true })) {
        const r = rel ? `${rel}.${f.name}` : f.name;
        if (f.isDirectory()) walk(join(d, f.name), r);
        else {
          copyFileSync(join(d, f.name), join(dir, `${e.name}.${r}`));
          flattened++;
        }
      }
    };
    walk(sub, "");
  }
}
flatten(OUT);
writeFileSync(join(OUT, ".nojekyll"), "");
const home = `${BASE}/vi/`;
writeFileSync(
  join(OUT, "index.html"),
  `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>EcoListen</title>
<meta http-equiv="refresh" content="0; url=${home}"><link rel="canonical" href="${home}"></head>
<body><a href="${home}">EcoListen</a></body></html>\n`,
);
console.log(`Static site in out-pages/ for ${BASE}/ (snapshot taken ${taken}); ${flattened} prefetch files copied to their dotted names.`);
