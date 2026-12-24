"use client";

import { Layers, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AdviceBadge, LevelBadge, RangeBar, Toggle, useCorpApi } from "@/components/corp";
import { useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { useCorpParams } from "@/components/shell/CorpShell";
import { ButtonLink, Card, cx, ErrorBox, KV, Loading, Notice, PageHeader, Table, Td } from "@/components/ui";
import { useApi } from "@/lib/api";
import type { Decisions, Region } from "@/lib/types";

const LEVEL_SWATCH = { high: "bg-red", medium: "bg-amber", low: "bg-brand" } as const;

/** D4: where building would disturb wildlife most. Same public formula as D5 and D6; advice only. */
export default function SensitivityPage() {
  const t = useTranslations("corp.sensitivity");
  const tl = useTranslations("corp.level");
  const precision = useCode("precision");
  const { region, base } = useCorpParams();
  const { data, error, reload } = useCorpApi<Decisions>("decisions");
  const { data: regions } = useApi<Region[]>("/api/regions");
  const [layers, setLayers] = useState({ zones: true, communes: true, pins: true });
  const [selected, setSelected] = useState<string | null>(null);
  const [compare, setCompare] = useState<string[]>([]);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data || !regions) return <Loading />;
  const dn = regions.find((r) => r.code === "da-nang");
  const c = data.candidates.find((x) => x.project_id === selected) ?? data.candidates[0];
  const toggle = (id: string) =>
    setCompare((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : xs.length < 4 ? [...xs, id] : xs));

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <ButtonLink
            href={compare.length >= 2 ? `${base}/compare?ids=${compare.join(",")}` : `${base}/compare`}
          >
            <Layers className="size-4" aria-hidden />
            {t("compare", { n: compare.length })}
          </ButtonLink>
        }
      />
      {region === "jeju" ? (
        <div className="mb-4">
          <Notice tone="amber">{t("daNangOnly")}</Notice>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="relative min-h-[560px] overflow-hidden rounded-card border border-line shadow-card">
          {dn ? (
            <MapView
              region={dn.code}
              className="absolute inset-0"
              center={dn.center}
              zoom={dn.zoom}
              communes={layers.communes ? data.communes : []}
              showCommunes={layers.communes}
              zones={
                layers.zones
                  ? data.candidates.map((x) => ({
                      id: x.project_id,
                      lon: x.lon,
                      lat: x.lat,
                      radiusKm: 4,
                      tone: x.level === "high" ? "red" : x.level === "medium" ? "amber" : "green",
                    }))
                  : []
              }
              pins={
                layers.pins
                  ? data.candidates.map((x) => ({
                      id: x.project_id,
                      lon: x.lon,
                      lat: x.lat,
                      kind: "hydropower",
                      precision: x.location_precision,
                      title: x.name,
                      selected: x.project_id === c?.project_id,
                      onClick: () => setSelected(x.project_id),
                    }))
                  : []
              }
            />
          ) : null}
          <div className="absolute bottom-4 left-4 z-10 rounded-card bg-surface/95 p-4 text-small shadow-float">
            <p className="font-semibold text-ink">{t("legend")}</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              {(["high", "medium", "low"] as const).map((l) => (
                <li key={l} className="flex items-center gap-1.5">
                  <span className={cx("size-3 rounded-sm", LEVEL_SWATCH[l])} aria-hidden />
                  {tl(l)}
                </li>
              ))}
            </ul>
            <p className="mt-2 max-w-[300px] text-caption text-ink-3">{t("legendNote")}</p>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("layers.title")}>
            <Toggle label={t("layers.zones")} checked={layers.zones} onChange={(v) => setLayers((l) => ({ ...l, zones: v }))} />
            <Toggle
              label={t("layers.communes")}
              checked={layers.communes}
              onChange={(v) => setLayers((l) => ({ ...l, communes: v }))}
            />
            <Toggle label={t("layers.pins")} checked={layers.pins} onChange={(v) => setLayers((l) => ({ ...l, pins: v }))} />
            <p className="mt-2 text-caption text-ink-3">{t("layers.noRecorders")}</p>
          </Card>

          {c ? (
            <Card title={c.name} action={<LevelBadge level={c.level} />}>
              <KV label={t("card.range")} value={`${c.score_range[0].toFixed(2)}–${c.score_range[1].toFixed(2)}`} />
              <KV label={t("card.forest")} value={`${Math.round(c.components.tree_cover_pct)}%`} />
              <KV label={t("card.reserve")} value={c.components.commune_has_reserve ? t("yes") : t("no")} />
              <KV label={t("card.cumulative")} value={`${c.components.cumulative_mw} MW`} />
              <KV label={t("card.sound")} value={t("card.days", { n: c.onsite_audio_days })} />
              <KV label={t("card.position")} value={precision(c.location_precision)} last />
              <div className="mt-3 flex items-center justify-between gap-3">
                <AdviceBadge advice={c.advice} />
                <label className="flex items-center gap-2 text-small">
                  <input
                    type="checkbox"
                    checked={compare.includes(c.project_id)}
                    onChange={() => toggle(c.project_id)}
                    className="size-4 accent-brand"
                  />
                  {t("card.addCompare")}
                </label>
              </div>
              <Notice className="mt-4" icon={<ShieldCheck className="size-4" />}>
                {t("card.note")}
              </Notice>
            </Card>
          ) : null}
        </div>
      </div>

      <Card className="mt-5" pad={false} title={t("list")} subtitle={t("listHint")}>
        <div className="px-2 pb-2">
          <Table head={["", t("col.site"), t("col.range"), t("col.mw"), t("col.sound"), t("col.advice")]}>
            {data.candidates.map((x) => (
              <tr
                key={x.project_id}
                onClick={() => setSelected(x.project_id)}
                className={cx("cursor-pointer hover:bg-brand-faint", x.project_id === c?.project_id && "bg-brand-faint")}
              >
                <Td>
                  <input
                    type="checkbox"
                    aria-label={t("card.addCompare")}
                    checked={compare.includes(x.project_id)}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => toggle(x.project_id)}
                    className="size-4 accent-brand"
                  />
                </Td>
                <Td>
                  <span className="font-semibold">{x.name}</span>
                </Td>
                <Td>
                  <RangeBar c={x} />
                </Td>
                <Td>{x.capacity_mw} MW</Td>
                <Td>{t("card.days", { n: x.onsite_audio_days })}</Td>
                <Td>
                  <AdviceBadge advice={x.advice} />
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </>
  );
}
