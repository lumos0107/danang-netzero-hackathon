"use client";

import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Columns2,
  FileText,
  Globe,
  Layers,
  LayoutGrid,
  Leaf,
  Map as MapIcon,
  MapPin,
  Menu,
  MessageSquareWarning,
  Scale,
  Search,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { type ReactNode, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import type { Scope } from "@/lib/types";
import { KindIcon, LangSwitch, Logo, useCode } from "../domain";
import { Badge, cx, ErrorBox, inputClass, Loading, SampleBadge } from "../ui";
import { PersonaCard } from "./PersonaCard";

export const CORP_NAV = [
  { seg: "", key: "portfolio", icon: LayoutGrid },
  { seg: "/detail", key: "detail", icon: Zap },
  { seg: "/sensitivity", key: "sensitivity", icon: MapIcon },
  { seg: "/compare", key: "compare", icon: Layers },
  { seg: "/decision", key: "decision", icon: Scale },
  { seg: "/construction", key: "construction", icon: Columns2 },
  { seg: "/impact", key: "impact", icon: Leaf },
  { seg: "/reports", key: "reports", icon: MessageSquareWarning },
  { seg: "/commitments", key: "commitments", icon: FileText },
  { seg: "/team", key: "team", icon: Users },
] as const;

export type CorpParams = { org: string; region: string; project: string };

export function useCorpParams(): CorpParams & { base: string; apiBase: string } {
  const p = useParams<CorpParams>();
  const base = `/corp/${p.org}/${p.region}/${p.project}`;
  return { ...p, base, apiBase: `/api/corp/${p.org}/${p.region}/${p.project}` };
}

export function useScopes() {
  return useApi<Scope>("/api/corp/scopes");
}

function Switcher({ className }: { className?: string }) {
  const t = useTranslations("switcher");
  const role = useCode("orgRole");
  const { org, region, project, base } = useCorpParams();
  const pathname = usePathname();
  const router = useRouter();
  const { data } = useScopes();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const sub = pathname.slice(base.length);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const o = data?.organisations.find((x) => x.id === org);
  const regionName = (code: string) => (code === "all" ? t("allRegions") : t.has(`regions.${code}`) ? t(`regions.${code}`) : code);
  const proj = o?.projects.find((p) => p.id === project);
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const projects = useMemo(
    () => (o?.projects ?? []).filter((p) => (region === "all" || p.region === region) && match(p.name)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [o, region, q],
  );
  const go = (org2: string, region2: string, project2: string) => {
    setOpen(false);
    setQ("");
    router.push(`/corp/${org2}/${region2}/${project2}${sub}`);
  };

  const trigger = (label: string, value: string) => (
    <button
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      className="clay-btn flex min-w-[118px] shrink-0 items-center gap-3 rounded-control border border-white/80 bg-surface px-3 py-1.5 text-left transition hover:border-brand"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-caption text-ink-3">{label}</span>
        <span className="block max-w-[180px] truncate text-small font-semibold text-ink">{value}</span>
      </span>
      <ChevronDown className="size-4 text-ink-2" />
    </button>
  );

  return (
    <div ref={ref} className={cx("relative min-w-0", className)}>
      {/* P0-63: the three buttons scroll inside their own row on a small screen; the drop-down
          sits outside this scroll box so it is not clipped */}
      <div className="-my-1 flex items-center gap-2 overflow-x-auto px-0.5 py-1 [scrollbar-width:none]">
        {trigger(t("company"), o?.name ?? "…")}
        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
        {trigger(t("region"), regionName(region))}
        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
        {trigger(t("project"), project === "all" ? t("allProjects") : (proj?.name ?? project))}
      </div>
      {open && data ? (
        <div className="glass absolute top-full right-0 left-0 z-40 mt-2 max-h-[75vh] overflow-y-auto rounded-card border p-4 [--glass-alpha:0.9] sm:p-5 lg:right-auto lg:w-[min(860px,calc(100vw-300px))]">
          <label className="relative block">
            <span className="sr-only">{t("search")}</span>
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("search")}
              className={inputClass}
            />
            <Search className="absolute top-3 right-3 size-4 text-ink-3" aria-hidden />
          </label>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[1fr_0.8fr_1.4fr]">
            <div>
              <p className="mb-2 px-3 text-caption font-semibold text-ink-2">{t("company")}</p>
              {data.organisations
                .filter((x) => match(x.name))
                .map((x) => (
                  <Option
                    key={x.id}
                    selected={x.id === org}
                    icon={<LayoutGrid className="size-4" />}
                    title={x.name}
                    sub={`${role(x.role)} · ${t("projects", { n: x.projects.length })}`}
                    onClick={() => go(x.id, "all", "all")}
                  />
                ))}
            </div>
            <div>
              <p className="mb-2 px-3 text-caption font-semibold text-ink-2">{t("region")}</p>
              <Option
                selected={region === "all"}
                icon={<Globe className="size-4" />}
                title={t("allRegions")}
                sub={t("projects", { n: o?.projects.length ?? 0 })}
                onClick={() => go(org, "all", "all")}
              />
              {o?.regions.map((r) => (
                <Option
                  key={r.code}
                  selected={region === r.code}
                  icon={<MapPin className="size-4" />}
                  title={regionName(r.code)}
                  sub={t("projects", { n: r.projects })}
                  onClick={() => go(org, r.code, "all")}
                />
              ))}
            </div>
            <div className="max-h-[360px] overflow-y-auto">
              <p className="mb-2 px-3 text-caption font-semibold text-ink-2">{t("project")}</p>
              <Option
                selected={project === "all"}
                icon={<Layers className="size-4" />}
                title={t("allProjects")}
                sub={t("overview")}
                onClick={() => go(org, region, "all")}
              />
              {projects.map((p) => (
                <Option
                  key={p.id}
                  selected={project === p.id}
                  icon={<KindIcon kind={p.kind} />}
                  title={p.name}
                  sub={`${regionName(p.region)} · ${p.capacity_mw} MW`}
                  badge={p.alerts ? <Badge tone="red">{t("alerts", { n: p.alerts })}</Badge> : null}
                  onClick={() => go(org, p.region, p.id)}
                />
              ))}
            </div>
          </div>
          <p className="mt-4 text-caption text-ink-3">{t("note")}</p>
        </div>
      ) : null}
    </div>
  );
}

function Option({
  selected,
  icon,
  title,
  sub,
  badge,
  onClick,
}: {
  selected: boolean;
  icon: ReactNode;
  title: string;
  sub: string;
  badge?: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        "mb-1 flex w-full items-center gap-3 rounded-control px-3 py-2.5 text-left",
        selected ? "bg-brand-faint shadow-chip" : "hover:bg-white/70",
      )}
    >
      <span className="text-ink-2">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-small font-semibold text-ink">{title}</span>
        <span className="block truncate text-caption text-ink-3">{sub}</span>
      </span>
      {badge}
      {selected ? <Check className="size-4 text-brand" aria-hidden /> : null}
    </button>
  );
}

