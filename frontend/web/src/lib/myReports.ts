"use client";

import { useMemo, useSyncExternalStore } from "react";

/** Report codes this browser sent, so a resident can follow them without an account. */
const KEY = "ecolisten:my-reports";
const EVENT = "ecolisten:my-reports";

function parse(raw: string | null): string[] {
  try {
    const list = JSON.parse(raw ?? "[]");
    return Array.isArray(list) ? list.filter((c) => typeof c === "string") : [];
  } catch {
    return [];
  }
}

export function myReports(): string[] {
  return parse(localStorage.getItem(KEY));
}

export function rememberReport(code: string) {
  const list = [code, ...myReports().filter((c) => c !== code)].slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

/** The saved codes; empty on the server so the first render matches. */
export function useMyReports(): string[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "[]",
    () => "[]",
  );
  return useMemo(() => parse(raw), [raw]);
}
