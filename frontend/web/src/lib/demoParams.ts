import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Pages pre-rendered by the static GitHub Pages export (P0-48): one per sample project, event and
 * corp scope in demo/params.json, written with the snapshot. Other builds render them on request.
 */
export type DemoParams = {
  projects: { id: string }[];
  events: { code: string }[];
  corp: { org: string; region: string; project: string }[];
};

export function demoParams(): DemoParams {
  if (process.env.PAGES_EXPORT !== "1") return { projects: [], events: [], corp: [] };
  return JSON.parse(readFileSync(join(process.cwd(), "demo", "params.json"), "utf8")) as DemoParams;
}
