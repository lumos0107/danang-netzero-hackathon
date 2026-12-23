"use client";

import { useSyncExternalStore } from "react";

/** True on screens at least as wide as Tailwind's `lg` (1024 px). The server renders the wide layout. */
export function useWide(query = "(min-width: 1024px)"): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => true,
  );
}
