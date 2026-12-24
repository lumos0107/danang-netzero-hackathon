"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, MapMouseEvent, Map as MlMap, Marker } from "maplibre-gl";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { styleUrl } from "@/lib/basemap";
import { asset } from "@/lib/demo";
import type { Commune } from "@/lib/types";
import { KIND_COLOR } from "../domain";
import { cx } from "../ui";

export type Pin = {
  id: string;
  lon: number;
  lat: number;
  /** hydropower | wind | solar | grid | report | recorder | alert */
  kind: string;
  /** site | approximate | estimated | commune. Anything but "site" gets a dashed ring. */
  precision?: string;
  title: string;
  selected?: boolean;
  onClick?: () => void;
};

export type Zone = {
  id: string;
  lon: number;
  lat: number;
  /** circle radius (alert zone shown to developers) */
  radiusKm?: number;
  /** square grid cell (public species area, 0.1 degree) */
  cellDeg?: number;
  tone: "red" | "green" | "amber";
};

type Props = {
  /** region code: picks the base map (Vietmap covers Southeast Asia only) */
  region: string;
  center: [number, number];
  zoom: number;
  pins?: Pin[];
  communes?: Commune[];
  /** colour communes by tree cover (always on with the offline fallback) */
  showCommunes?: boolean | "sensitivity";
  zones?: Zone[];
  className?: string;
  fit?: boolean;
  interactive?: boolean;
  /** which base map loaded: Vietmap (key set), OpenFreeMap (no key) or the offline fallback */
  onBaseMap?: (provider: BaseMap) => void;
  /** one pin the reader places: tap the map to set it, drag it to adjust; `focus` changes fly to it */
  picker?: Picker;
  /** P0-67: "dot" draws each pin as a small dot without its icon, for maps too small for 36 px pins */
  pinStyle?: "pin" | "dot";
};

export type Picker = {
  value: [number, number] | null;
  onChange: (lonLat: [number, number]) => void;
  label: string;
  focus?: number;
};

export type BaseMap = "vietmap" | "openfreemap" | "offline";
/** OpenStreetMap tiles stop about 2 degrees from the map centre, so the view stays on the region on land
 * and never pans out to the offshore islands, whose OSM labels differ from Vietnamese maps. */
const OPEN_MAP_REACH = 2;

const ZONE_COLOR = { red: "#D2574A", green: "#24704C", amber: "#D08A3C" };

const ICONS: Record<string, string> = {
  // Lucide paths (ISC licence), drawn inside a 24x24 box.
  hydropower: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  wind: '<path d="M12.8 19.6A2 2 0 1 0 14 16H2"/><path d="M17.5 8a2.5 2.5 0 1 1 2 4H2"/><path d="M9.8 4.4A2 2 0 1 1 11 8H2"/>',
  solar:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  grid: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  report:
    '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M12 15h.01"/>',
  recorder:
    '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
  alert:
    '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
};

