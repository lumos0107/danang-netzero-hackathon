import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** P0-27: a public landing page (SynapseOne layout) built from the architecture doc. */
const PAGE = join(__dirname, "..", "src", "app", "[locale]", "about", "page.tsx");
type Tree = { [k: string]: string | Tree };
const en = (JSON.parse(readFileSync(join(__dirname, "..", "messages", "en.json"), "utf8")) as Tree).landing as Tree;
const node = (t: Tree, path: string) => path.split(".").reduce<Tree | string>((n, k) => (n as Tree)[k], t);
const keys = (path: string) => Object.keys(node(en, path) as Tree);

function strings(t: Tree | string): string[] {
  return typeof t === "string" ? [t] : Object.values(t).flatMap(strings);
}

describe("landing page", () => {
  it("is a public page at /about", () => {
    expect(existsSync(PAGE)).toBe(true);
  });

  it("lists six features", () => {
    expect(keys("features.items")).toHaveLength(6);
  });

  it("shows the process before and after the product, four steps each, with a status", () => {
    for (const track of ["before", "after"]) {
      expect(keys(`process.${track}.items`)).toHaveLength(4);
      expect(typeof node(en, `process.${track}.status`)).toBe("string");
    }
  });

  it("gives every measured step its figure and dates its source", () => {
    for (const k of keys("process.before.items")) expect(typeof node(en, `process.before.items.${k}.metric`)).toBe("string");
    expect(node(en, "process.before.source")).toMatch(/2026/);
  });

  it("compares today and with EcoListen at each project stage", () => {
    expect(keys("compare.stages")).toEqual(["plan", "survey", "build", "operate"]);
    for (const k of keys("compare.stages")) expect(keys(`compare.stages.${k}`)).toEqual(["name", "before", "after"]);
  });

  it("never presents a biodiversity score as something EcoListen gives", () => {
    const sentences = strings(en).flatMap((s) => s.split(/(?<=[.!?])\s+/)).filter((s) => /biodiversity score/i.test(s));
    for (const s of sentences) expect(s).toMatch(/\b(never|not|no)\b/i);
  });

  it("links only to pages that exist", () => {
    const hrefs = [...readFileSync(PAGE, "utf8").matchAll(/href=["{`]+([^"`}]+)/g)].map((m) => m[1]);
    const ok = new Set(["/", "/report", "/check-report", "/documents", "/signin"]);
    expect(hrefs.filter((h) => !h.startsWith("#") && !ok.has(h))).toEqual([]);
  });
});
