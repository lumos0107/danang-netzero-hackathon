"use client";

import { ArrowRight, Ear, ExternalLink, Gauge, Map as MapIcon, ScanSearch, UserCheck, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, useState, type ReactNode } from "react";
import { LangSwitch, Logo, useCode } from "@/components/domain";
import { Badge, buttonClass, cx, SampleBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { AI_EXPERIMENT, falseAlarms, pctFewer, QUALITY_TONE } from "@/lib/impact";
import { EVENT, GRID, type GridRegion, type Machine, MACHINES, monthly } from "@/lib/netzero";
import { useFmt } from "@/lib/time";
import type { Quality } from "@/lib/types";

/**
 * P0-71..73: the public net-zero page, in the order of the closing line: listen (the measured
 * experiment), act (a calculator a visitor drives), measure (one sample switch-off, start to finish).
 * Every number says whether it is measured, estimated or made up.
 */
const H2 = "text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-bold tracking-[-0.03em] text-balance";
// the emphasis hue (passed the dataviz palette check on white) and the context gray of the threshold
const MODEL = "#1f7a4f";
const THRESHOLD = "#a9b5ae";
const SOURCES = [
  { href: AI_EXPERIMENT.dataset, label: "Chư Mom Ray gunshots · Zenodo · CC BY 4.0" },
  {
    href: "https://luatvietnam.vn/dien-luc/cong-van-11232-bnnmt-bdkh-2026-cong-bo-ket-qua-tinh-toan-he-so-phat-thai-luoi-dien-viet-nam-451912-d6.html",
    label: "Vietnam grid factor 2024 · 11232/BNNMT-BĐKH",
  },
  { href: "https://www.newstree.kr/newsView/ntr202512180012", label: "Korea grid factor 2023 · MCEE" },
];

export default function NetZeroPage() {
  const t = useTranslations("netzero");
  return (
    <div className="min-h-screen text-ink">
      <TopBar />
      <main>
        <section id="top" className="mx-auto max-w-6xl scroll-mt-24 px-4 pt-14 pb-10 sm:pt-20">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1 className="mt-5 max-w-3xl text-[clamp(2.5rem,4.6vw,3.5rem)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
            {t("title")}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">{t("lead")}</p>
          <QualityKey className="mt-6" />
        </section>
        <Evidence />
        <Calculator />
        <EventWalk />
        <footer className="mx-auto max-w-6xl px-4 pt-6 pb-16">
          <p className="max-w-2xl text-small text-ink-2">{t("score")}</p>
          <h2 className="mt-6 text-caption font-bold tracking-[0.12em] text-ink-3 uppercase">{t("sources")}</h2>
          <ul className="mt-2 flex flex-col gap-1.5 text-small">
            {SOURCES.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand hover:underline">
                  {s.label} <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </footer>
      </main>
    </div>
  );
}

function TopBar() {
  const t = useTranslations("netzero");
  const tl = useTranslations("landing.hero");
  return (
    <header className="glass sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        <Link href="/about" aria-label={t("about")}>
          <Logo />
        </Link>
        <div className="ml-auto flex items-center gap-3">
          <Suspense>
            <LangSwitch />
          </Suspense>
          <span className="hidden sm:contents">
            <Link href="/" className={buttonClass("primary", "sm")}>
              <MapIcon className="size-4" aria-hidden /> {tl("map")}
            </Link>
          </span>
        </div>
      </div>
    </header>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 text-caption font-bold tracking-[0.12em] text-brand uppercase">
      <span aria-hidden className="inline-flex h-3 shrink-0 items-end gap-[2px]">
        {["h-[55%]", "h-full", "h-[70%]"].map((h) => (
          <span key={h} className={cx("w-[3px] rounded-full bg-current", h)} />
        ))}
      </span>
      {children}
    </p>
  );
}

/** One chapter: label and heading on the left, the lead on the right from lg, then the content. */
function Chapter({ id, eyebrow, title, lead, sand, children }: { id: string; eyebrow: string; title: string; lead?: string; sand?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={cx("scroll-mt-16 py-16 sm:py-24", sand && "bg-sand")}>
      <div className="mx-auto max-w-6xl px-4">
        <div className={cx("grid grid-cols-1 gap-4", lead && "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow>{eyebrow}</Eyebrow>
            <h2 className={cx(H2, "mt-4")}>{title}</h2>
          </div>
          {lead ? <p className="max-w-xl text-lg leading-relaxed text-ink-2">{lead}</p> : null}
        </div>
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

function QualityBadge({ q }: { q: Quality }) {
  const tq = useTranslations("corp.impact.quality");
  return <Badge tone={QUALITY_TONE[q]}>{tq(q)}</Badge>;
}

function QualityKey({ className }: { className?: string }) {
  const tg = useTranslations("corp.impact.legend");
  return (
    <ul className={cx("flex flex-wrap gap-x-5 gap-y-2 text-small text-ink-2", className)}>
      {(["measured", "estimated", "simulated"] as const).map((q) => (
        <li key={q} className="flex items-center gap-2">
          <QualityBadge q={q} />
          {tg(q)}
        </li>
      ))}
    </ul>
  );
}

// --- 1 · listen: the measured experiment --------------------------------------------------------------

type Row = { key: "alerts" | "false" | "found"; threshold: number; model: number };

function Evidence() {
  const t = useTranslations("netzero");
  const fmt = useFmt();
  const { threshold, model, samples, gunshots } = AI_EXPERIMENT;
  const rows: Row[] = [
    { key: "alerts", threshold: threshold.alerts, model: model.alerts },
    { key: "false", threshold: falseAlarms(threshold), model: falseAlarms(model) },
    { key: "found", threshold: threshold.found, model: model.found },
  ];
  const max = Math.max(...rows.map((r) => Math.max(r.threshold, r.model)));
  const [hover, setHover] = useState<string | null>(null);
  const series = [
    { id: "threshold", color: THRESHOLD, name: t("evidence.threshold") },
    { id: "model", color: MODEL, name: t("evidence.model") },
  ] as const;
  const label = (r: Row) => (r.key === "found" ? t("evidence.found", { g: gunshots }) : r.key === "alerts" ? t("evidence.alerts") : t("evidence.false"));

  return (
    <Chapter id="listen" eyebrow={t("evidence.eyebrow")} title={t("evidence.title")} lead={t("evidence.lead", { n: samples, g: gunshots })}>
      <div className="clay rounded-card border border-white/80 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ul className="flex flex-wrap gap-x-5 gap-y-1.5 text-small text-ink-2">
            {series.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span aria-hidden className="size-3 rounded-[3px]" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
          <QualityBadge q="measured" />
        </div>
        <ul className="mt-6 flex flex-col gap-6">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_minmax(0,7rem)] sm:items-center sm:gap-4">
              <p className="text-small font-semibold text-ink">{label(r)}</p>
              <div className="flex min-w-0 flex-col gap-[2px]">
                {series.map((s) => {
                  const v = r[s.id];
                  const id = `${r.key}-${s.id}`;
                  return (
                    <div key={s.id} className="relative flex h-6 items-center gap-2" onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)}>
                      <span
                        className="h-full min-w-[3px] rounded-r-[4px]"
                        style={{ width: `${(v / max) * 85}%`, background: s.color }}
                        aria-label={`${s.name}: ${v}`}
                      />
                      <span className="text-small font-semibold text-ink tabular-nums">{fmt.number(v)}</span>
                      {hover === id ? (
                        <span role="tooltip" className="absolute -top-9 left-0 z-10 rounded-control bg-ink px-2.5 py-1 text-caption whitespace-nowrap text-white shadow-float">
                          {s.name} · {label(r)}: {fmt.number(v)}
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <p className="text-small font-semibold text-brand tabular-nums sm:text-right">
                {r.key === "found"
                  ? `${r.threshold}/${gunshots} → ${r.model}/${gunshots}`
                  : t("evidence.fewer", { pct: `${fmt.number(pctFewer(r.threshold, r.model), 2)}%` })}
              </p>
            </li>
          ))}
        </ul>
        <details className="mt-6 text-small">
          <summary className="cursor-pointer font-semibold text-ink-2">{t("evidence.table")}</summary>
          <table className="mt-3 w-full text-left tabular-nums">
            <thead className="text-ink-3">
              <tr>
                <th className="py-1 pr-3 font-semibold" />
                {series.map((s) => (
                  <th key={s.id} className="py-1 pr-3 font-semibold">
                    {s.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-line">
                  <td className="py-1.5 pr-3">{label(r)}</td>
                  <td className="py-1.5 pr-3">{r.threshold}</td>
                  <td className="py-1.5 pr-3">{r.model}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <a
          href={AI_EXPERIMENT.dataset}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1 text-caption font-semibold text-brand hover:underline"
        >
          {t("evidence.dataset")} <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </Chapter>
  );
}

// --- 2 · act: the calculator ---------------------------------------------------------------------------

function Calculator() {
  const t = useTranslations("netzero");
  const te = useTranslations("corp.impact.actions.equipment");
  const region = useCode("regionName");
  const fmt = useFmt();
  const [machine, setMachine] = useState<Machine>("air_compressor");
  const [times, setTimes] = useState(8);
  const [minutes, setMinutes] = useState(100);
  const [grid, setGrid] = useState<GridRegion>("da-nang");
  const kw = MACHINES[machine];
  const m = monthly({ kw, minutes, times, factor: GRID[grid] });
  const kwh = (v: number) => `${v < 0 ? "−" : ""}${fmt.number(Math.abs(v), 1)} kWh`;
  const kg = (v: number) => `${v < 0 ? "−" : ""}${fmt.number(Math.abs(v), 1)} kg`;
  const seg = (on: boolean) =>
    cx("rounded-control px-3 py-2 text-small font-semibold transition", on ? "bg-brand text-white" : "text-ink-2 hover:bg-white/70");

  return (
    <Chapter id="act" sand eyebrow={t("calc.eyebrow")} title={t("calc.title")} lead={t("calc.lead")}>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="clay flex min-w-0 flex-col gap-6 rounded-card border border-white/80 p-5 sm:p-7">
          <fieldset>
            <legend className="text-small font-semibold text-ink-2">{t("calc.machine")}</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(MACHINES) as Machine[]).map((k) => (
                <button key={k} type="button" aria-pressed={machine === k} onClick={() => setMachine(k)} className={seg(machine === k)}>
                  {te(k)} · {MACHINES[k]} kW
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-2 text-small font-semibold text-ink-2">
            {t("calc.times", { n: times })}
            <input type="range" min={1} max={30} value={times} onChange={(e) => setTimes(Number(e.target.value))} className="accent-brand" />
          </label>
          <label className="flex flex-col gap-2 text-small font-semibold text-ink-2">
            {t("calc.minutes", { n: minutes })}
            <input type="range" min={0} max={240} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="accent-brand" />
          </label>
          <fieldset>
            <legend className="text-small font-semibold text-ink-2">{t("calc.grid")}</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(Object.keys(GRID) as GridRegion[]).map((k) => (
                <button key={k} type="button" aria-pressed={grid === k} onClick={() => setGrid(k)} className={seg(grid === k)}>
                  {region(k)} · {fmt.number(GRID[k], 4)}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className="clay flex min-w-0 flex-col rounded-card border border-white/80 p-5 sm:p-7" aria-live="polite">
          <div className="flex justify-end">
            <QualityBadge q="estimated" />
          </div>
          <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-5">
            <Figure term={t("calc.saved")} value={kwh(m.savedKwh)} />
            <Figure term={t("calc.own")} value={kwh(-m.ownKwh)} />
            <Figure term={t("calc.net")} value={kwh(m.netKwh)} strong tone={m.netKwh < 0 ? "red" : "green"} />
            <Figure term={t("calc.co2")} value={`${kg(m.co2Kg)} CO₂`} strong tone={m.co2Kg < 0 ? "red" : "green"} />
          </dl>
          <p className="mt-6 rounded-control bg-brand-faint px-4 py-3 text-small wrap-break-word text-ink tabular-nums">
            {kw} kW × {minutes} min × {times} ÷ 60 − {fmt.number(m.ownKwh, 2)} kWh = <b>{kwh(m.netKwh)}</b>
            <br />
            {kwh(m.netKwh)} × {fmt.number(GRID[grid], 4)} = <b>{kg(m.co2Kg)} CO₂</b>
          </p>
          {m.netKwh < 0 ? <p className="mt-3 text-small font-semibold text-red-ink">{t("calc.negative")}</p> : null}
          <p className="mt-auto pt-5 text-caption text-ink-3">{t("calc.note")}</p>
        </div>
      </div>
    </Chapter>
  );
}

function Figure({ term, value, strong, tone }: { term: string; value: string; strong?: boolean; tone?: "green" | "red" }) {
  return (
    <div className="min-w-0">
      <dt className="text-caption font-semibold text-ink-3">{term}</dt>
      <dd
        className={cx(
          "mt-1 font-bold tracking-[-0.02em] tabular-nums",
          strong ? "text-[clamp(1.6rem,3vw,2.25rem)] leading-none" : "text-xl",
          tone === "red" ? "text-red-ink" : tone === "green" ? "text-brand" : "text-ink",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

// --- 3 · measure: one sample switch-off -----------------------------------------------------------------

const STEPS: ["listen" | "identify" | "recommend" | "measure", LucideIcon][] = [
  ["listen", Ear],
  ["identify", ScanSearch],
  ["recommend", UserCheck],
  ["measure", Gauge],
];

function EventWalk() {
  const t = useTranslations("netzero");
  const tf = useTranslations("corp.impact.flow");
  const te = useTranslations("corp.impact.actions.equipment");
  const fmt = useFmt();
  const saved = (EVENT.baselineWh - EVENT.afterWh) / 1000;
  const co2 = saved * GRID["da-nang"];
  const text = {
    listen: t("event.listen", { time: EVENT.heard, station: EVENT.station }),
    identify: t("event.identify", { machine: te(EVENT.equipment).toLowerCase() }),
    recommend: t("event.recommend", { name: EVENT.approvedBy, n: EVENT.approvedAfter }),
    measure: t("event.measure", {
      before: `${fmt.number(EVENT.baselineWh / 1000, 1)} kWh`,
      after: `${fmt.number(EVENT.afterWh / 1000, 1)} kWh`,
      n: EVENT.runtime,
      name: EVENT.resolvedBy,
    }),
  };

  return (
    <Chapter id="measure" eyebrow={t("event.eyebrow")} title={t("event.title")}>
      <div className="clay rounded-card border border-white/80 p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-caption text-ink-3">{EVENT.code}</span>
          <SampleBadge />
          <QualityBadge q="simulated" />
        </div>
        <ol className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {STEPS.map(([k, Icon], i) => (
            <li key={k} className="clay-in flex min-w-0 flex-col rounded-control bg-brand-faint p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-white">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <h3 className="text-body font-bold text-ink">
                  {i + 1}. {tf(`${k}.name`)}
                </h3>
              </div>
              <p className="mt-3 text-small text-ink-2">{text[k]}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
          <p className="text-[clamp(1.5rem,3vw,2.25rem)] leading-tight font-bold tracking-[-0.02em] text-brand tabular-nums">
            {t("event.result", { kwh: `${fmt.number(saved, 1)} kWh`, co2: `${fmt.number(co2, 1)} kg` })}
          </p>
          <Link href="/signin" className="inline-flex items-center gap-1 text-small font-semibold text-brand hover:underline">
            {t("event.open")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </Chapter>
  );
}
