import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { answer, personaFromCookie, type Snapshot } from "../src/lib/demo";

/**
 * P0-48: the GitHub Pages copy of the web app has no API. Every /api GET is answered from a snapshot of
 * the seeded demo; actions are refused with a message; the snapshot keeps the privacy rules.
 */
const WEB = join(__dirname, "..");
const read = (...p: string[]) => readFileSync(join(WEB, ...p), "utf8");
const SNAPSHOT = join(WEB, "demo", "snapshot.json");
const PARAMS = join(WEB, "demo", "params.json");

const tiny: Snapshot = {
  taken: "2026-12-24T00:00:00Z",
  routes: {
    "- /api/me": "anon",
    "p-ha /api/me": "ha",
    "* /api/basemap/style.json?region=da-nang": "style",
  },
  bodies: {
    anon: { status: 401, body: { detail: "sign_in_required" } },
    ha: { status: 200, body: { id: "p-ha" } },
    style: { status: 200, body: { version: 8 } },
  },
};

describe("snapshot answers", () => {
  it("answers a GET for the signed-in persona, else for nobody", () => {
    expect(answer(tiny, "p-ha", "/api/me")).toEqual({ status: 200, body: { id: "p-ha" } });
    expect(answer(tiny, "-", "/api/me")).toEqual({ status: 401, body: { detail: "sign_in_required" } });
  });

  it("uses an answer kept for every persona", () => {
    expect(answer(tiny, "p-ha", "/api/basemap/style.json?region=da-nang").status).toBe(200);
  });

  it("refuses actions and says the online copy is read-only", () => {
    expect(answer(tiny, "p-ha", "/api/me", "POST")).toEqual({ status: 409, body: { detail: "static_demo" } });
  });

  it("says when the snapshot has no answer", () => {
    expect(answer(tiny, "p-ha", "/api/nothing")).toEqual({ status: 404, body: { detail: "static_demo_missing" } });
  });

  it("reads the persona cookie the sign-in page sets", () => {
    expect(personaFromCookie("a=1; persona=p-ha; b=2")).toBe("p-ha");
    expect(personaFromCookie("persona=; a=1")).toBe("-");
    expect(personaFromCookie("")).toBe("-");
  });
});

describe("committed snapshot", () => {
  it("exists with the page parameters", () => {
    expect(existsSync(SNAPSHOT)).toBe(true);
    expect(existsSync(PARAMS)).toBe(true);
  });
  if (!existsSync(SNAPSHOT) || !existsSync(PARAMS)) return;
  const text = readFileSync(SNAPSHOT, "utf8");
  const snap = JSON.parse(text) as Snapshot;
  const params = JSON.parse(readFileSync(PARAMS, "utf8")) as {
    projects: { id: string }[];
    events: { code: string }[];
    corp: { org: string; region: string; project: string }[];
  };
  const has = (path: string) => Object.keys(snap.routes).some((k) => k.endsWith(` ${path}`));
  const bodiesOf = (prefix: string) =>
    Object.entries(snap.routes)
      .filter(([k]) => k.split(" ")[1].startsWith(prefix))
      .map(([, h]) => snap.bodies[h].body);
  const keysDeep = (v: unknown, out = new Set<string>()): Set<string> => {
    if (Array.isArray(v)) v.forEach((x) => keysDeep(x, out));
    else if (v && typeof v === "object")
      for (const [k, x] of Object.entries(v)) {
        out.add(k);
        keysDeep(x, out);
      }
    return out;
  };

  it("holds no map key and no Vietmap address", () => {
    expect(text).not.toMatch(/apikey/i);
    expect(text).not.toMatch(/maps\.vietmap\.vn/);
  });

  it("never gives recorder or detection coordinates", () => {
    for (const prefix of ["/api/admin/devices", "/api/admin/alerts", "/api/events", "/api/admin/operations"]) {
      const keys = new Set(bodiesOf(prefix).flatMap((b) => [...keysDeep(b)]));
      expect(keys.has("lon") || keys.has("lat"), prefix).toBe(false);
    }
  });

  it("answers every page the export pre-renders", () => {
    expect(params.projects.length).toBeGreaterThan(0);
    expect(params.events.length).toBeGreaterThan(0);
    expect(params.corp.length).toBeGreaterThan(0);
    for (const p of params.projects) expect(has(`/api/projects/${p.id}`), p.id).toBe(true);
    for (const e of params.events) expect(has(`/api/events/${e.code}`), e.code).toBe(true);
    for (const c of params.corp) {
      const base = `/api/corp/${c.org}/${c.region}/${c.project}`;
      for (const s of ["portfolio", "detail", "decisions", "reports", "commitments", "team"]) {
        expect(has(`${base}/${s}`), `${base}/${s}`).toBe(true);
      }
    }
  });

  it("signs in every sample persona and draws every region on the open map", () => {
    const personas = snap.bodies[snap.routes["- /api/personas"]].body as { id: string }[];
    for (const p of personas) expect(snap.routes[`${p.id} /api/me`], p.id).toBeTruthy();
    const regions = snap.bodies[snap.routes["- /api/regions"]].body as { code: string }[];
    for (const r of regions) {
      const h = snap.routes[`* /api/basemap/style.json?region=${r.code}`];
      expect(h, r.code).toBeTruthy();
      const meta = (snap.bodies[h].body as { metadata?: Record<string, unknown> }).metadata ?? {};
      expect(meta["ecolisten:provider"]).toBe("openfreemap");
    }
  });
});

describe("static wiring", () => {
  it("routes every API read through the snapshot in the static build", () => {
    const api = read("src", "lib", "api.ts");
    expect(api).toMatch(/STATIC_DEMO/);
    expect(api).toMatch(/demoFetch/);
    expect(read("src", "components", "map", "MapView.tsx")).toMatch(/apiFetch\(styleUrl/);
  });

  it("does not publish recordings: the clip player says so instead", () => {
    const clip = read("src", "components", "events", "Clip.tsx");
    expect(clip).toMatch(/STATIC_DEMO/);
    expect(clip).toMatch(/"demo"/);
  });

  it("prefixes public files with the Pages base path", () => {
    expect(read("src", "components", "map", "MapView.tsx")).toMatch(/asset\("\/maplibre\//);
    expect(read("src", "components", "domain.tsx")).toMatch(/asset\("\/ecolisten-mark\.svg"\)/);
    expect(read("src", "app", "[locale]", "layout.tsx")).toMatch(/asset\("\/ecolisten-mark\.svg"\)/);
  });

  it("shows on every page that this is a read-only sample snapshot", () => {
    const layout = read("src", "app", "[locale]", "layout.tsx");
    expect(layout).toMatch(/DemoBanner/);
    const en = JSON.parse(read("messages", "en.json"));
    expect(en.demo.banner).toMatch(/sample data/i);
    expect(en.demo.banner).toMatch(/read-only/i);
    expect(en.errors.static_demo).toMatch(/read-only/i);
    expect(en.errors.static_demo_missing).toBeTruthy();
    expect(en.clip.demo).toMatch(/not published/i);
  });

  it("exports a static site under a base path only when asked", () => {
    const cfg = read("next.config.ts");
    expect(cfg).toMatch(/PAGES_EXPORT/);
    expect(cfg).toMatch(/output: "export"/);
    expect(cfg).toMatch(/basePath/);
  });
});
