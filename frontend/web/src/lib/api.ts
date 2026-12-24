"use client";

import { useCallback, useEffect, useState } from "react";
import { demoFetch, STATIC_DEMO } from "./demo";

/** Error with the API's machine-readable code (FastAPI `detail`), shown through translations. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}

/** fetch() for an /api path: the API server, or the snapshot in the static GitHub Pages build (P0-48). */
export function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  if (STATIC_DEMO) return demoFetch(path, init);
  return fetch(path, { credentials: "same-origin", cache: "no-store", ...init });
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, init);
  if (!res.ok) {
    let code = `http_${res.status}`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") code = body.detail;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, code);
  }
  return (await res.json()) as T;
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return api<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}


/**
 * Small fetch hook: loads `path` (skipped when null), keeps the last data while reloading,
 * and polls every `refreshMs` when given.
 */
export function useApi<T>(path: string | null, opts: { refreshMs?: number } = {}) {
  const [tick, setTick] = useState(0);
  const key = `${path}#${tick}`;
  // `key` records which request the stored result answers; loading is derived, never set in the effect
  const [state, setState] = useState<{ key: string | null; data?: T; error?: ApiError }>({ key: null });

  useEffect(() => {
    if (!path) return;
    let alive = true;
    api<T>(path)
      .then((data) => alive && setState({ key, data, error: undefined }))
      .catch(
        (e) =>
          alive &&
          setState((s) => ({
            key,
            data: s.data,
            error: e instanceof ApiError ? e : new ApiError(0, "network"),
          })),
      );
    return () => {
      alive = false;
    };
  }, [path, key]);

  useEffect(() => {
    if (!path || !opts.refreshMs) return;
    const id = setInterval(() => setTick((n) => n + 1), opts.refreshMs);
    return () => clearInterval(id);
  }, [path, opts.refreshMs]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  const mutate = useCallback((data: T) => setState((s) => ({ ...s, data, error: undefined })), []);
  return { data: state.data, error: state.error, loading: !!path && state.key !== key, reload, mutate };
}
