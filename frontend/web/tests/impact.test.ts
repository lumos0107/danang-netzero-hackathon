import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AI_EXPERIMENT,
  bytes,
  DIGITAL,
  energy,
  falseAlarms,
  FIELD_QUALITY,
  KPI_ORDER,
  mass,
  pctFewer,
  recordersPerCore,
  scaleKpi,
} from "../src/lib/impact";

/** P0-65: the net-zero impact dashboard on the corp site. */
const web = join(__dirname, "..");
const root = join(web, "..", "..");
const read = (p: string) => readFileSync(join(web, p), "utf8");
const page = read("src/app/[locale]/corp/[org]/[region]/[project]/impact/page.tsx");
const arch = readFileSync(join(root, "docs", "ECOLISTEN_SYSTEM_ARCHITECTURE.md"), "utf8");
const seed = readFileSync(join(root, "apps", "api", "ecolisten_api", "seed.py"), "utf8");
const msgs = Object.fromEntries(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ["vi", "en", "ko"].map((l) => [l, JSON.parse(read(`messages/${l}.json`)) as Record<string, any>]),
);

describe("layer 1, AI efficiency", () => {
  it("is the 167-sample gunshot test split: 19 gunshots, 129 other clips, 19 same-recording backgrounds", () => {
    expect(AI_EXPERIMENT.samples).toBe(19 + 129 + 19);
    expect(arch).toMatch(/1 false alarm in 148 windows without gunshots/);
  });

  it("gives 96.55 % fewer false alarms and 54.76 % fewer alerts than the loudness threshold", () => {
    const { threshold, model, gunshots } = AI_EXPERIMENT;
    // energy threshold: recall 0.684, precision 0.310; ResNet18: 18 of 19, one false alarm
    expect((threshold.found / gunshots).toFixed(3)).toBe("0.684");
    expect((threshold.found / threshold.alerts).toFixed(3)).toBe("0.310");
    expect((model.found / gunshots).toFixed(3)).toBe("0.947");
    expect(falseAlarms(model)).toBe(1);
    expect(pctFewer(falseAlarms(threshold), falseAlarms(model)).toFixed(2)).toBe("96.55");
    expect(pctFewer(threshold.alerts, model.alerts).toFixed(2)).toBe("54.76");
  });
});

describe("layer 2, digital sustainability", () => {
  it("matches the audio load and speed benchmark of the architecture document", () => {
    expect(arch).toMatch(/8\.3 GB\/day/);
    expect(arch).toMatch(/32 MB\/day/);
    expect(arch).toMatch(/113 windows\/s on one 2\.1 GHz Xeon core/);
    expect(arch).toMatch(/about 31 continuous recorders at 60% utilisation/);
    expect(bytes(DIGITAL.rawBytesPerDay).value.toFixed(1)).toBe("8.3");
    expect(bytes(DIGITAL.clipBytesPerDay)).toEqual({ value: 32, unit: "MB", digits: 0 });
    expect(pctFewer(DIGITAL.rawBytesPerDay, DIGITAL.clipBytesPerDay).toFixed(1)).toBe("99.6");
    expect(recordersPerCore()).toBe(31);
  });
});

describe("layer 3, operational KPIs", () => {
  it("shows the six KPIs; CO2 can at best be estimated", () => {
    expect(KPI_ORDER).toEqual([
      "runtime_avoided_min",
      "electricity_saved_wh",
      "monitoring_wh",
      "net_saved_wh",
      "avoided_co2_g",
      "conflicts_resolved",
    ]);
    expect(FIELD_QUALITY.avoided_co2_g).toBe("estimated");
    expect(Object.values(FIELD_QUALITY).filter((q) => q === "measured")).toHaveLength(5);
  });

  it("keeps Wh and g for small values and switches to kWh and kg past 10 000", () => {
    expect(energy(9_999)).toEqual({ value: 9_999, unit: "Wh", digits: 0 });
    expect(energy(447_850)).toEqual({ value: 447.85, unit: "kWh", digits: 1 });
    expect(energy(-6_480).unit).toBe("Wh");
    expect(mass(261_494).unit).toBe("kg");
    expect(scaleKpi(820, "min")).toEqual({ value: 820, unit: "min", digits: 0 });
    expect(scaleKpi(2, "events").unit).toBe("events");
  });
});

