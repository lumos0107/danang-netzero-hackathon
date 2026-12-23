import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESIDENT_NAV } from "../src/components/shell/residentNav";

/** P0-26: the resident site has no accounts, so it keeps nothing per person and lists nobody's reports. */
const SRC = join(__dirname, "..", "src");
const RESIDENT = join(SRC, "app", "[locale]", "(resident)");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|ts)$/.test(f) ? [p] : [];
  });
}

describe("resident site", () => {
  it("has map, report, check a report and documents tabs only", () => {
    expect(RESIDENT_NAV.map((n) => n.href)).toEqual(["/", "/report", "/check-report", "/documents"]);
  });

  it("has no project list, public log or my-reports page", () => {
    expect(existsSync(join(RESIDENT, "projects", "page.tsx"))).toBe(false);
    expect(existsSync(join(RESIDENT, "public-log"))).toBe(false);
    expect(existsSync(join(RESIDENT, "my-reports"))).toBe(false);
    expect(existsSync(join(RESIDENT, "check-report", "page.tsx"))).toBe(true);
    expect(existsSync(join(RESIDENT, "projects", "[id]", "page.tsx"))).toBe(true); // reached from the map
  });

  it("links to no removed page", () => {
    const bad = /["'`]\/(my-reports|public-log|projects)["'`?]/;
    const hits = files(SRC).filter((f) => bad.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });

  it("keeps no list of reports in the browser", () => {
    const hits = files(SRC).filter((f) => /localStorage|ecolisten:my-reports/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
