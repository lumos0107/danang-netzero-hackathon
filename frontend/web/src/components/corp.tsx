"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useCorpParams, useScopes } from "@/components/shell/CorpShell";
import { Link, usePathname } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Candidate, Commitment } from "@/lib/types";
import { KindIcon } from "./domain";
import { Badge, Card, cx, type Tone } from "./ui";

/** Fetch one of the developer endpoints for the current company / region / project. */
export function useCorpApi<T>(suffix: string, opts: { refreshMs?: number } = {}) {
  const { apiBase } = useCorpParams();
  return useApi<T>(`${apiBase}/${suffix}`, opts);
}

/** Seeded English text (commitment titles, sources) -> translation key, falling back to the text itself. */
export function slug(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function useSeedText(namespace: string) {
  const t = useTranslations(namespace);
  return (text: string | null | undefined) => {
    if (!text) return "";
    const key = slug(text);
    return t.has(key) ? t(key) : text;
  };
}

/** "daily" / "every_start" / ISO date. */
export function useDue() {
  const t = useTranslations("corp.due");
  const fmt = useFmt();
  return (due: string) => (t.has(due) ? t(due) : fmt.date(due));
}

export function CommitmentBadge({ c }: { c: Commitment }) {
  const t = useTranslations("corp.commitment");
  const fmt = useFmt();
  const [a, b] = (c.detail ?? "").split("/");
  if (c.status === "late") return <Badge tone="red">{t("late", { n: Math.max(1, -(fmt.daysLeft(c.due) ?? 0)) })}</Badge>;
  if (c.status === "kept")
    return <Badge tone="green">{b ? t("keptOf", { a: Number(a), b: Number(b) }) : t("kept")}</Badge>;
  if (c.status === "due_soon") return <Badge tone="amber">{t("dueSoon")}</Badge>;
  if (c.status === "in_progress") {
    if (b) return <Badge tone="blue">{t("doneOf", { a: Number(a), b: Number(b) })}</Badge>;
    if (a) return <Badge tone="blue">{t("pctDone", { pct: Number(a) })}</Badge>;
    return <Badge tone="blue">{t("inProgress")}</Badge>;
  }
  return <Badge>{c.status}</Badge>;
}

export const ADVICE_TONE: Record<Candidate["advice"], Tone> = {
  avoid_first: "red",
  survey_more: "amber",
  may_proceed: "green",
};

export const LEVEL_TONE: Record<Candidate["level"], Tone> = { high: "red", medium: "amber", low: "green" };
const LEVEL_BAR = { high: "bg-red", medium: "bg-amber", low: "bg-brand" };

export function AdviceBadge({ advice }: { advice: Candidate["advice"] }) {
  const t = useTranslations("corp.advice");
  return <Badge tone={ADVICE_TONE[advice]}>{t(`${advice}.short`)}</Badge>;
}

export function LevelBadge({ level }: { level: Candidate["level"] }) {
  const t = useTranslations("corp.level");
  return <Badge tone={LEVEL_TONE[level]}>{t(level)}</Badge>;
}

/** Score range on a 0-1 track. The bar is the 5-95 % range over random weights, not a single number. */
export function RangeBar({ c }: { c: Candidate }) {
  const [lo, hi] = c.score_range;
  return (
    <div>
      <div className="relative h-2 w-full max-w-[180px] rounded-full bg-moss">
        <div
          className={cx("absolute top-0 h-2 rounded-full", LEVEL_BAR[c.level])}
          style={{ left: `${lo * 100}%`, width: `${Math.max(3, (hi - lo) * 100)}%` }}
        />
      </div>
      <p className="mt-1.5 text-caption text-ink-2">
        {lo.toFixed(2)}–{hi.toFixed(2)}
      </p>
    </div>
  );
}

/** Pages that need one project (detail, construction) show this when "All projects" is selected. */
export function ChooseProject({ prefer }: { prefer?: (p: { kind: string; region: string }) => boolean }) {
  const t = useTranslations("corp.choose");
  const { org, region, base } = useCorpParams();
  const { data } = useScopes();
  const projects = (data?.organisations.find((o) => o.id === org)?.projects ?? []).filter(
    (p) => region === "all" || p.region === region,
  );
  const sorted = prefer ? [...projects].sort((a, b) => Number(prefer(b)) - Number(prefer(a))) : projects;
  const sub = usePathname().slice(base.length);
  return (
    <Card title={t("title")} subtitle={t("subtitle")} className="max-w-[720px]">
      <ul className="divide-y divide-line">
        {sorted.map((p) => (
          <li key={p.id}>
            <Link
              href={`/corp/${org}/${p.region}/${p.id}${sub}`}
              className="flex items-center gap-3 py-3 hover:text-brand"
            >
              <KindIcon kind={p.kind} className="size-5 text-ink-2" />
              <span className="flex-1 font-semibold">{p.name}</span>
              <span className="text-small text-ink-3">{p.capacity_mw} MW</span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2 text-small text-ink">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative h-6 w-10 shrink-0 rounded-full transition-colors",
          checked ? "bg-brand" : "bg-line-strong",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </button>
    </label>
  );
}
