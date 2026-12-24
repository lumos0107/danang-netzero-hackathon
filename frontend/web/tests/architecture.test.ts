import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** P0-46: docs/images/architecture.svg draws every API module as a card, states the limits, and its PNG copy fits slides. */
const root = join(__dirname, "..", "..", "..");
const svg = readFileSync(join(root, "docs", "images", "architecture.svg"), "utf8");
const png = readFileSync(join(root, "docs", "images", "architecture.png"));
const modules = readdirSync(join(root, "apps", "api", "ecolisten_api", "modules"), { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith("__"))
  .map((d) => d.name);

/** Text of every card title (<text class="title">…</text>), entities decoded. */
const titles = [...svg.matchAll(/<text[^>]*class="title"[^>]*>([^<]*)<\/text>/g)].map((m) =>
  m[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">"),
);
const text = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]).join(" ");

describe("architecture diagram", () => {
  it("names every API module in a card title", () => {
    expect(modules.length).toBeGreaterThanOrEqual(10);
    const words = titles.join(" ").toLowerCase();
    for (const m of modules) expect(words, m).toMatch(new RegExp(`\\b${m}\\b`));
  });

  it("states what is not real yet and what stays private", () => {
    for (const phrase of [
      /loudness threshold/i,
      /0 of 3 ONNX/i,
      /0\.1°/,
      /72 h/,
      /not AI/i,
      /key (is )?added (on|by) the (server|proxy)/i,
      /sample/i,
      /recorder (points|locations) (are )?never public/i,
    ]) {
      expect(text, String(phrase)).toMatch(phrase);
    }
  });

  it("keeps internal layout attributes out of the published SVG", () => {
    expect(svg).not.toMatch(/data-w=/);
    expect((svg.match(/<text\b/g) ?? []).length).toBe((svg.match(/<\/text>/g) ?? []).length);
  });

  it("has a PNG copy for slides at least 2400 px wide with the SVG's aspect ratio", () => {
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    const [, , vw, vh] = (svg.match(/viewBox="([^"]+)"/)?.[1] ?? "0 0 1 1").split(/\s+/).map(Number);
    expect(w).toBeGreaterThanOrEqual(2400);
    expect(Math.abs(w / h - vw / vh)).toBeLessThan(0.01);
  });
});
