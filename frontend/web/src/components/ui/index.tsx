"use client";

import { AlertTriangle, Info, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export type Tone = "green" | "amber" | "red" | "blue" | "purple" | "gray" | "mint" | "dark";

const TONES: Record<Tone, string> = {
  green: "bg-brand-soft text-brand",
  amber: "bg-amber-soft text-amber-ink",
  red: "bg-red-soft text-red-ink",
  blue: "bg-blue-soft text-blue-ink",
  purple: "bg-purple-soft text-purple",
  gray: "bg-moss text-ink-2",
  mint: "bg-brand-faint text-brand",
  dark: "bg-brand-dark text-white",
};

export function Badge({ tone = "gray", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-caption font-semibold whitespace-nowrap shadow-chip",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Marks invented companies, people, documents and incidents. */
export function SampleBadge({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <Badge tone="amber" className={className}>
      {t("sampleData")}
    </Badge>
  );
}

/** Marks detections and alerts that did not come from real forest audio. */
export function SimulatedBadge({ className }: { className?: string }) {
  const t = useTranslations("common");
  return (
    <Badge tone="purple" className={className}>
      {t("simulated")}
    </Badge>
  );
}

type BtnVariant = "primary" | "secondary" | "soft" | "danger" | "ghost";
const BTN: Record<BtnVariant, string> = {
  primary: "clay-btn bg-brand text-white hover:bg-brand-deep disabled:bg-line-strong",
  secondary: "clay-btn border border-white/80 bg-surface text-ink hover:bg-brand-faint disabled:text-ink-3",
  soft: "clay-btn bg-brand-soft text-brand hover:bg-leaf/60 disabled:text-ink-3",
  danger: "clay-btn border border-red/50 bg-surface text-red-ink hover:bg-red-soft disabled:text-ink-3",
  ghost: "text-ink-2 hover:bg-moss",
};

export function buttonClass(variant: BtnVariant = "primary", size: "md" | "sm" | "lg" = "md") {
  return cx(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition disabled:cursor-not-allowed",
    size === "sm" ? "h-8 px-3 text-small" : size === "lg" ? "h-12 px-5 text-body" : "h-11 px-4 text-body",
    BTN[variant],
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  busy,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "md" | "sm" | "lg"; busy?: boolean }) {
  return (
    <button className={cx(buttonClass(variant, size), className)} disabled={busy || rest.disabled} {...rest}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: BtnVariant;
  size?: "md" | "sm" | "lg";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cx(buttonClass(variant, size), className)}>
      {children}
    </Link>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  pad = true,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  pad?: boolean;
}) {
  return (
    <section className={cx("clay rounded-card border border-white/80", pad && "p-5", className)}>
      {(title || action) && (
        <header className={cx("mb-3 flex flex-wrap items-start justify-between gap-3", !pad && "px-5 pt-5")}>
          <div className="min-w-0">
            {title ? <h2 className="text-h2 font-bold text-ink">{title}</h2> : null}
            {subtitle ? <p className="mt-0.5 text-small text-ink-3">{subtitle}</p> : null}
          </div>
          {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  hint,
  tone = "ink",
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "ink" | "red" | "amber" | "green";
}) {
  const color = { ink: "text-ink", red: "text-red-ink", amber: "text-amber-ink", green: "text-brand" }[tone];
  return (
    <div className="clay rounded-card border border-white/80 p-5">
      <p className="text-small text-ink-2">{label}</p>
      <p className={cx("mt-1 text-display font-bold", color)}>{value}</p>
      {hint ? <p className="mt-1 text-caption text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  badges,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  badges?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-h1 font-bold text-ink">{title}</h1>
          {badges}
        </div>
        {subtitle ? <p className="mt-1 text-body text-ink-3">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Label/value line used in side panels ("Capacity ... 8 MW"). */
export function KV({ label, value, last }: { label: ReactNode; value: ReactNode; last?: boolean }) {
  return (
    <div className={cx("flex items-center justify-between gap-4 py-3", !last && "border-b border-line")}>
      <span className="text-small text-ink-2">{label}</span>
      <span className="text-right text-small font-semibold text-ink">{value}</span>
    </div>
  );
}

export function Progress({ value, tone = "green" }: { value: number; tone?: "green" | "amber" | "red" }) {
  const color = { green: "bg-brand", amber: "bg-amber", red: "bg-red" }[tone];
  return (
    <div className="clay-in h-2 w-full overflow-hidden rounded-full bg-moss" role="progressbar" aria-valuenow={value}>
      <div className={cx("h-full rounded-full", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Avatar({ initials, dark }: { initials: string; dark?: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-caption font-bold shadow-chip",
        dark ? "bg-brand-soft text-brand-dark" : "bg-brand-soft text-brand",
      )}
    >
      {initials}
    </span>
  );
}

export function Notice({
  tone = "blue",
  children,
  icon,
  className,
}: {
  tone?: "blue" | "amber" | "red" | "green";
  children: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  const cls = {
    blue: "bg-blue-soft text-blue-ink",
    amber: "bg-amber-soft text-amber-ink",
    red: "bg-red-soft text-red-ink",
    green: "bg-brand-soft text-brand",
  }[tone];
  return (
    <div className={cx("flex items-start gap-2.5 rounded-control px-4 py-3 text-small shadow-chip", cls, className)}>
      <span className="mt-0.5 shrink-0">
        {icon ?? (tone === "blue" ? <Info className="size-4" /> : <AlertTriangle className="size-4" />)}
      </span>
      <div>{children}</div>
    </div>
  );
}

export function Loading() {
  const t = useTranslations("common");
  return (
    <div className="flex items-center gap-2 p-6 text-small text-ink-3" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {t("loading")}
    </div>
  );
}

export function ErrorBox({ code, onRetry }: { code?: string; onRetry?: () => void }) {
  const t = useTranslations("errors");
  const key = code && t.has(code) ? code : "generic";
  return (
    <div className="rounded-card border border-red/40 bg-red-soft p-4 text-small text-red-ink shadow-chip" role="alert">
      <p className="font-semibold">{t(key)}</p>
      {onRetry ? (
        <button className="mt-2 underline" onClick={onRetry}>
          {t("retry")}
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="clay-in rounded-control bg-brand-faint px-4 py-6 text-center text-small text-ink-3">{children}</p>;
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="clay-in inline-flex rounded-full bg-moss p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-full px-4 py-1.5 text-small font-semibold transition-colors",
            o.value === value ? "bg-surface text-brand shadow-card" : "text-ink-2 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Table({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-small">
        <thead>
          <tr className="bg-brand-faint text-caption font-semibold text-ink-2">
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-semibold first:rounded-l-control last:rounded-r-control">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx("px-4 py-3 align-middle text-ink", className)}>{children}</td>;
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-small font-semibold text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-caption text-ink-3">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "clay-in w-full rounded-control border border-line bg-cream px-3.5 py-2.5 text-body text-ink placeholder:text-ink-3 focus:border-brand focus:bg-surface focus:outline-none";
