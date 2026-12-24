import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * P0-50: claymorphism (soft 3D surfaces) and glassmorphism (frosted layers over content) on every
 * page, from shared tokens and utilities so pages do not each invent their own.
 */
const SRC = join(__dirname, "..", "src");
const read = (p: string) => readFileSync(join(SRC, p), "utf8");
const css = read("app/globals.css");

/** Body of one `@utility name { ... }` block, nested braces included. */
function utility(name: string): string {
  const start = css.indexOf(`@utility ${name} {`);
  if (start < 0) return "";
  let depth = 0;
  for (let i = css.indexOf("{", start); i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}" && --depth === 0) return css.slice(start, i + 1);
  }
  return "";
}

/** The className of the first JSX element whose tag matches, e.g. `<header`. */
const classOf = (src: string, tag: string) => src.match(new RegExp(`<${tag}\\b[^>]*?className=\\{?["\`]([^"\`]*)`))?.[1] ?? "";

describe("clay and glass styles (P0-50)", () => {
  it("defines clay, pressed clay, clay buttons and light and dark glass as shared utilities", () => {
    for (const name of ["clay", "clay-in", "clay-btn", "glass", "glass-dark"]) expect(utility(name), name).not.toBe("");
    expect(utility("glass")).toMatch(/backdrop-filter:\s*blur\(/);
    expect(utility("glass-dark")).toMatch(/backdrop-filter:\s*blur\(/);
    expect(utility("clay")).toMatch(/var\(--shadow-card\)/);
    expect(utility("clay-in")).toMatch(/var\(--shadow-pressed\)/);
    expect(utility("clay-btn")).toMatch(/var\(--shadow-raised\)/);
    // a clay button sinks in when pressed
    expect(utility("clay-btn")).toMatch(/&:active[^{]*\{[^}]*var\(--shadow-pressed\)/);
  });

  it("falls back to opaque surfaces when transparency is reduced or blur is missing", () => {
    expect(css).toMatch(/prefers-reduced-transparency:\s*reduce/);
    expect(css).toMatch(/@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/);
  });

  it("gives card, float, raised and pressed shadows a light and a dark inner shadow, so every shadow-card is clay", () => {
    for (const token of ["--shadow-card", "--shadow-float", "--shadow-raised", "--shadow-pressed"]) {
      const value = css.match(new RegExp(`${token}:([^;]+);`))?.[1] ?? "";
      expect(value.match(/inset/g)?.length ?? 0, token).toBeGreaterThanOrEqual(2);
    }
  });

  it("puts soft colour blobs behind every page for the glass to blur", () => {
    const body = css.match(/\nbody \{[^}]*\}/)?.[0] ?? "";
    expect(body).toMatch(/radial-gradient/);
  });

  it("builds cards, stats, buttons and inputs from clay", () => {
    const ui = read("components/ui/index.tsx");
    expect(ui.match(/export function Card[\s\S]*?<section className=\{cx\("([^"]*)/)?.[1]).toMatch(/\bclay\b/);
    expect(ui.match(/export function Stat[\s\S]*?<div className="([^"]*)/)?.[1]).toMatch(/\bclay\b/);
    expect(ui.match(/primary: "([^"]*)"/)?.[1]).toMatch(/\bclay-btn\b/);
    expect(ui.match(/secondary: "([^"]*)"/)?.[1]).toMatch(/\bclay-btn\b/);
    expect(ui.match(/export const inputClass =\s*"([^"]*)"/)?.[1]).toMatch(/\bclay-in\b/);
  });

  it("makes every sticky header, side bar and map overlay glass", () => {
    const shells = ["ResidentShell", "AdminShell", "CorpShell"].map((s) => read(`components/shell/${s}.tsx`));
    for (const src of [...shells, read("app/[locale]/about/page.tsx")]) expect(classOf(src, "header")).toMatch(/\bglass(-dark)?\b/);
    for (const src of shells.slice(1)) expect(classOf(src, "aside")).toMatch(/\bglass(-dark)?\b/);

    const map = read("app/[locale]/(resident)/page.tsx");
    const overlays = [...map.matchAll(/className="([^"]*\babsolute\b[^"]*\bz-10\b[^"]*)"/g)].map((m) => m[1]);
    expect(overlays.length).toBeGreaterThanOrEqual(2);
    for (const c of overlays) expect(c).toMatch(/\bglass\b/);
    expect(read("app/[locale]/corp/[org]/[region]/[project]/sensitivity/page.tsx")).toMatch(/absolute bottom-4 left-4 z-10[^"]*\bglass\b/);
  });

  it("floats the staff and corp header level with the floating side bar (P0-50)", () => {
    for (const shell of ["AdminShell", "CorpShell"]) {
      const src = read(`components/shell/${shell}.tsx`);
      expect(classOf(src, "aside"), shell).toMatch(/\btop-3\b[\s\S]*\bm-3\b/);
      const header = classOf(src, "header");
      for (const c of ["top-3", "mt-3", "mx-3"]) expect(header, `${shell} ${c}`).toMatch(new RegExp(`\\b${c}\\b`));
      expect(header, shell).toMatch(/\brounded-/);
    }
  });

  it("leaves no hand-made frosted layer outside the shared utilities", () => {
    const files = [
      "components/shell/AdminShell.tsx",
      "components/shell/CorpShell.tsx",
      "components/shell/ResidentShell.tsx",
      "components/map/MapView.tsx",
      "app/[locale]/about/page.tsx",
      "app/[locale]/(resident)/page.tsx",
    ];
    for (const f of files) expect(read(f), f).not.toMatch(/bg-surface\/\d+[^"]*backdrop-blur|backdrop-blur[^"]*bg-surface\/\d+/);
  });
});
