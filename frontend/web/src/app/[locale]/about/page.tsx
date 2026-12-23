"use client";

import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  CalendarRange,
  Check,
  ChartColumn,
  ClipboardCheck,
  Clock,
  Cpu,
  Database,
  Funnel,
  Laptop,
  Lock,
  Map as MapIcon,
  MessageSquareWarning,
  Radio,
  Scale,
  ShieldCheck,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, type ReactNode } from "react";
import { LangSwitch, Logo } from "@/components/domain";
import { buttonClass, cx } from "@/components/ui";
import { Link } from "@/i18n/navigation";

/**
 * Public landing page (P0-27), laid out like the SynapseOne home page: hero, numbered features,
 * the build process before and after launch, today vs with EcoListen, roadmap, status, data, run.
 * Every figure comes from docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md and is marked measured or planned.
 */
const FEATURES: [string, LucideIcon][] = [
  ["map", MapIcon],
  ["report", MessageSquareWarning],
  ["listen", AudioLines],
  ["confirm", UserCheck],
  ["decide", Scale],
  ["protect", ShieldCheck],
];
const BEFORE: [string, LucideIcon][] = [
  ["data", Database],
  ["models", Cpu],
  ["rank", ChartColumn],
  ["demo", Laptop],
];
// Chips name the tools and standards each step uses (proper names, not translated).
const AFTER: [string, LucideIcon, string[]][] = [
  ["place", Radio, ["Trà Tập", "Nam Trà My", "WAV · FLAC", "GUANO"]],
  ["listen", Funnel, ["ResNet18", "ONNX", "16 kHz", "noise dB"]],
  ["confirm", ClipboardCheck, ["SHA-256 log", "CAP 1.2"]],
  ["plan", CalendarRange, ["SMAA", "0.1° · 72 h", "Darwin Core", "GBIF"]],
];
const STAGES = ["plan", "survey", "build", "operate"] as const;
const PHASES = ["p0", "p1", "p2", "p3"] as const;
const SOURCES = [
  "Plan 417/KH-UBND (Da Nang, public)",
  "ESA WorldCover 2021 · CC BY 4.0",
  "HDX commune boundaries · CC BY 3.0 IGO",
  "OpenStreetMap · ODbL",
  "Global Energy Monitor · CC BY 4.0",
  "Chư Mom Ray gunshots, Đakrông gibbons · CC BY 4.0",
];
const STANDARDS = ["GeoJSON", "ISO 8601", "OpenAPI 3.1", "ONNX + model card", "GUANO", "Darwin Core", "CAP 1.2", "Croissant"];
const STEPS = ["record", "listen", "merge", "review", "alert", "field_check", "close"] as const;

const H2 = "text-[28px] leading-tight font-bold tracking-tight text-balance text-ink";
const LEAD = "mt-3 max-w-2xl text-body leading-relaxed text-ink-2";
const CHIP = "inline-flex items-center rounded-md border border-line bg-page px-2 py-0.5 font-mono text-[11px] text-ink-2";
const TILE = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3f9a69] to-brand-dark text-white shadow-md";

