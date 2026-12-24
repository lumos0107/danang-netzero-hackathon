/**
 * P0-72/73: the numbers behind the public net-zero page. Machine draws come from the P0-65 sample
 * operation log (baseline Wh over the avoided runtime), the grid factors and the recorder's draw from
 * configs/regions/*.json; tests/netzero.test.ts checks each against its source.
 */

/** kW, as the sample rows imply: air compressor 61.7 kWh in 100 min, and so on. */
export const MACHINES = {
  air_compressor: 37,
  tunnel_fan: 45,
  crusher: 75,
  dewatering_pump: 22,
} as const;
export type Machine = keyof typeof MACHINES;

/** kg CO₂ (Jeju: CO₂e) per kWh: Vietnam 2024 (letter 11232/BNNMT-BĐKH), Korea 2023 national. */
export const GRID = { "da-nang": 0.6187, jeju: 0.4173 } as const;
export type GridRegion = keyof typeof GRID;

/** Assumed draw of one connected recorder, counted for the whole month. */
export const RECORDER_W = 4;
export const HOURS_PER_MONTH = 720;

export function monthly({ kw, minutes, times, factor }: { kw: number; minutes: number; times: number; factor: number }) {
  const savedKwh = (kw * minutes * times) / 60;
  const ownKwh = (RECORDER_W * HOURS_PER_MONTH) / 1000;
  const netKwh = savedKwh - ownKwh;
  return { savedKwh, ownKwh, netKwh, co2Kg: netKwh * factor };
}

/** OP-0002 of the sample log: an air compressor heard in quiet hours at A Vương 5 (simulated). */
export const EVENT = {
  code: "OP-0002",
  heard: "05:12",
  station: "B-02",
  equipment: "air_compressor",
  approvedAfter: 6,
  runtime: 100,
  baselineWh: 61_700,
  afterWh: 600,
  resolvedAfter: 113,
  // sample people (seed personas lan-nguyen and ha-le)
  approvedBy: "Lan Nguyen",
  resolvedBy: "Ha Le",
} as const;
