"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui";
import type { Recolor, Viewer } from "./viewer";

/**
 * P0-62, P0-68: a low-poly 3D animal the reader can turn (drag, or focus and use the arrow keys).
 * three.js and the model load only once the tile comes near the screen; drawing pauses while it is
 * off screen. Without WebGL, or if the model fails to load, the tile shows `fallback`.
 */
export function Species3D({
  kind,
  src,
  recolor,
  yaw,
  label,
  fallback,
  onUnavailable,
}: {
  kind: string;
  src: string;
  recolor?: Recolor;
  yaw?: number;
  label: string;
  fallback: ReactNode;
  onUnavailable?: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const failed = useRef(onUnavailable);
  const paint = useRef(recolor);
  const [state, setState] = useState<"waiting" | "ready" | "failed">("waiting");

  useEffect(() => {
    failed.current = onUnavailable;
  }, [onUnavailable]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let viewer: Viewer | null = null;
    let near = false;
    let asked = false;
    let gone = false;
    const io = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        if (near && !asked) {
          asked = true;
          import("./viewer")
            .then(({ mount }) => mount(el, { src, recolor: paint.current, yaw }))
            .then((v) => {
              if (gone) return v.dispose();
              viewer = v;
              viewer.setActive(near);
              setState("ready");
            })
            .catch(() => {
              if (gone) return;
              setState("failed");
              failed.current?.();
            });
        }
        viewer?.setActive(near);
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
      viewer?.dispose();
    };
  }, [src, yaw]);

  if (state === "failed") return <>{fallback}</>;
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={label}
      data-animal={kind}
      tabIndex={0}
      className={cx(
        "absolute inset-0 size-full cursor-grab touch-pan-y rounded-[inherit] transition-opacity duration-500 outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset",
        state === "ready" ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
