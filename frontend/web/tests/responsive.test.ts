import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";
import { VIEWPORTS, VISITS } from "../scripts/check-responsive.mjs";

/** P0-60: the responsive check opens every page of the web app, from a small phone to a wide screen. */
const APP = join(__dirname, "..", "src", "app", "[locale]");

function files(dir: string, match: (name: string) => boolean): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return files(p, match);
    return match(name) ? [p] : [];
  });
}
const pages = (dir: string) => files(dir, (n) => n === "page.tsx");

/** src/app/[locale]/(resident)/projects/[id]/page.tsx -> /^\/projects\/[^/]+$/ */
function route(file: string): RegExp {
  const parts = relative(APP, file)
    .split(sep)
    .slice(0, -1)
    .filter((s) => !/^\(.*\)$/.test(s))
    .map((s) => (/^\[.*\]$/.test(s) ? "[^/]+" : s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  return new RegExp(`^/${parts.join("/")}$`);
}

describe("responsive check", () => {
  it("visits every page of the app", () => {
    const paths = (VISITS as { path: string }[]).map((v) => v.path.split("?")[0].replace(/(.)\/$/, "$1"));
    for (const file of pages(APP)) {
      const re = route(file);
      expect(
        paths.some((p) => re.test(p)),
        relative(APP, file),
      ).toBe(true);
    }
  });

  it("gives every grid a column that cannot grow past a small screen", () => {
    // A grid with only md:/lg:/xl:grid-cols-* gets one auto column on phones; long nowrap text then
    // stretches it past the screen. grid-cols-1 (minmax(0, 1fr)) keeps it to the screen width.
    const bad: string[] = [];
    for (const file of files(join(__dirname, "..", "src"), (n) => n.endsWith(".tsx"))) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          for (const m of line.matchAll(/["'`]([^"'`]*)["'`]/g)) {
            const cls = m[1].split(/\s+/);
            const grid = cls.includes("grid");
            const responsive = cls.some((c) => /^(sm|md|lg|xl|2xl):grid-cols-/.test(c));
            const base = cls.some((c) => /^grid-cols-/.test(c));
            if (grid && responsive && !base) bad.push(`${relative(join(__dirname, ".."), file)}:${i + 1}`);
          }
        });
    }
    expect(bad).toEqual([]);
  });

  it("covers a small phone, a tablet and a wide screen", () => {
    const widths = (VIEWPORTS as { width: number }[]).map((v) => v.width);
    expect(Math.min(...widths)).toBeLessThanOrEqual(360);
    expect(widths.some((w) => w >= 760 && w <= 820)).toBe(true);
    expect(Math.max(...widths)).toBeGreaterThanOrEqual(1440);
  });
});
