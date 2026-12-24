import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/** P0-43: docs/USER_GUIDE.md covers every page of the web app, and its screenshots exist. */
const web = join(__dirname, "..");
const docs = join(web, "..", "..", "docs");
const guide = readFileSync(join(docs, "USER_GUIDE.md"), "utf8");
const app = join(web, "src", "app", "[locale]");

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? pages(join(dir, d.name)) : d.name === "page.tsx" ? [dir] : [],
  );
}

/** src/app/[locale]/(resident)/projects/[id] → /{locale}/projects/{id} (route groups leave the URL) */
function address(dir: string): string {
  const segs = relative(app, dir)
    .split(sep)
    .filter((s) => s && !/^\(.*\)$/.test(s))
    .map((s) => s.replace(/^\[(.+)\]$/, "{$1}"));
  return ["/{locale}", ...segs].join("/");
}

const routes = pages(app).map(address).sort();
const images = [...guide.matchAll(/\]\((images\/guide\/[^)]+)\)/g)].map((m) => m[1]);

describe("user guide", () => {
  it("finds the app's pages", () => {
    expect(routes.length).toBeGreaterThanOrEqual(28);
    expect(routes).toContain("/{locale}/corp/{org}/{region}/{project}/decision");
  });

  it.each(routes)("names the address %s", (route) => {
    expect(guide).toContain(`\`${route}\``);
  });

  it("links only screenshots that exist", () => {
    expect(images.length).toBeGreaterThan(0);
    for (const img of images) expect(existsSync(join(docs, img)), img).toBe(true);
  });

  it("uses every screenshot in docs/images/guide", () => {
    const files = readdirSync(join(docs, "images", "guide")).map((f) => `images/guide/${f}`);
    expect(files.filter((f) => !images.includes(f))).toEqual([]);
  });

  it("states the honesty rules of the demo", () => {
    for (const phrase of ["Sample data", "Simulated", "not a biodiversity score", "0.1°", "loudness threshold"]) {
      expect(guide).toContain(phrase);
    }
  });
});
