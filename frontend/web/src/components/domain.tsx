"use client";

import {
  AudioLines,
  Bird,
  Droplet,
  FileText,
  MessageSquareWarning,
  Sun,
  TriangleAlert,
  Waves,
  Wind,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { asset } from "@/lib/demo";
import { Badge, cx, type Tone } from "./ui";

/** Translate an API code; unknown codes fall back to a readable form instead of a raw key. */
export function useCode(namespace: string) {
  const t = useTranslations(namespace);
  return (code: string | null | undefined) => {
    if (!code) return "—";
    return t.has(code) ? t(code) : code.replace(/_/g, " ");
  };
}

export const STAGE_TONE: Record<string, Tone> = {
  operating: "green",
  building: "amber",
  planned: "blue",
  candidate: "purple",
  on_hold: "gray",
};

export function StageBadge({ stage }: { stage: string }) {
  const c = useCode("stage");
  return <Badge tone={STAGE_TONE[stage] ?? "gray"}>{c(stage)}</Badge>;
}

const PREC_TONE: Record<string, Tone> = { site: "green", approximate: "blue", estimated: "amber", commune: "gray" };

export function PrecisionBadge({ precision }: { precision: string }) {
  const c = useCode("precision");
  return <Badge tone={PREC_TONE[precision] ?? "gray"}>{c(precision)}</Badge>;
}

export const KIND_COLOR: Record<string, string> = {
  hydropower: "#1D5A86",
  wind: "#5B41A3",
  solar: "#8A4B12",
  grid: "#3B5048",
  report: "#D08A3C",
  recorder: "#24704C",
  alert: "#A3362A",
};

export function KindIcon({ kind, className }: { kind: string; className?: string }) {
  const cls = className ?? "size-4";
  switch (kind) {
    case "hydropower":
      return <Droplet className={cls} aria-hidden />;
    case "wind":
      return <Wind className={cls} aria-hidden />;
    case "solar":
      return <Sun className={cls} aria-hidden />;
    case "grid":
      return <Zap className={cls} aria-hidden />;
    case "report":
      return <MessageSquareWarning className={cls} aria-hidden />;
    case "recorder":
      return <AudioLines className={cls} aria-hidden />;
    case "alert":
      return <TriangleAlert className={cls} aria-hidden />;
    case "dolphin":
      return <Waves className={cls} aria-hidden />;
    case "gibbon":
      return <Bird className={cls} aria-hidden />;
    default:
      return <FileText className={cls} aria-hidden />;
  }
}

/** Round icon used in lists and on the map. Dashed ring = location is not the plant site. */
export function KindDot({ kind, precision, size = 36 }: { kind: string; precision?: string; size?: number }) {
  const exact = !precision || precision === "site";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full text-white shadow-float",
        exact ? "border-2 border-white" : "border-2 border-dashed border-white/90",
      )}
      style={{ width: size, height: size, background: KIND_COLOR[kind] ?? "#3B5048" }}
    >
      <KindIcon kind={kind} className={size > 30 ? "size-4" : "size-3.5"} />
    </span>
  );
}

const REPORT_TONE: Record<string, Tone> = {
  new: "blue",
  accepted: "amber",
  being_fixed: "amber",
  question: "blue",
  reopened: "red",
  closed: "green",
  rejected: "gray",
  joined: "gray",
};

export function ReportStatusBadge({ status }: { status: string }) {
  const c = useCode("reportStatus");
  return <Badge tone={REPORT_TONE[status] ?? "gray"}>{c(status)}</Badge>;
}

const DOC_TONE: Record<string, Tone> = {
  open_for_comments: "amber",
  approved: "green",
  in_force: "green",
  to_check: "blue",
  sent_back: "red",
};

export function DocStatusBadge({ status }: { status: string }) {
  const c = useCode("docStatus");
  return <Badge tone={DOC_TONE[status] ?? "gray"}>{c(status)}</Badge>;
}

export function LangSwitch({ dark }: { dark?: boolean }) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const current = useTranslations()("meta.locale") as Locale;
  return (
    <div
      role="group"
      aria-label={t("language")}
      className={cx("inline-flex rounded-full p-1", dark ? "bg-white/10" : "clay-in bg-moss")}
    >
      {routing.locales.map((l) => (
        <button
          key={l}
          lang={l}
          aria-pressed={l === current}
          onClick={() => {
            const q = search.toString();
            router.replace(q ? `${pathname}?${q}` : pathname, { locale: l });
          }}
          className={cx(
            "rounded-full px-3 py-1 text-caption font-semibold uppercase transition-colors",
            l === current ? "bg-surface text-brand shadow-card" : dark ? "text-white/80" : "text-ink-2 hover:text-ink",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="inline-flex size-[38px] items-center justify-center rounded-[12px] bg-white shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/ecolisten-mark.svg")} alt="" width={28} height={28} className="size-7" />
      </span>
      <span className={cx("text-h2 font-bold", light ? "text-white" : "text-ink")}>EcoListen</span>
    </span>
  );
}
