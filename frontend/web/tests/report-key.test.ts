import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { isLookupCode, normaliseCode, SAMPLE_LOOKUP_CODES } from "../src/lib/reportCode";

/** P0-28: codes count up, so a resident follows a report with the code plus a random 4-character key. */
const RESIDENT = join(__dirname, "..", "src", "app", "[locale]", "(resident)");
const read = (...p: string[]) => readFileSync(join(RESIDENT, ...p), "utf8");

describe("report lookup code", () => {
  it("needs the key after the code", () => {
    expect(isLookupCode("EL-036-K7Q3")).toBe(true);
    for (const bad of ["EL-036", "EL-036-K7Q", "EL-036-K7Q3X", "EL-036-K0Q3", "EL-036-KIQ3", "036-K7Q3"]) {
      expect(isLookupCode(bad)).toBe(false);
    }
  });

  it("forgives case and stray spaces", () => {
    expect(normaliseCode("  el-036-k7q3 ")).toBe("EL-036-K7Q3");
    expect(normaliseCode("EL 036 K7Q3")).toBe("EL-036-K7Q3");
  });

  it("offers sample codes that carry their key", () => {
    expect(SAMPLE_LOOKUP_CODES.length).toBeGreaterThan(0);
    for (const c of SAMPLE_LOOKUP_CODES) expect(isLookupCode(c)).toBe(true);
  });

  it("shows the full lookup code after sending and acts with it, not with the bare code", () => {
    expect(read("report", "page.tsx")).toContain("done.lookup_code");
    const check = read("check-report", "page.tsx");
    expect(check).not.toMatch(/\/api\/reports\/\$\{r\.code\}/);
    expect(check).toContain("isLookupCode");
  });
});