describe("page", () => {
  it("reads the impact endpoint and labels every KPI, layer and action", () => {
    expect(page).toMatch(/useCorpApi<Impact>\("impact"/);
    expect(page).toMatch(/KPI_ORDER\.map/);
    expect(page.match(/<QualityBadge /g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    expect(page).toMatch(/E<sub>net<\/sub> = E<sub>baseline<\/sub> − E<sub>after<\/sub> − E<sub>monitoring<\/sub>/);
    for (const layer of ["ai", "digital", "operational"]) expect(page).toContain(`t("${layer}.name")`);
  });

  it("is in the corp menu, the Pages check and the demo snapshot", () => {
    expect(read("src/components/shell/CorpShell.tsx")).toMatch(/\{ seg: "\/impact", key: "impact", icon: \w+ \}/);
    expect(read("scripts/check-pages.mjs")).toMatch(/"impact\/"/);
    expect(read("scripts/snapshot-demo.mjs")).toMatch(/CORP_PARTS = \[[^\]]*"impact"/);
  });
});

describe("texts", () => {
  it("opens with the pitch line and closes the flow with the closing sentence", () => {
    expect(msgs.en.corp.impact.tagline).toBe("Protect biodiversity. Reduce energy waste. Verify climate impact.");
    expect(msgs.en.corp.impact.flow.lead).toBe(
      "We listen to nature, identify operational conflicts, recommend actions, and measure their environmental impact.",
    );
  });

  it.each(["vi", "en", "ko"])("%s names every label, equipment and trigger the API sends", (l) => {
    const t = msgs[l].corp.impact;
    expect(msgs[l].nav.corp.impact).toBeTruthy();
    for (const q of ["measured", "estimated", "simulated", "none"]) expect(t.quality[q], q).toBeTruthy();
    const rows = [...seed.matchAll(/\("OP-\d+", \d+, "[\d:]+", "[^"]+", "([a-z_]+)", "([a-z_]+)", "([a-z_]+)"\)/g)];
    expect(rows).toHaveLength(6);
    for (const [, equipment, trigger, action] of rows) {
      expect(t.actions.equipment[equipment], equipment).toBeTruthy();
      expect(t.actions.trigger[trigger], trigger).toBeTruthy();
      expect(t.actions.action[action], action).toBeTruthy();
    }
  });

  it("is at least 40% shorter than the first version, one short line per idea", () => {
    // first version (24/12/2026): 802 English words, 4886 Vietnamese and 2335 Korean characters, longest 35 words
    const strings = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === "object" ? strings(v) : [v]));
    const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
    const en = strings(msgs.en.corp.impact);
    expect(en.reduce((n, s) => n + words(s), 0)).toBeLessThanOrEqual(480);
    expect(Math.max(...en.map(words))).toBeLessThanOrEqual(15);
    expect(strings(msgs.vi.corp.impact).join("").length).toBeLessThanOrEqual(2930);
    expect(strings(msgs.ko.corp.impact).join("").length).toBeLessThanOrEqual(1400);
  });

  it.each(["vi", "en", "ko"])("%s has every literal key the page reads", (l) => {
    const paths = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? paths(v, `${p}${k}.`) : [`${p}${k}`]));
    const keys = new Set(paths(msgs[l].corp.impact));
    // each component opens useTranslations("corp.impact[.<ns>]") and then calls t("<key>", ...)
    const used: string[] = [];
    for (const block of page.split(/useTranslations\("corp\.impact/).slice(1)) {
      const ns = block.match(/^\.?([\w.]*)"\)/)![1];
      for (const [, k] of block.split(/useTranslations\(/)[0].matchAll(/\bt\("([\w.]+)"/g)) used.push(ns ? `${ns}.${k}` : k);
    }
    expect(used.length).toBeGreaterThan(30);
    expect(used.filter((k) => !keys.has(k))).toEqual([]);
  });

  it("says the detector never scores biodiversity, the model is not in the app, and no machine model is trained", () => {
    const t = msgs.en.corp.impact;
    expect(t.legend.score).toMatch(/never gives a biodiversity score/);
    expect(t.layers.ai.note).toMatch(/167|\{n\}/);
    expect(t.layers.ai.note).toMatch(/not running in the app yet/);
    expect(t.flow.listen.detector).toMatch(/Loudness threshold/);
    expect(t.flow.identify.machine).toMatch(/No machine model is trained/);
  });
});
