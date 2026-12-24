import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AI_EXPERIMENT, falseAlarms } from "../src/lib/impact";
import { EVENT, GRID, MACHINES, monthly, RECORDER_W } from "../src/lib/netzero";

/** P0-70..75: the net-zero story on the public pages, in the order of the closing line. */
const web = join(__dirname, "..");
const root = join(web, "..", "..");
const read = (p: string) => readFileSync(join(web, p), "utf8");
const PAGE = "src/app/[locale]/net-zero/page.tsx";
const ABOUT = "src/app/[locale]/about/page.tsx";
const seed = readFileSync(join(root, "apps", "api", "ecolisten_api", "seed.py"), "utf8");
const region = (code: string) => JSON.parse(readFileSync(join(root, "configs", "regions", `${code}.json`), "utf8"));
const LOCALES = ["vi", "en", "ko"] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const msgs = (l: string): any => JSON.parse(read(`messages/${l}.json`));
type Tree = { [k: string]: string | Tree };
const strings = (t: Tree | string): string[] => (typeof t === "string" ? [t] : Object.values(t).flatMap(strings));
const paths = (o: Tree, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [`${p}${k}`] : paths(v, `${p}${k}.`)));
const words = (s: string) => s.replace(/<\/?\w+>/g, " ").split(/\s+/).filter(Boolean).length;

/** seed rows: [code, ago, heard, station, equipment, trigger, action] then [approved, runtime, base, after, conflict, resolved] */
const rows = [
  ...seed.matchAll(
    /\("(OP-\d+)", \d+, "([\d:]+)", "([^"]+)", "([a-z_]+)", "[a-z_]+", "[a-z_]+"\),\s*\((\d+|None), (\d+|None), ([\d_]+|None), ([\d_]+|None), (True|False), (\d+|None)\)/g,
  ),
].map(([, code, heard, station, equipment, appr, runtime, base, after, , resolved]) => ({
  code,
  heard,
  station,
  equipment,
  appr: Number(appr),
  runtime: Number(runtime),
  base: Number(base.replace(/_/g, "")),
  after: Number(after.replace(/_/g, "")),
  resolved: Number(resolved),
}));

describe("figures come from the seed, the region configs and the experiment", () => {
  it("reads six operation rows from the seed", () => {
    expect(rows).toHaveLength(6);
  });

  it("gives each machine the draw its sample rows imply", () => {
    for (const [k, kw] of Object.entries(MACHINES)) {
      const r = rows.find((x) => x.equipment === k && x.runtime > 0)!;
      expect(r, k).toBeTruthy();
      expect(Math.round(r.base / (r.runtime / 60) / 1000), k).toBe(kw);
    }
  });

  it("uses each region's published grid factor and the assumed recorder draw", () => {
    expect(GRID["da-nang"]).toBe(region("da-nang").grid_emission_factor.kg_co2_per_kwh);
    expect(GRID.jeju).toBe(region("jeju").grid_emission_factor.kg_co2_per_kwh);
    expect(RECORDER_W).toBe(region("da-nang").monitoring.station_w);
  });

  it("tells OP-0002 exactly as the seed has it", () => {
    const r = rows.find((x) => x.code === "OP-0002")!;
    expect(EVENT).toMatchObject({
      code: "OP-0002",
      heard: r.heard,
      station: r.station,
      equipment: r.equipment,
      approvedAfter: r.appr,
      runtime: r.runtime,
      baselineWh: r.base,
      afterWh: r.after,
      resolvedAfter: r.resolved,
    });
  });

  it("computes a month: saved minus one recorder's own use, then CO₂ with the region factor", () => {
    const m = monthly({ kw: 37, minutes: 100, times: 8, factor: 0.6187 });
    expect(m.savedKwh).toBeCloseTo((37 * 100 * 8) / 60, 6);
    expect(m.ownKwh).toBeCloseTo((4 * 720) / 1000, 6);
    expect(m.netKwh).toBeCloseTo(m.savedKwh - m.ownKwh, 6);
    expect(m.co2Kg).toBeCloseTo(m.netKwh * 0.6187, 6);
    // no saving at all: the recorder alone makes the net negative, and the page must show it
    expect(monthly({ kw: 37, minutes: 0, times: 8, factor: 0.4173 }).netKwh).toBeLessThan(0);
  });
});

