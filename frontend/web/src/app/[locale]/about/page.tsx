"use client";

import {
  ArrowDown,
  ArrowRight,
  AudioLines,
  Check,
  Clock,
  Handshake,
  HardHat,
  Headphones,
  Leaf,
  Lock,
  Map as MapIcon,
  MessageSquareWarning,
  PawPrint,
  Radio,
  Rotate3d,
  Scale,
  ShieldCheck,
  UserCheck,
  X,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Children, Suspense, useState, type ReactNode } from "react";
import { LangSwitch, Logo } from "@/components/domain";
import { MapView, type Pin } from "@/components/map/MapView";
import { Species3D } from "@/components/species/Species3D";
import { Badge, buttonClass, cx } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { asset } from "@/lib/demo";
import { AI_EXPERIMENT, DIGITAL, falseAlarms, pctFewer, QUALITY_TONE } from "@/lib/impact";
import { EVENT } from "@/lib/netzero";
import { useFmt } from "@/lib/time";
import type { MapData, Quality } from "@/lib/types";

/**
 * Public landing page (P0-27), laid out like the SynapseOne home and about pages: hero, numbered
 * features, the rare animals the models listen for, today vs with EcoListen, roadmap, status, data,
 * the team, run. Every figure comes from docs/ECOLISTEN_SYSTEM_ARCHITECTURE.md and is marked measured
 * or planned.
 */
// P0-74: each feature names the role it serves (the role.* labels) and opens where that role starts.
type Role = "resident" | "ranger" | "developer";
const FEATURES: [string, LucideIcon, Role, string][] = [
  ["map", MapIcon, "resident", "/"],
  ["report", MessageSquareWarning, "resident", "/report"],
  ["listen", AudioLines, "ranger", "/signin"],
  ["confirm", UserCheck, "ranger", "/signin"],
  ["decide", Scale, "developer", "/signin"],
  ["protect", ShieldCheck, "resident", "/"],
];
// P0-52: one card per project stage, with the icon of what EcoListen adds there.
const STAGES: [string, LucideIcon][] = [
  ["plan", MapIcon],
  ["survey", Radio],
  ["build", HardHat],
  ["operate", ShieldCheck],
];
/**
 * P0-68: each animal turns as a ready-made low-poly model (Poly by Google, CC BY 3.0, via Poly
 * Pizza), kept as published in public/species/models. `recolor` maps a colour of the model's
 * palette to the real animal's on load, so the change is on record here and in the credit.
 */
type Model = { src: string; credit: string; url: string; recolor?: Record<string, string>; yaw?: number };
type Status = "CR" | "EN" | "NT" | "endemic";
type Animal = { key: string; sci: string; status: Status; model: Model };
type Heard = Animal & {
  image: string;
  kind: "spectrogram" | "photo";
  credit: string;
  url: string;
  f1: string;
  recall: string;
  sound: string | null;
};
type Guarded = Animal & { place: "saola" | "songThanh" };

/**
 * P0-53: rare animals with a measured model (architecture doc, "Models"), each picture with its
 * source and licence. Commons has no photo of N. annamensis, so the gibbon picture is the
 * spectrogram of a real song from the Zenodo dataset (data/audio/dataset/dakrong-gibbon-1.wav,
 * 500–2600 Hz, 12 s), drawn in the EcoListen greens. The dolphin is a Commons photo.
 */
const HEARD: Heard[] = [
  {
    key: "gibbon",
    sci: "Nomascus annamensis",
    status: "EN",
    model: {
      src: "/species/models/gibbon.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/2wRk-94IPnU",
      // an orange ape made a buff female yellow-cheeked gibbon, with a dark face and hands
      recolor: { "#8c4419": "#c9a66b", "#775345": "#a07c4c", "#f3b687": "#3d302a" },
      yaw: 0.7,
    },
    image: "/species/dakrong-gibbon-song.jpg",
    kind: "spectrogram",
    credit: "Clink et al. (2024) · CC BY 4.0",
    url: "https://doi.org/10.5281/zenodo.12706803",
    f1: "0.906",
    recall: "0.865",
    sound: "https://doi.org/10.5281/zenodo.12706803",
  },
  {
    key: "dolphin",
    sci: "Tursiops aduncus",
    status: "NT",
    model: {
      src: "/species/models/dolphin.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/6hMLIu8wZP8",
      yaw: 0.9,
    },
    image: "/species/tursiops-aduncus.jpg",
    kind: "photo",
    credit: "Aude Steiner · CC BY-SA 1.0",
    url: "https://commons.wikimedia.org/wiki/File:Tursiops_aduncus,_Port_River,_Adelaide,_Australia_-_2003.jpg",
    f1: "0.849",
    recall: "0.814",
    sound: null,
  },
];

