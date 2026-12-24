/**
 * Static demo (P0-48): the GitHub Pages copy of the web app has no API server.
 *
 * `npm run build:pages` sets NEXT_PUBLIC_STATIC_DEMO=1. Every /api GET is then answered from
 * demo/snapshot.json, taken from the seeded demo by scripts/snapshot-demo.mjs, for the sample persona
 * chosen on the sign-in page. Actions (confirm an alert, send a report, upload sound) are refused with
 * the "static_demo" message: the online copy is read-only. Recordings are not published.
 */

export const STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Path of a file in public/, with the Pages base path in front (/ecolisten/...). */
export function asset(path: string): string {
  return `${BASE_PATH}${path}`;
}

export type Answer = { status: number; body: unknown };

/** routes: "<persona id | - for nobody | * for anyone> <path with query>" -> body hash. */
export type Snapshot = { taken: string; routes: Record<string, string>; bodies: Record<string, Answer> };

export function answer(snap: Snapshot, persona: string, path: string, method = "GET"): Answer {
  if (method.toUpperCase() !== "GET") return { status: 409, body: { detail: "static_demo" } };
  const hash = snap.routes[`${persona} ${path}`] ?? snap.routes[`* ${path}`];
  return hash ? snap.bodies[hash] : { status: 404, body: { detail: "static_demo_missing" } };
}

/** The persona cookie set by the sign-in page (lib/persona.ts), or "-" when nobody is signed in. */
export function personaFromCookie(cookie: string): string {
  const m = cookie.match(/(?:^|;\s*)persona=([^;]*)/);
  return m && m[1] ? decodeURIComponent(m[1]) : "-";
}

let snapshot: Promise<Snapshot> | undefined;

/** fetch() for /api paths in the static build: the answer comes from the snapshot. */
export async function demoFetch(path: string, init?: RequestInit): Promise<Response> {
  snapshot ??= fetch(asset("/demo/snapshot.json")).then((r) => {
    if (!r.ok) throw new Error(`snapshot ${r.status}`);
    return r.json() as Promise<Snapshot>;
  });
  const a = answer(await snapshot, personaFromCookie(document.cookie), path, init?.method);
  if (a.status === 404) console.warn("static demo: no snapshot answer for", path);
  return new Response(JSON.stringify(a.body), { status: a.status, headers: { "Content-Type": "application/json" } });
}
