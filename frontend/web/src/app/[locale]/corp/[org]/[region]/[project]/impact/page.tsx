"use client";

import { ArrowRight, Ear, ExternalLink, Gauge, ScanSearch, UserCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useCorpApi } from "@/components/corp";
import { useCode } from "@/components/domain";
import { Badge, Card, cx, Empty, ErrorBox, Loading, Notice, PageHeader, SampleBadge } from "@/components/ui";
import {
  AI_EXPERIMENT,
  bytes,
  DIGITAL,
  energy,
  falseAlarms,
  FIELD_QUALITY,
  KPI_ORDER,
  mass,
  pctFewer,
  QUALITY_TONE,
  recordersPerCore,
  type Scaled,
  scaleKpi,
} from "@/lib/impact";
import { useFmt } from "@/lib/time";
import type { Impact, ImpactAction, ImpactKey, ImpactKpi, ImpactRegion, Quality } from "@/lib/types";

/**
 * P0-65 Net-zero impact: three layers of value (AI efficiency and digital sustainability from real
 * measurements, operational impact from the operation log and the site meter), then the six operational
 * KPIs, the flow from sound to verified impact, the formula with the live numbers and each region's
 * grid factor. Every figure carries Measured, Estimated or Simulated.
 */
export default function ImpactPage() {
  const t = useTranslations("corp.impact");
  const { data, error, reload } = useCorpApi<Impact>("impact", { refreshMs: 30_000 });

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const sample = data.actions.some((a) => a.is_sample);

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("tagline")}
        badges={sample ? <SampleBadge /> : null}
        actions={<Badge tone="gray">{t("period", { days: data.period.days })}</Badge>}
      />

      <Layers data={data} />

      <section id="operational" aria-labelledby="kpi-title" className="mt-8">
        <h2 id="kpi-title" className="text-h1 font-bold text-ink">
          {t("kpiTitle")}
        </h2>
        <p className="mt-1 mb-4 max-w-3xl text-body text-ink-3">{t("kpiLead")}</p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {KPI_ORDER.map((k) => (
            <KpiTile key={k} k={k} kpi={data.kpis[k]} />
          ))}
        </div>
      </section>

      <Flow data={data} />

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Formula regions={data.regions} />
          <Actions actions={data.actions} />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Factors regions={data.regions} />
          <Legend />
        </div>
      </div>
    </>
  );
}

function QualityBadge({ q, className }: { q: Quality | null; className?: string }) {
  const t = useTranslations("corp.impact.quality");
  return (
    <Badge tone={q ? QUALITY_TONE[q] : "gray"} className={className}>
      {t(q ?? "none")}
    </Badge>
  );
}

/** A number with a true minus sign (−), not the hyphen Intl gives. */
function useSigned() {
  const fmt = useFmt();
  return (v: number, digits = 0) => `${v < 0 ? "−" : ""}${fmt.number(Math.abs(v), digits)}`;
}

function useScaled() {
  const num = useSigned();
  return (s: Scaled, suffix = "") => `${num(s.value, s.digits)} ${s.unit}${suffix}`;
}

// --- three layers of value -------------------------------------------------------------------------

function Layers({ data }: { data: Impact }) {
  const t = useTranslations("corp.impact.layers");
  const fmt = useFmt();
  const scaled = useScaled();
  const { threshold, model } = AI_EXPERIMENT;
  const pct = (n: number, digits: number) => `${fmt.number(n, digits)}%`;
  const net = data.kpis.net_saved_wh;
  const conflicts = data.kpis.conflicts_resolved;

  return (
    <section aria-labelledby="layers-title">
      <h2 id="layers-title" className="text-h1 font-bold text-ink">
        {t("title")}
      </h2>
      <p className="mt-1 mb-4 max-w-3xl text-body text-ink-3">{t("lead")}</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <LayerTile
          n={1}
          name={t("ai.name")}
          value={t("ai.value")}
          quality="measured"
          headline={pct(pctFewer(falseAlarms(threshold), falseAlarms(model)), 2)}
          headlineText={t("ai.headline")}
          lines={[
            t("ai.alerts", { pct: pct(pctFewer(threshold.alerts, model.alerts), 2) }),
            t("ai.recall", {
              before: `${threshold.found}/${AI_EXPERIMENT.gunshots}`,
              after: `${model.found}/${AI_EXPERIMENT.gunshots}`,
            }),
          ]}
          evidence={t("ai.evidence")}
          note={t("ai.note", { n: AI_EXPERIMENT.samples })}
          link={{ href: AI_EXPERIMENT.dataset, label: t("ai.dataset") }}
        />
        <LayerTile
          n={2}
          name={t("digital.name")}
          value={t("digital.value")}
          quality="estimated"
          headline={pct(pctFewer(DIGITAL.rawBytesPerDay, DIGITAL.clipBytesPerDay), 1)}
          headlineText={t("digital.headline")}
          lines={[
            t("digital.sizes", { raw: scaled(bytes(DIGITAL.rawBytesPerDay)), clips: scaled(bytes(DIGITAL.clipBytesPerDay)) }),
            <span key="cpu">
              {t("digital.cpu", { n: recordersPerCore() })} <QualityBadge q="measured" className="ml-1 align-middle" />
            </span>,
          ]}
          evidence={t("digital.evidence")}
          note={t("digital.note", { rate: DIGITAL.windowsPerSecond })}
        />
        <LayerTile
          n={3}
          name={t("operational.name")}
          value={t("operational.value")}
          quality={net.quality}
          headline={scaled(energy(net.value))}
          headlineText={t("operational.headline")}
          tone={net.value < 0 ? "red" : "ink"}
          lines={[t("operational.conflicts", { n: conflicts.value })]}
          evidence={t("operational.evidence")}
          note={t("operational.note")}
          link={{ href: "#operational", label: t("operational.name"), local: true }}
        />
      </div>
    </section>
  );
}

