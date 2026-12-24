import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * P0-63: the staff and corp shells on phones and tablets (findings of the P0-60 responsive check):
 * a menu button opens the same navigation as the side bar, and the header wraps instead of
 * pushing the page wider than the screen.
 */
const read = (p: string) => readFileSync(join(__dirname, "..", "src", p), "utf8");
const classOf = (src: string, tag: string) => src.match(new RegExp(`<${tag}\\b[^>]*className="([^"]*)"`))?.[1] ?? "";

describe("staff and corp shells on small screens (P0-63)", () => {
  for (const [shell, nav] of [
    ["AdminShell", "NAV"],
    ["CorpShell", "CORP_NAV"],
  ] as const) {
    it(`${shell}: a menu button below lg opens every link of the side bar`, () => {
      const src = read(`components/shell/${shell}.tsx`);
      // the side bar shows from lg up; below it, the menu button takes its place
      expect(classOf(src, "aside")).toMatch(/\bhidden\b[\s\S]*\blg:flex\b/);
      const button = src.match(/<button\b[^>]*aria-label=\{tc\("menu"\)\}[^>]*>/)?.[0] ?? "";
      expect(button).toMatch(/aria-expanded=\{open\}/);
      expect(button).toMatch(/\blg:hidden\b/);
      // the phone menu lists the same links as the side bar, and closes when one is chosen
      const menus = src.match(new RegExp(`${nav}\\.map\\(`, "g")) ?? [];
      expect(menus.length, shell).toBeGreaterThanOrEqual(2);
      expect(src).toMatch(/onClick=\{\(\) => setOpen\(false\)\}/);
      // the header wraps rather than scrolling the page sideways
      expect(classOf(src, "header")).toMatch(/\bflex-wrap\b/);
    });
  }

  it("CorpShell: the company › region › project switcher scrolls on its own row on small screens", () => {
    const src = read("components/shell/CorpShell.tsx");
    const switcher = src.slice(src.indexOf("function Switcher("), src.indexOf("function Option("));
    // the three buttons scroll inside their row; the drop-down is outside that scroll box so it is not clipped
    expect(switcher).toMatch(/className="[^"]*\boverflow-x-auto\b[^"]*"/);
    expect(switcher).toMatch(/\bshrink-0\b/);
    // the drop-down fits a phone: full row width, one column; the wide three-column layout from sm
    expect(switcher).not.toMatch(/"glass absolute top-full left-0 z-40 mt-2 w-\[min\(860px,calc\(100vw-300px\)\)\]/);
    expect(switcher).toMatch(/\bright-0\b[^"]*\blg:w-\[min\(860px,calc\(100vw-300px\)\)\]/);
    expect(switcher).toMatch(/grid grid-cols-1 gap-4 sm:grid-cols-\[1fr_0\.8fr_1\.4fr\]/);
    // on its own row below xl (beside the side bar there is no room for it and the actions), beside them from xl up
    expect(src).toMatch(/<Switcher className="[^"]*\bbasis-full\b[^"]*\bxl:basis-0\b[^"]*\bxl:flex-1\b/);
  });

  it("AdminShell: the region chip stays on one line and moves into the menu on phones", () => {
    const src = read("components/shell/AdminShell.tsx");
    const chips = [...src.matchAll(/className="([^"]*)"[^>]*>\s*<MapPin/g)].map((m) => m[1]);
    expect(chips.length).toBeGreaterThanOrEqual(2);
    for (const c of chips) expect(c).toMatch(/\bwhitespace-nowrap\b/);
    expect(chips[0]).toMatch(/(^|\s)hidden\s[\s\S]*\bsm:inline-flex\b/);
  });

  it("lets a card title and its action wrap instead of widening the card", () => {
    const ui = read("components/ui/index.tsx");
    const header = ui.match(/<header className=\{cx\("([^"]*)"/)?.[1] ?? "";
    expect(header).toMatch(/\bflex-wrap\b/);
    expect(header).toMatch(/\bjustify-between\b/);
  });
});