function pinElement(pin: Pin, label: string, style: "pin" | "dot" = "pin"): HTMLButtonElement {
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", label);
  el.title = label;
  const exact = !pin.precision || pin.precision === "site";
  if (style === "dot") {
    el.style.cssText = [
      "width:12px",
      "height:12px",
      "border-radius:9999px",
      `background:${KIND_COLOR[pin.kind] ?? "#3B5048"}`,
      // a dashed edge on a 12 px dot reads as a jagged shape; a paler dot marks an area instead
      "border:2px solid #fff",
      exact ? "" : "opacity:.7",
      "box-shadow:0 2px 6px rgb(23 43 38 / .3)",
      "padding:0",
    ].join(";");
    return el;
  }
  const size = pin.selected ? 44 : 36;
  el.style.cssText = [
    `width:${size}px`,
    `height:${size}px`,
    "border-radius:9999px",
    `background:${KIND_COLOR[pin.kind] ?? "#3B5048"}`,
    `border:${pin.selected ? 3 : 2}px ${exact ? "solid" : "dashed"} #fff`,
    "box-shadow:0 4px 12px rgb(23 43 38 / .25)",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "color:#fff",
    "padding:0",
  ].join(";");
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[pin.kind] ?? ICONS.alert}</svg>`;
  return el;
}

function circlePolygon(lon: number, lat: number, km: number): GeoJSON.Polygon {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    const dLat = (km / 111.32) * Math.sin(a);
    const dLon = (km / (111.32 * Math.cos((lat * Math.PI) / 180))) * Math.cos(a);
    pts.push([lon + dLon, lat + dLat]);
  }
  return { type: "Polygon", coordinates: [pts] };
}

function zonesGeoJSON(zones: Zone[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: zones.map((z) => {
      const geometry: GeoJSON.Polygon = z.cellDeg
        ? {
            type: "Polygon",
            coordinates: [
              [
                [z.lon - z.cellDeg / 2, z.lat - z.cellDeg / 2],
                [z.lon + z.cellDeg / 2, z.lat - z.cellDeg / 2],
                [z.lon + z.cellDeg / 2, z.lat + z.cellDeg / 2],
                [z.lon - z.cellDeg / 2, z.lat + z.cellDeg / 2],
                [z.lon - z.cellDeg / 2, z.lat - z.cellDeg / 2],
              ],
            ],
          }
        : circlePolygon(z.lon, z.lat, z.radiusKm ?? 5);
      return { type: "Feature", properties: { color: ZONE_COLOR[z.tone] }, geometry };
    }),
  };
}

function communesGeoJSON(communes: Commune[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: communes.map((c) => ({
      type: "Feature",
      properties: {
        name: c.name,
        tree: c.tree_cover_pct,
        reserve: c.reserve ? 1 : 0,
        r: Math.sqrt(c.area_km2) * 0.9,
        mw: (c.mw_total ?? 0) + (c.mw_operating ?? 0) + (c.mw_under_construction ?? 0) + (c.mw_candidate ?? 0),
      },
      geometry: { type: "Point", coordinates: [c.lon, c.lat] },
    })),
  };
}

/** The API returns same-origin proxy paths (/api/basemap/proxy?u=...); MapLibre workers need full URLs. */
function absolutise(value: unknown, origin: string): unknown {
  if (typeof value === "string") return value.startsWith("/api/") ? origin + value : value;
  if (Array.isArray(value)) return value.map((v) => absolutise(v, origin));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, absolutise(v, origin)]));
  }
  return value;
}

/** Pins that share a point (commune-centre fallback) are fanned out so each stays clickable. */
function spread(pins: Pin[]): Map<string, [number, number]> {
  const groups = new Map<string, Pin[]>();
  for (const p of pins) {
    const k = `${p.lon.toFixed(3)},${p.lat.toFixed(3)}`;
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const out = new Map<string, [number, number]>();
  for (const g of groups.values()) {
    if (g.length === 1) {
      out.set(g[0].id, [0, 0]);
      continue;
    }
    const r = 20 + g.length * 3;
    g.forEach((p, i) => {
      const a = (i / g.length) * 2 * Math.PI - Math.PI / 2;
      out.set(p.id, [Math.round(r * Math.cos(a)), Math.round(r * Math.sin(a))]);
    });
  }
  return out;
}

export function MapView({
  region,
  center,
  zoom,
  pins = [],
  communes,
  showCommunes,
  zones = [],
  className,
  fit,
  interactive = true,
  onBaseMap,
  picker,
  pinStyle = "pin",
}: Props) {
  const t = useTranslations("map");
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const ml = useRef<typeof import("maplibre-gl") | null>(null);
  const [ready, setReady] = useState(false);
  const [fallback, setFallback] = useState(false);
  const [failed, setFailed] = useState(false);
  const pick = useRef(picker);
  const pickMarker = useRef<Marker | null>(null);
  useEffect(() => {
    pick.current = picker;
  });

  // create the map once
  useEffect(() => {
    let disposed = false;
    (async () => {
      const lib = await import("maplibre-gl");
      if (disposed || !box.current) return;
      ml.current = lib;
      lib.setWorkerUrl(asset("/maplibre/maplibre-gl-worker.mjs"));
      const origin = window.location.origin;
      let style: unknown;
      try {
        const res = await apiFetch(styleUrl(region));
        style = await res.json();
      } catch {
        setFailed(true);
        return;
      }
      if (disposed || !box.current) return;
      style = absolutise(style, origin);
      const meta = (style as { metadata?: Record<string, unknown> }).metadata ?? {};
      const isFallback = !!meta["ecolisten:fallback"];
      const provider: BaseMap = isFallback ? "offline" : meta["ecolisten:provider"] === "openfreemap" ? "openfreemap" : "vietmap";
      setFallback(isFallback);
      onBaseMap?.(provider);
      const open = provider === "openfreemap";
      const m = new lib.Map({
        container: box.current,
        style: style as never,
        center,
        zoom,
        interactive,
        // OpenStreetMap data (ODbL) needs its attribution in view, not behind a button
        attributionControl: { compact: !open },
        maxBounds: open
          ? [
              [center[0] - OPEN_MAP_REACH, center[1] - OPEN_MAP_REACH],
              [center[0] + OPEN_MAP_REACH, center[1] + OPEN_MAP_REACH],
            ]
          : undefined,
        // the style uses same-origin /api/basemap/proxy URLs; workers need them absolute
        transformRequest: (url) => ({ url: url.startsWith("/") ? origin + url : url }),
      });
      if (interactive) m.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");
      m.on("load", () => {
        if (disposed) return;
        m.addSource("communes", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "communes",
          type: "circle",
          source: "communes",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, ["*", ["get", "r"], 0.25], 10, ["*", ["get", "r"], 1.4]],
            "circle-color": [
              "interpolate",
              ["linear"],
              ["get", "tree"],
              40,
              "#EEF2E8",
              80,
              "#BBD7B0",
              98,
              "#7FB36A",
            ],
            "circle-opacity": 0.75,
            "circle-stroke-color": ["case", ["==", ["get", "reserve"], 1], "#A3362A", "#FFFFFF"],
            "circle-stroke-width": ["case", ["==", ["get", "reserve"], 1], 2, 0.6],
          },
        });
        m.addSource("zones", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        m.addLayer({
          id: "zones-fill",
          type: "fill",
          source: "zones",
          paint: { "fill-color": ["get", "color"], "fill-opacity": 0.14 },
        });
        m.addLayer({
          id: "zones-line",
          type: "line",
          source: "zones",
          paint: { "line-color": ["get", "color"], "line-width": 1.5, "line-dasharray": [2, 2] },
        });
        setReady(true);
      });
      m.on("error", (e) => {
        // tile errors are logged, not fatal; the pins still work
        console.warn("map error", e.error?.message);
      });
      map.current = m;
    })();
    return () => {
      disposed = true;
      markers.current.forEach((mk) => mk.remove());
      pickMarker.current?.remove();
      pickMarker.current = null;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // commune circles: always without a base map, on request otherwise
  useEffect(() => {
    if (!ready || !map.current) return;
    const src = map.current.getSource("communes") as GeoJSONSource | undefined;
    const show = (fallback || !!showCommunes) && communes;
    src?.setData(show ? communesGeoJSON(communes) : { type: "FeatureCollection", features: [] });
  }, [ready, fallback, communes, showCommunes]);

  useEffect(() => {
    if (!ready || !map.current) return;
    (map.current.getSource("zones") as GeoJSONSource | undefined)?.setData(zonesGeoJSON(zones));
  }, [ready, zones]);

  // pins as HTML markers
  useEffect(() => {
    const m = map.current;
    const lib = ml.current;
    if (!ready || !m || !lib) return;
    markers.current.forEach((mk) => mk.remove());
    const offsets = spread(pins);
    markers.current = pins.map((p) => {
      const el = pinElement(p, p.title, pinStyle);
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        p.onClick?.();
      });
      return new lib.Marker({ element: el, offset: offsets.get(p.id) ?? [0, 0] })
        .setLngLat([p.lon, p.lat])
        .addTo(m);
    });
  }, [ready, pins, pinStyle]);

  // picker: a tap places the pin; the pin itself is dragged to adjust
  const picking = !!picker;
  useEffect(() => {
    const m = map.current;
    if (!ready || !m || !picking) return;
    m.getCanvas().style.cursor = "crosshair";
    const onClick = (e: MapMouseEvent) => pick.current?.onChange([e.lngLat.lng, e.lngLat.lat]);
    m.on("click", onClick);
    return () => {
      m.off("click", onClick);
    };
  }, [ready, picking]);

  const [pickLon, pickLat] = picker?.value ?? [];
  useEffect(() => {
    const m = map.current;
    const lib = ml.current;
    if (!ready || !m || !lib) return;
    if (pickLon === undefined || pickLat === undefined) {
      pickMarker.current?.remove();
      pickMarker.current = null;
      return;
    }
    if (!pickMarker.current) {
      const mk = new lib.Marker({ draggable: true, color: "#D2574A" });
      mk.getElement().setAttribute("aria-label", pick.current?.label ?? "");
      mk.getElement().title = pick.current?.label ?? "";
      mk.on("dragend", () => {
        const ll = mk.getLngLat();
        pick.current?.onChange([ll.lng, ll.lat]);
      });
      pickMarker.current = mk.setLngLat([pickLon, pickLat]).addTo(m);
    } else {
      pickMarker.current.setLngLat([pickLon, pickLat]);
    }
  }, [ready, pickLon, pickLat]);

  const focus = picker?.focus ?? 0;
  useEffect(() => {
    const m = map.current;
    const at = pick.current?.value;
    if (!ready || !m || !focus || !at) return;
    m.easeTo({ center: at, zoom: Math.max(m.getZoom(), 15), duration: 600 });
  }, [ready, focus]);

  // frame the pins once per set of positions, so a re-render never undoes the reader's own panning
  const fitKey = fit ? pins.map((p) => `${p.lon.toFixed(4)},${p.lat.toFixed(4)}`).join(";") : "";
  useEffect(() => {
    const m = map.current;
    const lib = ml.current;
    if (!ready || !m || !lib || !fitKey) return;
    const pts = fitKey.split(";").map((x) => x.split(",").map(Number) as [number, number]);
    m.resize();
    if (pts.length > 1) {
      const b = new lib.LngLatBounds();
      pts.forEach((pt) => b.extend(pt));
      m.fitBounds(b, { padding: { top: 56, bottom: 56, left: 48, right: 56 }, maxZoom: 11, duration: 0 });
    } else {
      m.jumpTo({ center: pts[0], zoom: Math.max(zoom, 10) });
    }
  }, [ready, fitKey, zoom]);

  return (
    // callers may position the map themselves ("absolute inset-0"); adding "relative" then would collapse it to 0 px
    <div className={cx(!/\b(absolute|fixed)\b/.test(className ?? "") && "relative", "overflow-hidden bg-sand", className)}>
      {/* inline style: maplibre-gl.css (unlayered) sets .maplibregl-map{position:relative}, which beats Tailwind's layered "absolute" */}
      <div ref={box} style={{ position: "absolute", inset: 0 }} />
      {fallback ? (
        <p className="glass absolute top-2 right-12 left-2 w-fit rounded-control border px-3 py-1 text-caption text-ink-2">
          {t("fallback")}
        </p>
      ) : null}
      {failed ? (
        <p className="absolute inset-0 flex items-center justify-center text-small text-ink-3">{t("failed")}</p>
      ) : null}
    </div>
  );
}
