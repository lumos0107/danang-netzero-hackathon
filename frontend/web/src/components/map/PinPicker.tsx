"use client";

import { LocateFixed, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button, Notice } from "@/components/ui";
import type { Project } from "@/lib/types";
import { MapView, type Pin } from "./MapView";

export type Point = { lon: number; lat: number; accuracy?: number };
type Problem = "denied" | "unavailable" | "outside";

/** Same reach as the API (REACH_DEG) and the open base map around the region centre. */
const REACH = 2;

/**
 * The report form's map: the resident pins where they stand ("Use my location") or taps the map,
 * then drags the pin to adjust. Only moderators ever see the point; the public sees the project.
 */
export function PinPicker({
  value,
  onChange,
  region,
  center,
  zoom,
  project,
}: {
  value: Point | null;
  onChange: (p: Point | null) => void;
  region: string;
  center: [number, number];
  zoom: number;
  project?: Project;
}) {
  const t = useTranslations("report.pin");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [focus, setFocus] = useState(0);
  const inside = (lon: number, lat: number) =>
    Math.abs(lon - center[0]) <= REACH && Math.abs(lat - center[1]) <= REACH;

  const place = ([lon, lat]: [number, number]) => {
    if (!inside(lon, lat)) return setProblem("outside");
    setProblem(null);
    onChange({ lon, lat });
  };

  const locate = () => {
    if (!navigator.geolocation) return setProblem("unavailable");
    setBusy(true);
    setProblem(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        if (!inside(coords.longitude, coords.latitude)) return setProblem("outside");
        onChange({ lon: coords.longitude, lat: coords.latitude, accuracy: coords.accuracy });
        setFocus((n) => n + 1);
      },
      (err) => {
        setBusy(false);
        setProblem(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  // the chosen project as a reference point (memoised: a new array would rebuild every marker)
  const pins: Pin[] = useMemo(
    () =>
      project
        ? [{ id: project.id, lon: project.lon, lat: project.lat, kind: project.kind, precision: project.location_precision, title: project.name }]
        : [],
    [project],
  );

  const status = value
    ? [
        t("set", { lat: value.lat.toFixed(5), lon: value.lon.toFixed(5) }),
        value.accuracy ? t("accuracy", { m: Math.round(value.accuracy) }) : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : t("hint");

  return (
    <div>
      <div className="relative h-72 overflow-hidden rounded-tile border border-line">
        <MapView
          region={region}
          className="absolute inset-0"
          center={center}
          zoom={zoom}
          pins={pins}
          fit
          picker={{ value: value ? [value.lon, value.lat] : null, onChange: place, label: t("pinLabel"), focus }}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" busy={busy} onClick={locate}>
          {busy ? null : <LocateFixed className="size-4" aria-hidden />}
          {t("useMine")}
        </Button>
        {value ? (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
            <X className="size-4" aria-hidden />
            {t("remove")}
          </Button>
        ) : null}
      </div>
      <p className="mt-2 text-caption text-ink-3" aria-live="polite">
        {status}
      </p>
      {problem ? (
        <Notice tone="amber" className="mt-2">
          {t(problem)}
        </Notice>
      ) : null}
    </div>
  );
}
