import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { clipNote } from "../src/lib/clipNote";

/** P0-30: a sample event may play a real recording from an open dataset; the note says where it is from. */
const GUNSHOT = {
  key: "chu-mom-ray-gunshot",
  place: "chu_mom_ray",
  year: 2019,
  citation: "Vu, Phan, Le & Clink (2024)",
  licence: "CC BY 4.0",
  url: "https://doi.org/10.5281/zenodo.13893977",
};
const ev = { source: "sample", station: "B-02" };

describe("clip note", () => {
  it("credits a dataset recording and links its DOI", () => {
    const n = clipNote({ seconds: 5.16, synthetic: false, source: GUNSHOT }, ev);
    expect(n).toEqual({ kind: "dataset", source: GUNSHOT, link: GUNSHOT.url });
  });

  it("links only to doi.org", () => {
    const n = clipNote({ seconds: 5, synthetic: false, source: { ...GUNSHOT, url: "javascript:alert(1)" } }, ev);
    expect(n.kind).toBe("dataset");
    expect(n.kind === "dataset" && n.link).toBeUndefined();
  });

  it("keeps the other notes", () => {
    expect(clipNote({ seconds: 12, synthetic: true }, ev)).toEqual({ kind: "synthetic" });
    expect(clipNote({ seconds: 3, synthetic: false }, { source: "microphone", station: "MIC" })).toEqual({ kind: "microphone" });
    expect(clipNote({ seconds: 3, synthetic: false }, { source: "recorder", station: "B-02" })).toEqual({ kind: "recorder", station: "B-02" });
  });

  it("names every place of the API catalogue in vi, en and ko", () => {
    const api = readFileSync(join(__dirname, "..", "..", "..", "apps", "api", "ecolisten_api", "modules", "events", "dataset.py"), "utf8");
    const places = [...api.matchAll(/place="([a-z_]+)"/g)].map((m) => m[1]);
    expect(places.length).toBeGreaterThan(0);
    for (const locale of ["vi", "en", "ko"]) {
      const msgs = JSON.parse(readFileSync(join(__dirname, "..", "messages", `${locale}.json`), "utf8"));
      for (const p of places) expect(msgs.clip.places[p], `${locale} clip.places.${p}`).toBeTruthy();
    }
  });
});
