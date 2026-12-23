"use client";

import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApi } from "@/lib/api";
import type { EventOut } from "@/lib/types";
import { Notice, Progress } from "../ui";

export type DetectorStatus = {
  active: string;
  loudness: { min_impulsiveness_db: number; min_peak_dbfs: number; f1_gunshot: number };
  models: { name: string; label: string; status: string }[];
};

export function useDetectorStatus() {
  return useApi<DetectorStatus>("/api/detector/status");
}

/** Required by the project rules: the UI says the detector is a loudness threshold until a model is loaded. */
export function DetectorNotice({ detector }: { detector?: string }) {
  const t = useTranslations("detector");
  const { data } = useDetectorStatus();
  const which = detector ?? data?.active ?? "loudness_threshold";
  const f1 = data?.loudness.f1_gunshot ?? 0.43;
  if (which === "simulated_sample") return <Notice tone="amber">{t("simulated")}</Notice>;
  if (which === "loudness_threshold")
    return (
      <Notice tone="amber" icon={<Info className="size-4" />}>
        <strong>{t("noModelTitle")}</strong> {t("noModel", { f1: f1.toFixed(2) })}
      </Notice>
    );
  return <Notice tone="blue">{t("model", { name: which })}</Notice>;
}

/** What the detector measured. Never a biodiversity score: these are sound measurements only. */
export function MeasureBars({ ev }: { ev: EventOut }) {
  const t = useTranslations("detector.measure");
  const { data } = useDetectorStatus();
  const minImp = data?.loudness.min_impulsiveness_db ?? 15;
  const minPeak = data?.loudness.min_peak_dbfs ?? -38;
  const rows =
    ev.detector === "loudness_threshold"
      ? [
          { label: t("impulsiveness"), value: `${ev.score.toFixed(1)} dB`, pct: (ev.score / 40) * 100, hint: t("threshold", { v: `${minImp} dB` }) },
          { label: t("peak"), value: `${ev.peak_dbfs.toFixed(1)} dBFS`, pct: ((ev.peak_dbfs + 80) / 80) * 100, hint: t("threshold", { v: `${minPeak} dBFS` }) },
          { label: t("noise"), value: `${ev.noise_db.toFixed(1)} dB`, pct: ((ev.noise_db + 100) / 100) * 100, hint: t("noiseHint") },
        ]
      : [
          { label: t("score"), value: ev.score.toFixed(2), pct: ev.score * 100, hint: t("scoreHint") },
          { label: t("peak"), value: `${ev.peak_dbfs.toFixed(1)} dBFS`, pct: ((ev.peak_dbfs + 80) / 80) * 100, hint: "" },
        ];
  return (
    <div>
      <p className="mb-3 text-body font-semibold">{t("title")}</p>
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.label} className="grid grid-cols-[150px_1fr_90px] items-center gap-3 text-small">
            <span className="text-ink-2">{r.label}</span>
            <span>
              <Progress value={r.pct} />
              {r.hint ? <span className="mt-0.5 block text-caption text-ink-3">{r.hint}</span> : null}
            </span>
            <span className="text-right font-semibold tabular-nums">{r.value}</span>
          </li>
        ))}
        <li className="grid grid-cols-[150px_1fr_90px] gap-3 text-small">
          <span className="text-ink-2">{t("windows")}</span>
          <span className="text-caption text-ink-3">{t("windowsHint")}</span>
          <span className="text-right font-semibold">{ev.windows}</span>
        </li>
      </ul>
      <p className="mt-3 text-caption text-ink-3">{t("notScore")}</p>
    </div>
  );
}