/**
 * P0-68: four animals of the reserves next to planned plants in Da Nang ("Danang local research":
 * Sông Thanh by Sông Bung 4, the Sao La reserve by A Vương), status as it gives it. No model knows
 * their calls and Commons has no free photo of them, so they show the 3D illustration only.
 * The partridge has no IUCN category of its own (it is often lumped with A. chloropus).
 */
const GUARDED: Guarded[] = [
  {
    key: "saola",
    sci: "Pseudoryx nghetinhensis",
    status: "CR",
    place: "saola",
    model: {
      src: "/species/models/saola.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/dC2-G-IF8rz",
      // a black sable antelope made chocolate brown, with dark horns; the white face marks stay
      recolor: { "#1b1a1f": "#5b3d2b", "#0a0a0a": "#2c1f17", "#ae9c8e": "#3f3631" },
      yaw: 0.7,
    },
  },
  {
    key: "rabbit",
    sci: "Nesolagus timminsi",
    status: "EN",
    place: "saola",
    model: {
      src: "/species/models/rabbit.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/9OBTRVYUSmt",
      // buff grey with darker brown, as the striped rabbit; the stripes themselves are not in the model
      recolor: { "#c0ad9c": "#d8c6a6", "#a2886d": "#b99d75", "#715745": "#93785a" },
      yaw: 0.6,
    },
  },
  {
    key: "muntjac",
    sci: "Muntiacus vuquangensis",
    status: "CR",
    place: "songThanh",
    model: {
      src: "/species/models/muntjac.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/fUo4AIcd8XR",
      recolor: { "#8f6332": "#93512b", "#543219": "#5a2c17" },
      yaw: 0.6,
    },
  },
  {
    key: "partridge",
    sci: "Arborophila merlini",
    status: "endemic",
    place: "saola",
    model: {
      src: "/species/models/partridge.glb",
      credit: "Poly by Google · CC BY 3.0",
      url: "https://poly.pizza/m/3WonMe83zEX",
      // olive-brown back and an orange breast instead of the quail's blue-grey and red
      recolor: { "#8796b5": "#7d7150", "#883219": "#c4803f" },
      yaw: 0.6,
    },
  },
];
const TONE: Record<Status, string> = { CR: "text-red-ink", EN: "text-red-ink", NT: "text-amber-ink", endemic: "text-brand" };

/** P0-54: team #4 of the JNU–VKU CoLab, from the session reports. Add a photo under public/team/. */
const TEAM: { name: string; initials: string; org: "vku" | "jnu"; major: "se" | "ce" | "edu"; role: "web" | "ai"; photo?: string }[] = [
  { name: "Tran Thi Thuy Duong", initials: "TD", org: "vku", major: "se", role: "web" },
  { name: "Trinh Duong Giang", initials: "DG", org: "vku", major: "ce", role: "web" },
  { name: "Kang Seungjun", initials: "SJ", org: "jnu", major: "ce", role: "ai" },
  { name: "Ko Seunghyeon", initials: "SH", org: "jnu", major: "edu", role: "ai" },
];
// Official university logos; the CoLab and the hackathon have no published logo, so they get an icon.
const ORGS: { key: "vku" | "jnu" | "colab" | "hackathon"; logo?: string; icon?: LucideIcon }[] = [
  { key: "vku", logo: "/logos/vku.svg" },
  { key: "jnu", logo: "/logos/jnu.svg" },
  { key: "colab", icon: Handshake },
  { key: "hackathon", icon: Leaf },
];
const SECTIONS = ["features", "species", "compare", "roadmap", "team", "data"] as const;
// P0-56: where the code and the public demo live (the same repository the demo banner links to).
const CODE_URL = "https://github.com/lumos0107/danang-netzero-hackathon/tree/application";
const DEMO_URL = "https://thuyduong115.github.io/ecolisten/";
const PHASES = ["p0", "p1", "p2", "p3"] as const;
const SOURCES = [
  "Plan 417/KH-UBND (Da Nang, public)",
  "ESA WorldCover 2021 · CC BY 4.0",
  "HDX commune boundaries · CC BY 3.0 IGO",
  "OpenStreetMap · ODbL",
  "Global Energy Monitor · CC BY 4.0",
  "Chư Mom Ray gunshots, Đakrông gibbons · CC BY 4.0",
];