describe("the /net-zero page (P0-71, P0-72, P0-73)", () => {
  const page = existsSync(join(web, PAGE)) ? read(PAGE) : "";

  it("is a public page", () => {
    expect(page).not.toBe("");
    expect(page).not.toMatch(/useCorpApi|persona/);
  });

  it("charts the measured experiment: alerts and false alarms, threshold against model (P0-71)", () => {
    expect(page).toMatch(/AI_EXPERIMENT/);
    expect(page).toMatch(/falseAlarms\(/);
    expect(falseAlarms(AI_EXPERIMENT.threshold)).toBe(29);
    expect(falseAlarms(AI_EXPERIMENT.model)).toBe(1);
    // one emphasis hue that passed the palette check on white, the threshold in context gray
    expect(page).toContain("#1f7a4f");
    // a table view for the same numbers
    expect(page).toMatch(/<table\b/);
    // and a link to the open dataset the numbers came from
    expect(AI_EXPERIMENT.dataset).toMatch(/^https:\/\/doi\.org\/10\.5281\/zenodo\.\d+$/);
    expect(page).toMatch(/href=\{AI_EXPERIMENT\.dataset\}/);
  });

  it("lets a visitor run the numbers with sliders, labelled Estimated (P0-72)", () => {
    expect(page.match(/type="range"/g)?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(page).toMatch(/monthly\(/);
    expect(page).toMatch(/MACHINES/);
    expect(page).toMatch(/GRID/);
    expect(page).toMatch(/quality\.estimated|"estimated"/);
  });

  it("walks one event through the four steps, as sample data (P0-73)", () => {
    expect(page).toMatch(/EVENT\./);
    expect(page).toMatch(/SampleBadge|sampleData/);
    for (const step of ["listen", "identify", "recommend", "measure"]) expect(page).toContain(`"${step}"`);
  });

  it("links only to pages that exist", () => {
    const ok = new Set(["/", "/about", "/signin", "/report"]);
    const internal = [...page.matchAll(/<Link\b[^>]*?href=["{`]+([^"`}]+)/g)].map((m) => m[1]);
    expect(internal.length).toBeGreaterThan(0);
    expect(internal.filter((h) => !ok.has(h))).toEqual([]);
  });

  it("is in the Pages check and the responsive check", () => {
    expect(read("scripts/check-pages.mjs")).toMatch(/\/net-zero\//);
    expect(read("scripts/check-responsive.mjs")).toMatch(/"\/net-zero"/);
  });

  it.each(LOCALES)("%s has every key the page reads", (l) => {
    const keys = new Set(paths(msgs(l).netzero));
    const used = [...page.matchAll(/\bt\("([\w.]+)"/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(15);
    expect(used.filter((k) => !keys.has(k))).toEqual([]);
  });

  it("stays short, and says what is measured, estimated and made up", () => {
    const en = strings(msgs("en").netzero);
    expect(en.reduce((n, s) => n + words(s), 0)).toBeLessThanOrEqual(260);
    expect(Math.max(...en.map(words))).toBeLessThanOrEqual(15);
    for (const l of LOCALES) expect(strings(msgs(l).netzero).join("\n"), l).not.toContain("—");
    const all = en.join("\n");
    expect(all).toMatch(/not running in the app yet/);
    expect(all).toMatch(/never gives a biodiversity score/);
    // the voice of the public pages (P0-69): no product words in headings
    for (const k of ["title", "evidence.title", "calc.title", "event.title"]) {
      const s = k.split(".").reduce<Tree | string>((n, x) => (n as Tree)[x], msgs("en").netzero) as string;
      expect(s, k).not.toMatch(/\b(models?|AI|laptops?|users?|platform|solution|product|scale|scaling)\b/i);
    }
  });
});

describe("/about tells the same story in a line (P0-70, P0-74, P0-75)", () => {
  const about = read(ABOUT);
  const hero = about.slice(about.indexOf("function Hero("), about.indexOf("function MiniMap("));

  it("opens with the tagline and three labelled figures in one quiet row, linking to /net-zero (P0-70)", () => {
    expect(hero).toMatch(/corp\.impact\.tagline|t\w*\("tagline"\)/);
    expect(hero).toMatch(/<NetZeroRow\b/);
    const row = about.slice(about.indexOf("function NetZeroRow("), about.indexOf("function NetZeroRow(") + 2500);
    expect(row).not.toBe("");
    for (const q of ["measured", "estimated", "simulated"]) expect(row).toContain(`"${q}"`);
    expect(row).toMatch(/href="\/net-zero"/);
    // small text, not cards
    expect(row).not.toMatch(/\bclay\b|rounded-card/);
  });

  it("gives each feature the role it serves and a way to open it (P0-74)", () => {
    const features = about.match(/const FEATURES\b[^=]*=\s*\[([\s\S]*?)\];/)?.[1] ?? "";
    const entries = [...features.matchAll(/\["(\w+)", \w+, "(resident|ranger|developer)", "([^"]+)"\]/g)];
    expect(entries.map((m) => m[1])).toEqual(["map", "report", "listen", "confirm", "decide", "protect"]);
    expect(new Set(entries.map((m) => m[2]))).toEqual(new Set(["resident", "ranger", "developer"]));
    for (const [, , , href] of entries) expect(["/", "/report", "/signin"]).toContain(href);
    expect(about).toMatch(/useTranslations\("role"\)/);
    // the whole card is the link: the title link stretches over the li, so no positioned box sits between
    const from = about.indexOf("FEATURES.map(");
    const card = about.slice(from, about.indexOf("</ul>", from));
    expect(card).toMatch(/<Link href=\{href\}[^>]*after:absolute after:inset-0 after:z-10/);
    expect(card).not.toMatch(/<h3 className="[^"]*\brelative\b/);
  });

  it("keeps status and data short: three and three, no standards chips (P0-75)", () => {
    expect(about).not.toMatch(/const STANDARDS\b/);
    for (const l of LOCALES) {
      const s = msgs(l).landing.status;
      expect(Object.keys(s.runsItems), l).toHaveLength(3);
      expect(Object.keys(s.designItems), l).toHaveLength(3);
      expect(msgs(l).landing.data.standards, l).toBeUndefined();
    }
    expect(readFileSync(join(root, "README.md"), "utf8")).toMatch(/Darwin Core/);
  });
});