export default function LandingPage() {
  const t = useTranslations("landing");
  return (
    <div className="min-h-screen bg-page text-ink">
      <Header />
      <main className="mx-auto max-w-6xl px-4 pt-12 pb-20 sm:pt-16">
        <Hero />

        <Section id="features" title={t("features.title")}>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([k, Icon], i) => (
              <li
                key={k}
                className="group relative min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-7 transition duration-200 hover:-translate-y-1 hover:border-leaf-strong hover:shadow-float"
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-2 right-5 font-mono text-6xl font-bold text-brand-soft select-none group-hover:text-leaf"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={cx(TILE, "relative size-12")}>
                  <Icon className="size-6" strokeWidth={1.75} aria-hidden />
                </span>
                <h3 className="relative mt-6 text-lg font-semibold text-balance">{t(`features.items.${k}.title`)}</h3>
                <p className="relative mt-2 text-small leading-relaxed text-ink-2">{t(`features.items.${k}.text`)}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="process" title={t("process.title")} lead={t("process.lead")}>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <Track
              title={t("process.before.title")}
              status={t("process.before.status")}
              tone="done"
              source={t("process.before.source")}
              items={BEFORE.map(([k, Icon]) => ({
                key: k,
                icon: Icon,
                title: t(`process.before.items.${k}.title`),
                text: t(`process.before.items.${k}.text`),
                extra: <p className="mt-3 rounded-control bg-brand-faint px-3 py-2 font-mono text-[12px] leading-relaxed text-brand">{t(`process.before.items.${k}.metric`)}</p>,
              }))}
            />
            <Track
              title={t("process.after.title")}
              status={t("process.after.status")}
              tone="plan"
              source={t("process.after.source")}
              items={AFTER.map(([k, Icon, chips]) => ({
                key: k,
                icon: Icon,
                title: t(`process.after.items.${k}.title`),
                text: t(`process.after.items.${k}.text`),
                extra: (
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {chips.map((c) => (
                      <li key={c} className={CHIP}>
                        {c}
                      </li>
                    ))}
                  </ul>
                ),
              }))}
            />
          </div>
        </Section>

        <Section id="compare" title={t("compare.title")} lead={t("compare.lead")}>
          <div className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
            <div className="hidden grid-cols-[180px_1fr_1fr] border-b border-line bg-page text-small font-semibold md:grid">
              <span className="px-5 py-3" />
              <span className="px-5 py-3 text-ink-3">{t("compare.today")}</span>
              <span className="px-5 py-3 text-brand">{t("compare.with")}</span>
            </div>
            {STAGES.map((k, i) => (
              <div key={k} className={cx("grid gap-3 p-5 md:grid-cols-[180px_1fr_1fr] md:gap-0 md:p-0", i > 0 && "border-t border-line")}>
                <p className="flex items-center gap-2 font-semibold md:px-5 md:py-4">
                  <span className="font-mono text-caption text-ink-3">{String(i + 1).padStart(2, "0")}</span>
                  {t(`compare.stages.${k}.name`)}
                </p>
                <p className="text-small leading-relaxed text-ink-2 md:px-5 md:py-4">
                  <span className="mb-1 block text-caption font-semibold text-ink-3 md:hidden">{t("compare.today")}</span>
                  {t(`compare.stages.${k}.before`)}
                </p>
                <p className="rounded-control bg-brand-faint px-3 py-2 text-small leading-relaxed text-ink md:rounded-none md:px-5 md:py-4">
                  <span className="mb-1 block text-caption font-semibold text-brand md:hidden">{t("compare.with")}</span>
                  {t(`compare.stages.${k}.after`)}
                </p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="roadmap" title={t("roadmap.title")} lead={t("roadmap.lead")}>
          <ol className="mt-8 grid gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-4 xl:gap-10">
            {PHASES.map((k, i) => (
              <li key={k} className="relative min-w-0">
                <div className={cx("flex h-full flex-col rounded-2xl border bg-surface p-5", i === 0 ? "border-brand shadow-float" : "border-line")}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{t(`roadmap.phases.${k}.name`)}</span>
                    {i === 0 ? <span className="rounded-full bg-brand px-2 py-0.5 text-caption font-semibold text-white">{t("roadmap.now")}</span> : null}
                  </div>
                  <p className="mt-3 text-small leading-relaxed text-ink-2">{t(`roadmap.phases.${k}.scope`)}</p>
                  <p className="mt-auto pt-4 text-caption text-ink-3">
                    <span className="font-semibold text-ink-2">{t("roadmap.next")}: </span>
                    {t(`roadmap.phases.${k}.sign`)}
                  </p>
                </div>
                {i < PHASES.length - 1 ? <Arrow /> : null}
              </li>
            ))}
          </ol>
        </Section>

        <Section id="status" title={t("status.title")}>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <StatusList title={t("status.runs")} icon={<Check className="size-4" aria-hidden />} tone="green">
              {(["a", "b", "c", "d"] as const).map((k) => t(`status.runsItems.${k}`))}
            </StatusList>
            <StatusList title={t("status.design")} icon={<Clock className="size-4" aria-hidden />} tone="amber">
              {(["a", "b", "c", "d"] as const).map((k) => t(`status.designItems.${k}`))}
            </StatusList>
          </div>
        </Section>

        <Section id="data" title={t("data.title")} lead={t("data.lead")}>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="text-small font-semibold text-ink-3">{t("data.sources")}</h3>
              <ul className="mt-3 flex flex-col gap-2 text-small">
                {SOURCES.map((s) => (
                  <li key={s} className="flex gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-line bg-surface p-6">
              <h3 className="text-small font-semibold text-ink-3">{t("data.standards")}</h3>
              <ul className="mt-3 flex flex-wrap gap-2">
                {STANDARDS.map((s) => (
                  <li key={s} className={CHIP}>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        <section className="mt-24 grid gap-8 lg:grid-cols-[1fr_1.6fr] lg:items-center">
          <div className="min-w-0">
            <h2 className={H2}>{t("run.title")}</h2>
            <p className={LEAD}>{t("run.lead")}</p>
          </div>
          <Terminal
            title="~/ecolisten"
            code={[
              "cp .env.example .env",
              "wsl docker compose --profile web up -d --build",
              t("run.comment"),
              "wsl docker compose run --rm api python -m ecolisten_api.seed",
              "open http://localhost:3000",
            ]}
          />
        </section>
      </main>
      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-caption text-ink-3">
          <Logo />
          <span>{t("footer")}</span>
        </div>
      </footer>
    </div>
  );
}

function Header() {
  const t = useTranslations("landing");
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <a href="#top" aria-label="EcoListen">
          <Logo />
        </a>
        <nav className="hidden items-center gap-1 lg:flex">
          {(["features", "process", "compare", "roadmap", "data"] as const).map((k) => (
            <a key={k} href={`#${k}`} className="rounded-control px-3 py-2 text-small font-semibold text-ink-2 hover:bg-moss hover:text-ink">
              {t(`nav.${k}`)}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <Suspense>
            <LangSwitch />
          </Suspense>
          <span className="hidden sm:contents">
            <Link href="/" className={buttonClass("primary", "sm")}>
              {t("hero.map")}
            </Link>
          </span>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  const t = useTranslations("landing");
  return (
    <section id="top" className="grid scroll-mt-24 items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
      <div className="min-w-0">
        <p className="font-mono text-caption text-ink-3">{t("eyebrow")}</p>
        <h1 className="mt-4 text-4xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl">
          {t.rich("hero.title", { hl: (c) => <span className="text-brand">{c}</span> })}
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">{t("hero.lead")}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link href="/" className={buttonClass("primary", "lg")}>
            <MapIcon className="size-4" aria-hidden /> {t("hero.map")}
          </Link>
          <Link href="/report" className={buttonClass("secondary", "lg")}>
            <MessageSquareWarning className="size-4" aria-hidden /> {t("hero.report")}
          </Link>
        </div>
        <Link href="/signin" className="mt-4 inline-flex items-center gap-1 text-small font-semibold text-brand hover:underline">
          <Lock className="size-3.5" aria-hidden /> {t("hero.signIn")}
        </Link>
      </div>
      <EventCard />
    </section>
  );
}

/** Illustration of one event waiting at step 4, labelled as simulated. */
function EventCard() {
  const t = useTranslations("landing.hero.card");
  const te = useTranslations("event");
  // a fixed, made-up spectrogram: quiet background, one loud broadband burst
  const bars = Array.from({ length: 64 }, (_, i) => (i === 25 || i === 26 ? 1 : i === 27 ? 0.7 : i === 33 ? 0.35 : 0.12 + 0.08 * Math.abs(Math.sin(i * 1.7))));
  return (
    <div className="min-w-0 rounded-2xl border border-line bg-surface p-5 shadow-float">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-purple-soft px-2.5 py-0.5 text-caption font-semibold text-purple">{t("badge")}</span>
        <span className="rounded-full bg-amber-soft px-2.5 py-0.5 text-caption font-semibold text-amber-ink">
          {te("stepOf", { n: 4, name: te("steps.review") })}
        </span>
      </div>
      <p className="mt-3 font-semibold">{t("title")}</p>
      <p className="text-caption text-ink-3">{t("meta")}</p>
      <div className="mt-3 flex h-24 items-end gap-[3px] overflow-hidden rounded-tile bg-[#142e2b] p-2" aria-hidden>
        {bars.map((v, i) => (
          <span key={i} className="flex-1 rounded-sm bg-gradient-to-t from-brand to-[#f4f2c4]" style={{ height: `${Math.round(v * 100)}%`, opacity: 0.35 + v * 0.65 }} />
        ))}
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5">
        {STEPS.map((k, i) => (
          <li key={k} className="min-w-0 text-center">
            <span
              className={cx(
                "mx-auto flex size-7 items-center justify-center rounded-full text-caption font-semibold",
                i < 3 ? "bg-brand text-white" : i === 3 ? "bg-amber text-white" : "bg-moss text-ink-3",
              )}
            >
              {i < 3 ? <Check className="size-3.5" aria-hidden /> : i + 1}
            </span>
            <span className="mt-1 block text-[10px] leading-tight text-ink-3">{te(`steps.${k}`)}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-control bg-brand-faint px-3 py-2 text-caption text-brand">{t("note")}</p>
    </div>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-24 scroll-mt-24">
      <h2 className={H2}>{title}</h2>
      {lead ? <p className={LEAD}>{lead}</p> : null}
      {children}
    </section>
  );
}

type Item = { key: string; icon: LucideIcon; title: string; text: string; extra: ReactNode };

function Track({ title, status, tone, source, items }: { title: string; status: string; tone: "done" | "plan"; source: string; items: Item[] }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-h2 font-bold">{title}</h3>
        <span className={cx("rounded-full px-2.5 py-0.5 text-caption font-semibold", tone === "done" ? "bg-brand-soft text-brand" : "bg-amber-soft text-amber-ink")}>
          {status}
        </span>
      </div>
      <ol className="mt-5 flex flex-col">
        {items.map(({ key, icon: Icon, title: name, text, extra }, i) => (
          <li key={key} className="relative flex gap-4 pb-6 last:pb-0">
            {i < items.length - 1 ? <span aria-hidden className="absolute top-12 bottom-1 left-[21px] w-0.5 bg-line" /> : null}
            <span className={TILE}>
              <Icon className="size-5" strokeWidth={1.75} aria-hidden />
            </span>
            <div className="min-w-0">
              <span className="block font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
              <span className="block font-semibold leading-tight">{name}</span>
              <p className="mt-2 text-small leading-relaxed text-ink-2">{text}</p>
              {extra}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-5 text-caption text-ink-3">{source}</p>
    </div>
  );
}

function StatusList({ title, icon, tone, children }: { title: string; icon: ReactNode; tone: "green" | "amber"; children: string[] }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <h3 className={cx("flex items-center gap-2 font-semibold", tone === "green" ? "text-brand" : "text-amber-ink")}>
        <span className={cx("inline-flex size-6 items-center justify-center rounded-full", tone === "green" ? "bg-brand-soft" : "bg-amber-soft")}>{icon}</span>
        {title}
      </h3>
      <ul className="mt-4 flex flex-col gap-2.5 text-small text-ink-2">
        {children.map((s) => (
          <li key={s} className="flex gap-2">
            <span className={cx("mt-1.5 size-1.5 shrink-0 rounded-full", tone === "green" ? "bg-brand" : "bg-amber")} aria-hidden />
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Arrow() {
  return (
    <>
      <span className="flex justify-center py-1 text-ink-3 md:hidden" aria-hidden>
        <ArrowDown className="size-4" />
      </span>
      <span
        aria-hidden
        className="absolute top-1/2 -right-8 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-brand xl:flex"
      >
        <ArrowRight className="size-3.5" />
      </span>
    </>
  );
}

function Terminal({ title, code }: { title: string; code: string[] }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-[#24433a] bg-[#0f1f1b] shadow-float">
      <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-[#d2574a]" />
        <span className="size-2.5 rounded-full bg-[#d08a3c]" />
        <span className="size-2.5 rounded-full bg-[#3f9a69]" />
        <span className="ml-2 font-mono text-[11px] text-white/60">{title}</span>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#d8efe0]">
        {code.map((line) => (
          <div key={line} className={line.startsWith("#") ? "text-white/45" : undefined}>
            {line.startsWith("#") ? line : `$ ${line}`}
          </div>
        ))}
      </pre>
    </div>
  );
}