function LayerTile({
  n,
  name,
  value,
  quality,
  headline,
  headlineText,
  lines,
  evidence,
  note,
  link,
  tone = "ink",
}: {
  n: number;
  name: string;
  value: string;
  quality: Quality | null;
  headline: string;
  headlineText: string;
  lines: ReactNode[];
  evidence: string;
  note: string;
  link?: { href: string; label: string; local?: boolean };
  tone?: "ink" | "red";
}) {
  const t = useTranslations("corp.impact.layers");
  return (
    <Card pad={false} className="flex min-w-0 flex-col p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption font-semibold tracking-wide text-brand uppercase">
          {n} · {name}
        </p>
        <QualityBadge q={quality} />
      </div>
      <p className="mt-1 text-small text-ink-2">{value}</p>
      <p
        className={cx(
          "mt-5 text-[2.75rem] leading-none font-bold tracking-[-0.02em] tabular-nums",
          tone === "red" ? "text-red-ink" : "text-ink",
        )}
      >
        {headline}
      </p>
      <p className="mt-1.5 text-body font-semibold text-ink-2">{headlineText}</p>
      <ul className="mt-4 flex flex-col gap-1.5 text-small font-semibold text-ink">
        {lines.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      <div className="mt-auto border-t border-line pt-4">
        <p className="text-caption font-semibold text-ink-2">{t("evidence", { text: evidence })}</p>
        <p className="mt-1 text-caption text-ink-3">{note}</p>
        {link ? (
          <a
            href={link.href}
            {...(link.local ? {} : { target: "_blank", rel: "noreferrer" })}
            className="mt-2 inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline"
          >
            {link.label}
            {link.local ? <ArrowRight className="size-3.5" aria-hidden /> : <ExternalLink className="size-3.5" aria-hidden />}
          </a>
        ) : null}
      </div>
    </Card>
  );
}

// --- six operational KPIs --------------------------------------------------------------------------

function KpiTile({ k, kpi }: { k: ImpactKey; kpi: ImpactKpi }) {
  const t = useTranslations("corp.impact");
  const num = useSigned();
  const s = scaleKpi(kpi.value, kpi.unit);
  const unit =
    kpi.unit === "min"
      ? t("unit.min")
      : kpi.unit === "events"
        ? t(kpi.value === 1 ? "unit.event" : "unit.events")
        : kpi.unit.startsWith("g")
          ? `${s.unit} CO₂`
          : s.unit;
  const signed = k === "net_saved_wh" || k === "avoided_co2_g";
  const color = signed && kpi.value < 0 ? "text-red-ink" : signed && kpi.value > 0 ? "text-brand" : "text-ink";

  return (
    <Card pad={false} className="flex min-w-0 flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-small font-semibold text-ink-2">{t(`kpi.${k}`)}</p>
        <QualityBadge q={kpi.quality} />
      </div>
      <p className="mt-3 flex flex-wrap items-baseline gap-x-1.5">
        <span className={cx("text-[2.25rem] leading-none font-bold tracking-[-0.02em] tabular-nums", color)}>
          {num(s.value, s.digits)}
        </span>
        <span className="text-body font-semibold text-ink-3">{unit}</span>
      </p>
      {k === "conflicts_resolved" && kpi.waiting ? (
        <p className="mt-2 text-caption font-semibold text-amber-ink">{t("waiting", { n: kpi.waiting })}</p>
      ) : null}
      <div className="mt-auto pt-4 text-caption text-ink-3">
        <p>{t("sourceLine", { source: t(`source.${kpi.source}`) })}</p>
        <p>{t("fieldLine", { quality: t(`quality.${FIELD_QUALITY[k]}`) })}</p>
      </div>
    </Card>
  );
}

// --- listen -> identify -> recommend -> measure ----------------------------------------------------

function Flow({ data }: { data: Impact }) {
  const t = useTranslations("corp.impact.flow");
  const fmt = useFmt();
  const scaled = useScaled();
  const f = data.flow;
  const stages = [
    {
      key: "listen",
      icon: Ear,
      lines: [t("listen.a", { n: f.stations }), t("listen.b", { h: fmt.number(f.station_hours) }), t("listen.c", { n: f.detections })],
      note: t("listen.detector"),
    },
    {
      key: "identify",
      icon: ScanSearch,
      lines: [t("identify.a", { n: f.equipment }), t("identify.b", { n: f.wildlife }), t("identify.c", { n: f.conflicts })],
      note: t("identify.machine"),
    },
    {
      key: "recommend",
      icon: UserCheck,
      lines: [t("recommend.a", { n: f.approved }), t("recommend.b", { n: f.waiting_approval })],
    },
    {
      key: "measure",
      icon: Gauge,
      lines: [
        t("measure.a", { n: f.verified }),
        t("measure.b", { value: scaled(energy(data.kpis.net_saved_wh.value)) }),
        t("measure.c", { n: data.kpis.conflicts_resolved.value }),
      ],
    },
  ] as const;

  return (
    <Card className="mt-8" title={t("title")} subtitle={t("lead")}>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map(({ key, icon: Icon, lines, ...rest }, i) => (
          <li key={key} className="clay-in relative flex min-w-0 flex-col rounded-control bg-brand-faint p-4">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                <Icon className="size-4.5" aria-hidden />
              </span>
              <h3 className="text-body font-bold text-ink">
                {i + 1}. {t(`${key}.name`)}
              </h3>
            </div>
            <p className="mt-2 text-caption text-ink-3">{t(`${key}.steps`)}</p>
            <ul className="mt-3 flex flex-col gap-1 text-small font-semibold text-ink">
              {lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            {"note" in rest ? <p className="mt-3 text-caption text-ink-2">{rest.note}</p> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}

// --- formula with the live numbers -----------------------------------------------------------------

function Formula({ regions }: { regions: ImpactRegion[] }) {
  const t = useTranslations("corp.impact.formula");
  const region = useCode("regionName");
  const fmt = useFmt();
  const scaled = useScaled();
  const num = useSigned();
  const kwh = (wh: number) => `${num(wh / 1000, 1)} kWh`;

  return (
    <Card title={t("title")}>
      <div className="clay-in flex flex-col gap-1 rounded-control bg-brand-faint px-4 py-3 text-body font-semibold text-ink">
        <p>
          E<sub>net</sub> = E<sub>baseline</sub> − E<sub>after</sub> − E<sub>monitoring</sub>
        </p>
        <p>
          CO₂ = E<sub>net</sub> (kWh) × EF<sub>grid</sub>
        </p>
      </div>
      <div className="mt-4 flex flex-col gap-4">
        {regions.map((r) => {
          const m = r.monitoring;
          const gas = r.factor.gas === "CO2eq" ? "CO₂e" : "CO₂";
          return (
            <div key={r.code} className="min-w-0">
              <h3 className="text-small font-bold text-ink">{region(r.code)}</h3>
              <p className="mt-1 text-small wrap-break-word text-ink tabular-nums">
                {kwh(r.baseline_wh)} − {kwh(r.after_wh)} − {kwh(r.monitoring_wh)} ={" "}
                <b className={r.net_wh < 0 ? "text-red-ink" : "text-brand"}>{kwh(r.net_wh)}</b>
              </p>
              <p className="text-small wrap-break-word text-ink tabular-nums">
                {kwh(r.net_wh)} × {fmt.number(r.factor.kg_co2_per_kwh, 4)} kg {gas}/kWh ={" "}
                <b className={r.co2_g < 0 ? "text-red-ink" : "text-brand"}>{scaled(mass(r.co2_g), ` ${gas}`)}</b>
              </p>
              <p className="mt-1 text-caption text-ink-3">
                {t("monitoringCalc", {
                  stations: m.stations,
                  w: fmt.number(m.station_w, 1),
                  projects: m.projects,
                  s: fmt.number(m.server_share_w, 1),
                  h: fmt.number(m.hours),
                })}
              </p>
              {r.net_wh < 0 ? (
                <Notice tone="amber" className="mt-2">
                  {t("negative")}
                </Notice>
              ) : null}
            </div>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-col gap-1 border-t border-line pt-3 text-caption text-ink-2">
        <li>{t("baseline")}</li>
        <li>{t("after")}</li>
        <li>{t("monitoring")}</li>
        <li className="text-ink-3">{t("conservative")}</li>
      </ul>
    </Card>
  );
}

// --- the operation log -----------------------------------------------------------------------------

function Actions({ actions }: { actions: ImpactAction[] }) {
  const t = useTranslations("corp.impact.actions");
  const fmt = useFmt();
  const scaled = useScaled();

  return (
    <Card title={t("title")} subtitle={t("subtitle")}>
      {actions.length === 0 ? <Empty>{t("none")}</Empty> : null}
      <ol className="divide-y divide-line">
        {actions.map((a) => (
          <li key={a.code} className="grid grid-cols-1 gap-3 py-4 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <p className="text-caption text-ink-3">{fmt.dateTime(a.heard_at)}</p>
              <p className="text-body font-semibold text-ink">
                {t("line", { equipment: t(`equipment.${a.equipment}`), trigger: t(`trigger.${a.trigger}`) })}
              </p>
              <p className="text-caption text-ink-3">
                {t("meta", { project: a.project_name, station: a.station_id ?? "—", code: a.code })}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {a.state === "waiting_approval" ? (
                  <Badge tone="amber">{t("waitingApproval")}</Badge>
                ) : a.state === "waiting_meter" ? (
                  <Badge tone="blue">{t("waitingMeter", { name: a.approved_by ?? "—" })}</Badge>
                ) : (
                  <span className="text-small text-ink-2">
                    {t("approved", { action: t(`action.${a.action}`), name: a.approved_by ?? "—" })}
                  </span>
                )}
                {a.conflict === "resolved" ? (
                  <Badge tone="green">{t("conflict.resolved", { name: a.resolved_by ?? "—" })}</Badge>
                ) : a.conflict === "waiting" ? (
                  <Badge tone="amber">{t("conflict.waiting")}</Badge>
                ) : null}
              </div>
            </div>
            {a.saved_wh != null ? (
              <div className="min-w-0 sm:text-right">
                <p className="text-h2 font-bold text-brand tabular-nums">{t("saved", { value: scaled(energy(a.saved_wh)) })}</p>
                <p className="text-caption text-ink-3 tabular-nums">
                  {t("meter", { before: scaled(energy(a.baseline_wh ?? 0)), after: scaled(energy(a.after_wh ?? 0)) })}
                </p>
                {a.runtime_avoided_min != null ? (
                  <p className="text-caption text-ink-3">{t("runtime", { n: fmt.number(a.runtime_avoided_min) })}</p>
                ) : null}
                {a.co2_g != null ? (
                  <p className="text-caption text-ink-3">{t("co2", { value: scaled(mass(a.co2_g)) })}</p>
                ) : null}
                <div className="mt-1.5 flex justify-start sm:justify-end">
                  <QualityBadge q={a.meter_quality} />
                </div>
              </div>
            ) : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}

// --- grid factors and the meaning of the labels ----------------------------------------------------

function Factors({ regions }: { regions: ImpactRegion[] }) {
  const t = useTranslations("corp.impact.factor");
  const region = useCode("regionName");
  const fmt = useFmt();

  return (
    <Card title={t("title")} subtitle={t("lead")}>
      {regions.length === 0 ? <Empty>—</Empty> : null}
      <div className="flex flex-col divide-y divide-line">
        {regions.map(({ code, factor: f }) => (
          <div key={code} className="py-3 first:pt-0 last:pb-0">
            <p className="text-small font-semibold text-ink-2">{region(code)}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className="text-display font-bold text-ink tabular-nums">{fmt.number(f.kg_co2_per_kwh, 4)}</span>
              <span className="text-small font-semibold text-ink-3">kg {f.gas === "CO2eq" ? "CO₂e" : "CO₂"}/kWh</span>
            </p>
            <p className="mt-1 text-small text-ink">{t(`grid.${f.grid}`, { year: f.year })}</p>
            <p className="text-caption text-ink-2">{t(`issuer.${f.issuer}`, { document: f.document ?? "" })}</p>
            <p className="text-caption text-ink-3">{t("issued", { date: fmt.dateLong(f.issued) })}</p>
            <p className="mt-1.5 text-caption text-ink-3">{t(`note.${f.grid}`)}</p>
            <a
              href={f.url}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline"
            >
              {t("source")} <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Legend() {
  const t = useTranslations("corp.impact.legend");
  return (
    <Card title={t("title")}>
      <ul className="flex flex-col gap-2.5">
        {(["measured", "estimated", "simulated"] as const).map((q) => (
          <li key={q} className="flex items-start gap-3">
            <QualityBadge q={q} />
            <span className="text-small text-ink-2">{t(q)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-small text-ink-2">{t("rule")}</p>
      <Notice className="mt-3">{t("score")}</Notice>
    </Card>
  );
}