export function CorpShell({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.corp");
  const tc = useTranslations("common");
  const { base } = useCorpParams();
  const pathname = usePathname();
  const { error } = useScopes();
  const [open, setOpen] = useState(false);
  const active = (seg: string) => (seg === "" ? pathname === base : pathname.startsWith(base + seg));
  return (
    <div className="flex min-h-screen">
      <aside className="glass sticky top-3 m-3 mr-0 hidden h-[calc(100vh-1.5rem)] w-[248px] shrink-0 flex-col rounded-[26px] border px-4 py-5 lg:flex">
        <Link href="/" className="mb-6 px-2" aria-label="EcoListen">
          <Logo />
        </Link>
        <nav aria-label={tc("mainNav")} className="flex flex-col gap-1">
          {CORP_NAV.map(({ seg, key, icon: Icon }) => (
            <Link
              key={key}
              href={base + seg}
              aria-current={active(seg) ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-control px-3.5 py-3 text-body font-semibold",
                active(seg) ? "bg-brand-soft text-brand shadow-chip" : "text-ink-2 hover:bg-white/70 hover:text-ink",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {t(key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <PersonaCard />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* P0-63: below lg the side bar gives way to a menu button; below xl the switcher takes its own row */}
        <header className="glass sticky top-3 z-30 mx-3 mt-3 flex min-h-[72px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] border px-4 py-3 sm:px-5 lg:gap-x-4">
          <button
            className="clay-btn inline-flex size-10 shrink-0 items-center justify-center rounded-control border border-white/80 bg-surface transition lg:hidden"
            aria-label={tc("menu")}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Link href="/" aria-label="EcoListen" className="hidden sm:block lg:hidden">
            <Logo />
          </Link>
          <Switcher className="order-last basis-full xl:order-none xl:basis-0 xl:flex-1" />
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <SampleBadge />
            <Suspense>
              <LangSwitch />
            </Suspense>
            <Bell className="hidden size-5 text-ink-2 sm:block" aria-hidden />
          </div>
          {open ? (
            <nav aria-label={tc("mainNav")} className="order-last grid max-h-[70vh] basis-full gap-1 overflow-y-auto border-t border-white/70 pt-3 lg:hidden">
              {CORP_NAV.map(({ seg, key, icon: Icon }) => (
                <Link
                  key={key}
                  href={base + seg}
                  onClick={() => setOpen(false)}
                  aria-current={active(seg) ? "page" : undefined}
                  className={cx(
                    "flex items-center gap-3 rounded-control px-3 py-2.5 font-semibold",
                    active(seg) ? "bg-brand-soft text-brand shadow-chip" : "text-ink-2 hover:bg-white/70 hover:text-ink",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  {t(key)}
                </Link>
              ))}
              <div className="mt-2">
                <PersonaCard />
              </div>
            </nav>
          ) : null}
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 sm:py-7 xl:px-7">
          {error ? (
            <ErrorBox code={error.code} />
          ) : (
            <Suspense fallback={<Loading />}>{children}</Suspense>
          )}
        </main>
      </div>
    </div>
  );
}

