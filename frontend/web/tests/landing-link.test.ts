import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESIDENT_NAV } from "../src/components/shell/residentNav";

/** P0-31: the landing page (/about) is reachable from the app, without becoming a fifth resident tab. */
const shell = readFileSync(join(__dirname, "..", "src", "components", "shell", "ResidentShell.tsx"), "utf8");

describe("link to the landing page", () => {
  it("is in the resident header and in the phone menu", () => {
    expect(shell.match(/href="\/about"/g)?.length).toBe(2);
  });

  it("is not one of the four tabs, and the logo still opens the map", () => {
    expect(RESIDENT_NAV.map((n) => n.href)).not.toContain("/about");
    expect(shell).toMatch(/<Link href="\/" aria-label="EcoListen">/);
  });
});
