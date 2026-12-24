import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * P0-68: the animals as ready-made low-poly 3D models the reader can turn. They replace the gibbon
 * and dolphin that P0-62 drew in code, which the user found crude (2026-12-24). The models are
 * Poly by Google (CC BY 3.0, via Poly Pizza), kept unchanged in public/species/models and
 * recoloured on load; each tile credits the author and licence and says it was recoloured.
 */
const SPECIES = join(__dirname, "..", "src", "components", "species");
const VIEWER = join(SPECIES, "Species3D.tsx");
const MOUNT = join(SPECIES, "viewer.ts");
const MODELS = join(__dirname, "..", "public", "species", "models");
const PAGE = join(__dirname, "..", "src", "app", "[locale]", "about", "page.tsx");
const KEYS = ["gibbon", "dolphin", "saola", "rabbit", "muntjac", "partridge"];

type Gltf = {
  asset: { version: string };
  meshes: { primitives: { indices?: number; attributes: { POSITION: number } }[] }[];
  accessors: { count: number }[];
  materials?: unknown[];
};

function readGlb(file: string): { json: Gltf; bytes: number } {
  const b = readFileSync(file);
  expect(b.toString("ascii", 0, 4), file).toBe("glTF");
  expect(b.readUInt32LE(4), file).toBe(2);
  const length = b.readUInt32LE(12);
  expect(b.toString("ascii", 16, 20), file).toBe("JSON");
  return { json: JSON.parse(b.toString("utf8", 20, 20 + length)) as Gltf, bytes: b.length };
}

const triangles = (g: Gltf) =>
  g.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + g.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0);

describe("ready-made species models (P0-68)", () => {
  it("ships one small binary glTF per animal, low poly enough for a phone", () => {
    for (const key of KEYS) {
      const file = join(MODELS, `${key}.glb`);
      expect(existsSync(file), key).toBe(true);
      const { json, bytes } = readGlb(file);
      expect(json.asset.version, key).toBe("2.0");
      expect(bytes, key).toBeLessThan(120 * 1024);
      const n = triangles(json);
      expect(n, key).toBeGreaterThan(200);
      expect(n, key).toBeLessThan(3000);
      expect(json.materials?.length ?? 0, key).toBeGreaterThan(0);
    }
  });

  it("credits every model with author, licence and source page, and recolours with real colours", () => {
    const page = readFileSync(PAGE, "utf8");
    for (const key of KEYS) {
      const entry = page.match(new RegExp(`key: "${key}",[\\s\\S]*?model: \\{([\\s\\S]*?)\\n    \\}`))?.[1] ?? "";
      expect(entry, key).toContain(`src: "/species/models/${key}.glb"`);
      expect(entry, key).toMatch(/credit: "Poly by Google · CC BY 3\.0"/);
      expect(entry, key).toMatch(/url: "https:\/\/poly\.pizza\/m\/[\w-]+"/);
      for (const [, from, to] of entry.matchAll(/"(#[0-9a-f]{6})": "([^"]+)"/g)) {
        expect(to, `${key} ${from}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
    // the page passes the model through asset(), so the GitHub Pages copy finds it
    expect(page).toMatch(/asset\(s\.model\.src\)/);
  });

  it("loads three.js only when a tile is near the screen, and cleans up", () => {
    const viewer = readFileSync(VIEWER, "utf8");
    const mount = readFileSync(MOUNT, "utf8");
    // three.js and the loader are not in the page bundle
    expect(viewer).not.toMatch(/from "three"/);
    expect(viewer).toMatch(/import\("\.\/viewer"\)/);
    expect(viewer).toMatch(/IntersectionObserver/);
    expect(mount).toMatch(/GLTFLoader/);
    // still for people who ask for less motion; falls back to the picture without WebGL or a model
    expect(mount).toMatch(/prefers-reduced-motion/);
    expect(viewer).toMatch(/\.catch\(/);
    expect(viewer).toMatch(/fallback/);
    // stops drawing when hidden, and frees the GPU on unmount, textures included
    expect(mount).toMatch(/visibilitychange/);
    expect(mount).toMatch(/renderer\.dispose\(\)/);
    expect(mount).toMatch(/geometry\.dispose\(\)/);
    expect(mount).toMatch(/\.map\?\.dispose\(\)/);
    // a named, focusable picture that turns with the arrow keys as well as by dragging
    expect(viewer).toMatch(/role="img"/);
    expect(viewer).toMatch(/aria-label=/);
    expect(viewer).toMatch(/tabIndex=\{0\}/);
    expect(mount).toMatch(/ArrowLeft/);
    // models are served with the site; nothing is fetched from another one
    expect(viewer + mount).not.toMatch(/https?:\/\//);
  });

  it("no longer draws animals in code", () => {
    expect(existsSync(join(SPECIES, "lowpoly.ts"))).toBe(false);
  });
});