// P0-64: chapter headings grow with the window; -0.03em keeps Vietnamese tone marks clear of each other.
const H2 = "text-[clamp(2.25rem,4.2vw,3.5rem)] leading-[1.06] font-bold tracking-[-0.03em] text-balance";
const LEAD = "max-w-xl text-lg leading-relaxed";
const TILE = "inline-flex size-11 shrink-0 items-center justify-center rounded-tile bg-gradient-to-br from-[#3f9a69] to-brand-dark text-white shadow-raised";

export default function LandingPage() {
  const t = useTranslations("landing");
  const tr = useTranslations("role");
  return (
    <div className="min-h-screen text-ink">
      <Header />
      <main>
        <Hero />

        <Section id="features" eyebrow={t("nav.features")} title={t("features.title")}>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([k, Icon, role, href], i) => (
              <li
                key={k}
                className="clay group relative flex min-w-0 flex-col overflow-hidden rounded-card border border-white/80 p-7 transition duration-200 hover:-translate-y-1 hover:shadow-float has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-brand"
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
                {/* the whole card opens the page: the title link stretches over the card (the li is the
                    positioned box, so the h3 stays static), and its name is the title */}
                <h3 className="mt-6 text-lg font-semibold text-balance">
                  <Link href={href} className="outline-none after:absolute after:inset-0 after:z-10 after:content-['']">
                    {t(`features.items.${k}.title`)}
                  </Link>
                </h3>
                <p className="relative mt-2 text-small leading-relaxed text-ink-2">{t(`features.items.${k}.text`)}</p>
                <div className="relative mt-auto flex items-center justify-between gap-3 pt-5">
                  <span className="rounded-full border border-line bg-white/70 px-2.5 py-0.5 text-caption font-semibold text-ink-2">
                    {tr(role)}
                  </span>
                  <ArrowRight className="size-4 text-brand transition group-hover:translate-x-0.5" aria-hidden />
                </div>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="species" band="sage" eyebrow={t("nav.species")} title={t("species.title")} lead={t("species.lead")}>
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {HEARD.map((s) => (
              <SpeciesCard key={s.key} s={s} />
            ))}
          </ul>
          <h3 className="mt-14 text-xl font-semibold tracking-tight text-ink sm:mt-16">{t("species.more")}</h3>
          <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {GUARDED.map((a) => (
              <AnimalTile key={a.key} a={a} />
            ))}
          </ul>
        </Section>

        <Section id="compare" band="dark" eyebrow={t("nav.compare")} title={t("compare.title")}>
          <ol className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {STAGES.map(([k, Icon], i) => (
              <StageCard key={k} k={k} icon={Icon} i={i} />
            ))}
          </ol>
        </Section>

        <Section id="roadmap" eyebrow={t("nav.roadmap")} title={t("roadmap.title")} lead={t("roadmap.lead")}>
          <ol className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-5 xl:grid-cols-4 xl:gap-10">
            {PHASES.map((k, i) => (
              <li key={k} className="relative min-w-0">
                <div className={cx("clay flex h-full flex-col rounded-card p-5", i === 0 ? "border-2 border-brand" : "border border-white/80")}>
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

        <Section id="status" band="sage" eyebrow={t("status.eyebrow")} title={t("status.title")}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <StatusList title={t("status.runs")} icon={<Check className="size-4" aria-hidden />} tone="green">
              {(["a", "b", "c"] as const).map((k) => t(`status.runsItems.${k}`))}
            </StatusList>
            <StatusList title={t("status.design")} icon={<Clock className="size-4" aria-hidden />} tone="amber">
              {(["a", "b", "c"] as const).map((k) => t(`status.designItems.${k}`))}
            </StatusList>
          </div>
        </Section>

        <Section id="data" eyebrow={t("nav.data")} title={t("data.title")} lead={t("data.lead")}>
          {/* P0-75: the sources only; the list of standards lives in the README */}
          <div className="clay rounded-card border border-white/80 p-6">
            <h3 className="text-small font-semibold text-ink-3">{t("data.sources")}</h3>
            <ul className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 text-small md:grid-cols-2">
              {SOURCES.map((s) => (
                <li key={s} className="flex gap-2">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" aria-hidden />
                  {s}
                </li>
              ))}
            </ul>
          </div>
        </Section>

        <Section id="team" band="sage" eyebrow={t("nav.team")} title={t("team.title")} lead={t("team.lead")}>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TEAM.map((m) => (
              <Member key={m.name} m={m} />
            ))}
          </ul>
          <Orgs />
        </Section>

        <Section id="run" eyebrow={t("run.eyebrow")} title={t("run.title")} lead={t("run.lead")}>
          <div className="max-w-3xl">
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
          </div>
        </Section>
      </main>
      <Footer />
    </div>
  );
}

function Header() {
  const t = useTranslations("landing");
  return (
    <header className="glass sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
        <a href="#top" aria-label="EcoListen">
          <Logo />
        </a>
        <nav className="hidden items-center gap-1 xl:flex">
          {SECTIONS.map((k) => (
            <a key={k} href={`#${k}`} className="rounded-control px-3 py-2 text-small font-semibold text-ink-2 hover:bg-white/70 hover:text-ink">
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

/** P0-67: the title on the light page, no box around it, and the live map beside it. */
function Hero() {
  const t = useTranslations("landing");
  return (
    <section id="top" className="relative scroll-mt-24 overflow-x-clip">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_65%_at_80%_45%,rgb(63_154_105/0.16),transparent_70%)]"
      />
      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 pt-12 pb-4 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center lg:gap-14 lg:pt-20 lg:pb-8">
        <div className="min-w-0">
          <Eyebrow>{t("eyebrow")}</Eyebrow>
          <h1 className="mt-5 text-[clamp(2.5rem,4.6vw,3.5rem)] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-ink">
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
        <MiniMap />
      </div>
      <NetZeroRow />
    </section>
  );
}

/**
 * P0-70: the pitch in one quiet line under the hero: the tagline, then one figure per layer of value,
 * each saying how sure it is, and a link to the page that shows the working. Small text, not cards.
 */
function NetZeroRow() {
  const t = useTranslations("landing.hero");
  const ti = useTranslations("corp.impact");
  const fmt = useFmt();
  const { threshold, model } = AI_EXPERIMENT;
  const figures: [string, string, Quality][] = [
    [`${fmt.number(pctFewer(falseAlarms(threshold), falseAlarms(model)), 2)}%`, ti("layers.ai.headline"), "measured"],
    [`${fmt.number(pctFewer(DIGITAL.rawBytesPerDay, DIGITAL.clipBytesPerDay), 1)}%`, ti("layers.digital.headline"), "estimated"],
    [`${fmt.number((EVENT.baselineWh - EVENT.afterWh) / 1000, 1)} kWh`, t("switchOff"), "simulated"],
  ];
  return (
    <div className="relative mx-auto max-w-6xl px-4 pb-6 lg:pb-10">
      <div className="border-t border-line pt-5">
        <p className="text-small font-semibold text-ink">{ti("tagline")}</p>
        <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <ul className="flex flex-col gap-2 text-small text-ink-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
            {figures.map(([value, text, q]) => (
              <li key={q} className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
                <b className="font-semibold text-ink tabular-nums">{value}</b>
                {text}
                <Badge tone={QUALITY_TONE[q]} className="ml-0.5">
                  {ti(`quality.${q}`)}
                </Badge>
              </li>
            ))}
          </ul>
          <Link href="/net-zero" className="inline-flex shrink-0 items-center gap-1 text-small font-semibold text-brand hover:underline">
            {t("count")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

/**
 * The real resident map in small, on the right of the hero: Da Nang plants from the API on the
 * Vietmap base map. P0-67: from lg it stands in perspective, turned towards the title, and
 * straightens a little on hover; it lies flat for readers who ask for less motion.
 */
function MiniMap() {
  const t = useTranslations("landing.hero.mini");
  const { data } = useApi<MapData>("/api/map?region=da-nang");
  const projects = data?.projects ?? [];
  const pins: Pin[] = projects.map((p) => ({
    id: p.id,
    lon: p.lon,
    lat: p.lat,
    kind: p.kind,
    precision: p.location_precision,
    title: p.name,
  }));
  return (
    <div className="min-w-0 [perspective:1800px]">
      <div className="rounded-[26px] bg-white p-2 shadow-[0_50px_90px_-40px_rgb(23_61_42/0.5),0_0_0_1px_rgb(23_61_42/0.06)] transition-transform duration-700 ease-out motion-reduce:transition-none motion-safe:lg:[transform:rotateY(-14deg)_rotateX(6deg)] motion-safe:lg:hover:[transform:rotateY(-5deg)_rotateX(2deg)]">
        <div className="relative h-[260px] overflow-hidden rounded-[20px] sm:h-[340px] lg:h-[400px]">
          <MapView
            region="da-nang"
            className="absolute inset-0"
            center={[107.95, 15.45]}
            zoom={7.8}
            pins={pins}
            pinStyle="dot"
            interactive={false}
            fit
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 pt-3 pb-1.5">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <span aria-hidden className="size-2 rounded-full bg-leaf motion-safe:animate-pulse" />
              {t("title")}
            </p>
            <p className="text-caption text-ink-3">{t("meta", { n: projects.length })}</p>
          </div>
          <Link href="/" className={buttonClass("secondary", "sm")}>
            {t("open")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}

type Band = "plain" | "sage" | "dark";
const BANDS: Record<Band, string> = {
  plain: "",
  sage: "bg-sand",
  dark: "bg-brand-dark bg-[radial-gradient(70%_55%_at_88%_0%,rgb(63_154_105/0.35),transparent_70%)]",
};

/**
 * P0-64: one chapter of the page on a band as wide as the window, its content in the page column:
 * the sound-bar label, the heading and, from lg, its lead on the right.
 */
function Section({
  id,
  eyebrow,
  title,
  lead,
  band = "plain",
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead?: string;
  band?: Band;
  children: ReactNode;
}) {
  const dark = band === "dark";
  return (
    <section id={id} className={cx("scroll-mt-16 py-20 sm:py-28", BANDS[band])}>
      <div className="mx-auto max-w-6xl px-4">
        <div className={cx("grid grid-cols-1 gap-5", lead && "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16")}>
          <div className="min-w-0">
            <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
            <h2 className={cx(H2, "mt-4", dark ? "text-white" : "text-ink")}>{title}</h2>
          </div>
          {lead ? <p className={cx(LEAD, dark ? "text-white/75" : "text-ink-2")}>{lead}</p> : null}
        </div>
        <div className="mt-10 sm:mt-12">{children}</div>
      </div>
    </section>
  );
}

function Eyebrow({ dark, children }: { dark?: boolean; children: ReactNode }) {
  return (
    <p className={cx("flex items-center gap-2.5 text-caption font-bold tracking-[0.12em] uppercase", dark ? "text-leaf" : "text-brand")}>
      <Bars />
      {children}
    </p>
  );
}

/** Three sound bars, the listening mark of the logo, in front of every chapter label. */
function Bars() {
  return (
    <span aria-hidden className="inline-flex h-3 shrink-0 items-end gap-[2px]">
      {["h-[55%]", "h-full", "h-[70%]"].map((h) => (
        <span key={h} className={cx("w-[3px] rounded-full bg-current", h)} />
      ))}
    </span>
  );
}

/** P0-52: one project stage, today pressed into the card and with EcoListen raised out of it. */
function StageCard({ k, icon: Icon, i }: { k: string; icon: LucideIcon; i: number }) {
  const t = useTranslations("landing");
  return (
    <li className="clay flex min-w-0 flex-col rounded-card border border-white/80 p-5 text-ink">
      <div className="flex items-center gap-3">
        <span className={cx(TILE, "size-10")}>
          <Icon className="size-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div className="min-w-0">
          <span className="block font-mono text-[11px] text-ink-3">{String(i + 1).padStart(2, "0")}</span>
          <h3 className="leading-tight font-semibold text-balance">{t(`compare.stages.${k}.name`)}</h3>
        </div>
      </div>
      <div className="clay-in mt-5 rounded-tile bg-moss/70 p-4">
        <p className="flex items-center gap-1.5 text-caption font-semibold text-ink-3">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-ink-3/15">
            <X className="size-3" aria-hidden />
          </span>
          {t("compare.today")}
        </p>
        <p className="mt-2 text-small leading-relaxed text-ink-2">{t(`compare.stages.${k}.before`)}</p>
      </div>
      <span aria-hidden className="relative z-10 mx-auto -my-3 inline-flex size-8 items-center justify-center rounded-full bg-brand text-white shadow-raised">
        <ArrowDown className="size-4" />
      </span>
      <div className="clay flex-1 rounded-tile border border-brand/25 bg-gradient-to-b from-brand-faint to-surface p-4 pt-5">
        <p className="flex items-center gap-1.5 text-caption font-semibold text-brand">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-brand text-white">
            <Check className="size-3" aria-hidden />
          </span>
          {t("compare.with")}
        </p>
        <p className="mt-2 text-small leading-relaxed text-ink">{t(`compare.stages.${k}.after`)}</p>
      </div>
    </li>
  );
}

/**
 * P0-53: a rare animal as a quiet product tile: status, name, picture, three figures, fine print.
 * The model figures were measured offline; the tile says the model does not run in the app yet.
 * P0-62: the picture opens as a low-poly 3D illustration to turn; the credited spectrogram or
 * photo is the other side of the toggle, and the only view when WebGL is missing.
 */
function SpeciesCard({ s }: { s: Heard }) {
  const t = useTranslations("landing.species");
  const [view, setView] = useState<"3d" | "image">("3d");
  const [no3d, setNo3d] = useState(false);
  const shown = no3d ? "image" : view;
  const name = t(`items.${s.key}.name`);
  const picture = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={asset(s.image)}
      alt={`${name}: ${t(`items.${s.key}.caption`)}`}
      width={1200}
      height={800}
      loading="lazy"
      className="absolute inset-0 size-full object-cover"
    />
  );
  const stats: [string, string][] = [
    [s.f1, t("f1")],
    [s.recall, t("recall")],
    [s.status, t("status")],
  ];
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-[28px] bg-surface shadow-[0_10px_40px_-16px_rgb(23_61_42/0.22)] md:grid md:grid-rows-subgrid md:row-span-5 md:gap-y-0">
      <div className="px-7 pt-8 sm:px-9 sm:pt-9">
        <p className={cx("text-small font-semibold", TONE[s.status])}>{t(`iucn.${s.status}`)}</p>
        <h3 className="mt-1 text-[26px] leading-tight font-semibold tracking-tight text-balance text-ink sm:text-[30px]">{name}</h3>
        <p className="mt-1.5 text-body text-ink-3">
          <i>{s.sci}</i> · {t(`items.${s.key}.where`)}
        </p>
      </div>
      <figure className="mx-3 mt-6 sm:mx-4">
        <div className="relative aspect-[3/2] overflow-hidden rounded-[20px] bg-[radial-gradient(120%_95%_at_50%_30%,#ffffff_0%,#f0f3f0_50%,#dde4de_100%)]">
          {shown === "3d" ? (
            <>
              <span aria-hidden className="pointer-events-none absolute bottom-[10%] left-1/2 h-5 w-1/2 -translate-x-1/2 rounded-[50%] bg-brand-dark/20 blur-lg" />
              <Species3D
                kind={s.key}
                src={asset(s.model.src)}
                recolor={s.model.recolor}
                yaw={s.model.yaw}
                label={`${name}. ${t("illustration")} ${t("drag")}.`}
                fallback={picture}
                onUnavailable={() => setNo3d(true)}
              />
              <span className="glass pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium text-ink-2 [--glass-alpha:0.72]">
                <Rotate3d className="size-3.5" aria-hidden /> {t("drag")}
              </span>
            </>
          ) : (
            picture
          )}
          {no3d ? null : (
            <div role="group" aria-label={name} className="glass absolute top-3 right-3 flex gap-0.5 rounded-full border p-1 [--glass-alpha:0.72]">
              {(["3d", "image"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={shown === v}
                  onClick={() => setView(v)}
                  className={cx(
                    "rounded-full px-3 py-1 text-[12px] font-semibold transition-colors",
                    shown === v ? "bg-ink text-white shadow-chip" : "text-ink-2 hover:text-ink",
                  )}
                >
                  {v === "3d" ? t("view.model") : t(`view.${s.kind}`)}
                </button>
              ))}
            </div>
          )}
        </div>
        <figcaption className="mt-2 px-4 text-[11px] leading-snug text-ink-3 sm:px-5">
          {shown === "3d" ? (
            <ModelCredit model={s.model} />
          ) : (
            <>
              {t(`items.${s.key}.caption`)} ·{" "}
              <Ext to={s.url} className="underline-offset-2 hover:text-ink hover:underline">
                {s.credit}
              </Ext>
            </>
          )}
        </figcaption>
      </figure>
      <dl className="mt-6 grid grid-cols-3 gap-3 px-7 sm:px-9">
        {stats.map(([value, label]) => (
          <div key={label} className="flex min-w-0 flex-col-reverse">
            <dt className="mt-0.5 text-caption text-ink-3">{label}</dt>
            <dd className="text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums sm:text-[34px]">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6 px-7 text-small leading-relaxed text-ink-2 sm:px-9">
        {t("modelLine")} {t(`items.${s.key}.note`)}
      </p>
      <div className="mt-auto px-7 pt-5 pb-8 sm:px-9 sm:pb-9">
        {s.sound ? (
          <Ext to={s.sound} className="inline-flex items-center gap-1.5 text-body font-semibold text-brand hover:underline">
            <Headphones className="size-4" aria-hidden /> {t("listen")} <ArrowRight className="size-4" aria-hidden />
          </Ext>
        ) : null}
      </div>
    </li>
  );
}

/**
 * P0-68: an animal no model can hear yet, as a smaller tile: the 3D illustration to turn, its
 * status, name and reserve. On a phone the picture sits beside the text to keep the list short.
 */
function AnimalTile({ a }: { a: Guarded }) {
  const t = useTranslations("landing.species");
  const name = t(`items.${a.key}.name`);
  return (
    <li className="grid min-w-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center overflow-hidden rounded-[24px] bg-surface shadow-[0_10px_40px_-16px_rgb(23_61_42/0.22)] sm:flex sm:flex-col sm:items-stretch">
      <div className="relative m-2 aspect-square overflow-hidden rounded-[18px] bg-[radial-gradient(120%_95%_at_50%_30%,#ffffff_0%,#f0f3f0_50%,#dde4de_100%)] sm:aspect-[4/3]">
        <span aria-hidden className="pointer-events-none absolute bottom-[12%] left-1/2 h-4 w-1/2 -translate-x-1/2 rounded-[50%] bg-brand-dark/20 blur-lg" />
        <Species3D
          kind={a.key}
          src={asset(a.model.src)}
          recolor={a.model.recolor}
          yaw={a.model.yaw}
          label={`${name}. ${t("illustration")} ${t("drag")}.`}
          fallback={
            <span className="absolute inset-0 flex items-center justify-center text-ink-3">
              <PawPrint className="size-8" strokeWidth={1.5} aria-hidden />
            </span>
          }
        />
        <span aria-hidden className="glass pointer-events-none absolute top-2 right-2 inline-flex size-7 items-center justify-center rounded-full border text-ink-2 [--glass-alpha:0.72]">
          <Rotate3d className="size-3.5" />
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col py-3 pr-4 sm:px-5 sm:pt-2 sm:pb-5">
        <p className={cx("text-caption font-semibold", TONE[a.status])}>{t(`iucn.${a.status}`)}</p>
        <h4 className="mt-0.5 text-lg leading-snug font-semibold tracking-tight text-balance text-ink">{name}</h4>
        <p className="mt-0.5 text-small break-words text-ink-3">
          <i>{a.sci}</i>
          <br />
          {t(`places.${a.place}`)}
        </p>
        <p className="mt-3 text-caption text-ink-2">{t("noModel")}</p>
        <p className="mt-auto pt-3 text-[11px] leading-snug text-ink-3">
          <ModelCredit model={a.model} />
        </p>
      </div>
    </li>
  );
}

/** P0-68: who made the 3D model, under which licence, and whether we changed its colours. */
function ModelCredit({ model }: { model: Model }) {
  const t = useTranslations("landing.species");
  return (
    <>
      {t("illustration")}{" "}
      <Ext to={model.url} className="underline-offset-2 hover:text-ink hover:underline">
        {model.credit}
      </Ext>
      {model.recolor ? `, ${t("recoloured")}` : null}
    </>
  );
}

/** P0-54: one team member: photo or initials, name, role, university and major. */
function Member({ m }: { m: (typeof TEAM)[number] }) {
  const t = useTranslations("landing.team");
  const org = ORGS.find((o) => o.key === m.org);
  return (
    <li className="clay flex min-w-0 flex-col items-center rounded-card border border-white/80 p-6 text-center">
      {m.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={asset(m.photo)} alt={m.name} width={96} height={96} className="size-24 rounded-full object-cover shadow-raised" />
      ) : (
        <span
          aria-hidden
          className={cx(
            "inline-flex size-24 items-center justify-center rounded-full bg-gradient-to-br text-2xl font-bold tracking-wide text-white shadow-raised",
            m.org === "vku" ? "from-[#6fbf8b] to-brand-dark" : "from-[#7fb6d9] to-blue-ink",
          )}
        >
          {m.initials}
        </span>
      )}
      <h3 className="mt-4 font-semibold text-balance">{m.name}</h3>
      <p className="mt-1 text-small font-semibold text-brand">{t(`roles.${m.role}`)}</p>
      <p className="mt-1 text-caption text-ink-3">{t(`majors.${m.major}`)}</p>
      <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-page px-3 py-1 text-caption font-semibold whitespace-nowrap text-ink-2 shadow-chip">
        {org?.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset(org.logo)} alt="" width={20} height={20} className="h-4 w-auto" />
        ) : null}
        {m.org.toUpperCase()}
      </p>
    </li>
  );
}

/** P0-54: the universities and programme behind the project, with their official logos. */
function Orgs() {
  const t = useTranslations("landing.team");
  return (
    <div className="glass mt-8 rounded-card border p-6">
      <h3 className="text-small font-semibold text-ink-3">{t("orgsTitle")}</h3>
      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ORGS.map(({ key, logo, icon: Icon }) => (
          <li key={key} className="flex min-w-0 items-center gap-3">
            <span className="clay inline-flex h-16 w-20 shrink-0 items-center justify-center rounded-tile border border-white/80 p-2">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={asset(logo)} alt="" width={64} height={48} className="max-h-12 w-auto" />
              ) : Icon ? (
                <Icon className="size-7 text-brand" strokeWidth={1.75} aria-hidden />
              ) : null}
            </span>
            <span className="min-w-0 text-small leading-snug font-semibold text-ink">{t(`orgs.${key}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * P0-56: the full footer, in the Apple manner: the fine print first, then the app, this page and
 * the project in columns, then the team line and the language switch.
 */
function Footer() {
  const t = useTranslations("landing");
  const tn = useTranslations("nav.resident");
  const tc = useTranslations("common");
  return (
    <footer className="border-t border-line/80 bg-[#eef2ec]/80 text-caption">
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-8">
        <p className="max-w-3xl leading-relaxed text-ink-3">{t("footer.honest")}</p>
        <div className="mt-8 grid grid-cols-1 gap-8 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="min-w-0">
            <Logo />
            <p className="mt-4 max-w-xs leading-relaxed text-ink-2">{t("footer.tagline")}</p>
            <div className="mt-5 flex items-center gap-3">
              {ORGS.map((o) =>
                o.logo ? (
                  <span key={o.key} title={t(`team.orgs.${o.key}`)} className="inline-flex h-11 items-center rounded-tile bg-surface px-2.5 shadow-chip">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={asset(o.logo)} alt={t(`team.orgs.${o.key}`)} width={48} height={32} className="max-h-8 w-auto" />
                  </span>
                ) : null,
              )}
            </div>
          </div>
          <FootCol title={t("footer.product")}>
            <Link href="/" className={FOOT_LINK}>
              {tn("map")}
            </Link>
            <Link href="/report" className={FOOT_LINK}>
              {tn("report")}
            </Link>
            <Link href="/check-report" className={FOOT_LINK}>
              {tn("check")}
            </Link>
            <Link href="/documents" className={FOOT_LINK}>
              {tn("documents")}
            </Link>
            <Link href="/signin" className={FOOT_LINK}>
              {tc("signIn")}
            </Link>
          </FootCol>
          <FootCol title={t("footer.page")}>
            {SECTIONS.map((k) => (
              <a key={k} href={`#${k}`} className={FOOT_LINK}>
                {t(`nav.${k}`)}
              </a>
            ))}
          </FootCol>
          <FootCol title={t("footer.project")}>
            <Ext to={CODE_URL} className={FOOT_LINK}>
              {t("footer.code")} ↗
            </Ext>
            <Ext to={DEMO_URL} className={FOOT_LINK}>
              {t("footer.demo")} ↗
            </Ext>
            <span className="text-ink-2">{t("team.orgs.colab")}</span>
            <span className="text-ink-2">{t("team.orgs.hackathon")}</span>
          </FootCol>
        </div>
        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-3">{t("footer.rights")}</p>
          <Suspense>
            <LangSwitch />
          </Suspense>
        </div>
      </div>
    </footer>
  );
}

const FOOT_LINK = "text-ink-2 underline-offset-2 hover:text-ink hover:underline";

function FootCol({ title, children }: { title: string; children: ReactNode }) {
  return (
    <nav aria-label={title} className="min-w-0">
      <h3 className="font-semibold text-ink">{title}</h3>
      <ul className="mt-3 flex flex-col gap-2.5">
        {Children.toArray(children).map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>
    </nav>
  );
}

/** A link to an outside source (picture licence, original recording), opened in a new tab. */
function Ext({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a href={to} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function StatusList({ title, icon, tone, children }: { title: string; icon: ReactNode; tone: "green" | "amber"; children: string[] }) {
  return (
    <div className="clay rounded-card border border-white/80 p-6">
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
        className="clay absolute top-1/2 -right-8 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full text-brand xl:flex"
      >
        <ArrowRight className="size-3.5" />
      </span>
    </>
  );
}

function Terminal({ title, code }: { title: string; code: string[] }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-card border border-[#24433a] bg-[#0f1f1b] shadow-raised">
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
