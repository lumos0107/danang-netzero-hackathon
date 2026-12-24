import type { ImpactKey, Quality } from "./types";

/** P0-65: the six KPIs in the order the dashboard shows them. */
export const KPI_ORDER: ImpactKey[] = [
  "runtime_avoided_min",
  "electricity_saved_wh",
  "monitoring_wh",
  "net_saved_wh",
  "avoided_co2_g",
  "conflicts_resolved",
];

/** The best label each KPI can reach with field devices. CO2 stays an estimate: a grid factor is an average. */
export const FIELD_QUALITY: Record<ImpactKey, Quality> = {
  runtime_avoided_min: "measured",
  electricity_saved_wh: "measured",
  monitoring_wh: "measured",
  net_saved_wh: "measured",
  avoided_co2_g: "estimated",
  conflicts_resolved: "measured",
};

export const QUALITY_TONE: Record<Quality, "green" | "blue" | "purple"> = {
  measured: "green",
  estimated: "blue",
  simulated: "purple",
};

export type Scaled = { value: number; unit: string; digits: number };

/** Wh up to 10 000, then kWh with one decimal, so a site total stays readable. */
export function energy(wh: number): Scaled {
  return Math.abs(wh) >= 10_000 ? { value: wh / 1000, unit: "kWh", digits: 1 } : { value: wh, unit: "Wh", digits: 0 };
}

/** g up to 10 000, then kg with one decimal. */
export function mass(g: number): Scaled {
  return Math.abs(g) >= 10_000 ? { value: g / 1000, unit: "kg", digits: 1 } : { value: g, unit: "g", digits: 0 };
}

/**
 * Layer 1, AI efficiency: experiment 1 of the team research (danang-forest-acoustics/research, JNU),
 * Chu Mom Ray gunshots, the authors' test split. Energy threshold (what the app runs today): recall 0.684,
 * precision 0.310, so 13 of 19 gunshots in 42 alerts. ResNet18 (ImageNet transfer): 18 of 19 in 19 alerts.
 * Measured offline; the model is not in the app yet.
 */
export const AI_EXPERIMENT = {
  samples: 167, // 19 gunshots + 129 non-gunshot clips + 19 same-recording backgrounds
  gunshots: 19,
  threshold: { found: 13, alerts: 42 },
  model: { found: 18, alerts: 19 },
  dataset: "https://doi.org/10.5281/zenodo.13893977",
} as const;

/**
 * Layer 2, digital sustainability: "Audio load" in docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md. A recorder's raw
 * audio (48 kHz, 16-bit, mono) against a station that sends only 200 five-second clips a day at 16 kHz, and
 * the speed benchmark of 24 December 2026 (one 2.1 GHz Xeon core, ONNX Runtime, ResNet18 input size with
 * random weights: speed only). Recorders per core at 60 % use, scoring 187,200 windows a day each.
 */
export const DIGITAL = {
  rawBytesPerDay: 48_000 * 2 * 86_400,
  clipBytesPerDay: 200 * 5 * 16_000 * 2,
  windowsPerSecond: 113,
  windowsPerRecorderDay: 187_200,
  utilisation: 0.6,
} as const;

export const falseAlarms = (x: { found: number; alerts: number }) => x.alerts - x.found;

/** How much smaller `after` is than `before`, in per cent. */
export const pctFewer = (before: number, after: number) => ((before - after) / before) * 100;

export const recordersPerCore = () =>
  Math.floor((DIGITAL.windowsPerSecond * DIGITAL.utilisation) / (DIGITAL.windowsPerRecorderDay / 86_400));

/** Bytes as GB with one decimal, or MB. */
export function bytes(n: number): Scaled {
  return n >= 1e9 ? { value: n / 1e9, unit: "GB", digits: 1 } : { value: n / 1e6, unit: "MB", digits: 0 };
}

/** Scale a KPI by its base unit (the API always sends Wh, g CO2, min or events). */
export function scaleKpi(value: number, unit: string): Scaled {
  if (unit === "Wh") return energy(value);
  if (unit.startsWith("g")) return mass(value);
  return { value, unit, digits: 0 };
}
