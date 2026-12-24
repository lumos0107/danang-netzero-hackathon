import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { styleUrl } from "../src/lib/basemap";

/** P0-44: Vietmap has no tiles over Jeju, so every map asks the API for its region's base map. */
const SRC = join(__dirname, "..", "src");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".tsx") ? [p] : [];
  });
}

describe("base map per region", () => {
  it("asks for the region's style", () => {
    expect(styleUrl("jeju")).toBe("/api/basemap/style.json?region=jeju");
    expect(styleUrl("da-nang")).toBe("/api/basemap/style.json?region=da-nang");
  });

  it("every MapView names its region", () => {
    const missing: string[] = [];
    for (const f of files(SRC)) {
      const src = readFileSync(f, "utf8");
      for (const m of src.matchAll(/<MapView\b([\s\S]*?)\/>/g)) {
        if (!/\bregion=/.test(m[1])) missing.push(f.slice(SRC.length));
      }
    }
    expect(missing).toEqual([]);
  });
});
