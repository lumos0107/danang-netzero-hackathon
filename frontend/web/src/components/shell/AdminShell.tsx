"use client";

import {
  Bell,
  ChevronDown,
  FileText,
  GitBranch,
  History,
  LayoutGrid,
  Leaf,
  MapPin,
  Menu,
  MessageSquareWarning,
  Mic,
  Radio,
  Search,
  TriangleAlert,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type FormEvent, type ReactNode, Suspense, useState } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useMe } from "@/lib/persona";
import { LangSwitch, Logo } from "../domain";
import { cx, ErrorBox, Loading, SampleBadge } from "../ui";
import { PersonaCard } from "./PersonaCard";

const NAV = [
  { href: "/admin", key: "operations", icon: LayoutGrid },
  { href: "/admin/alerts", key: "alerts", icon: TriangleAlert },
  { href: "/admin/events", key: "events", icon: GitBranch },
  { href: "/admin/live", key: "live", icon: Mic },
  { href: "/admin/reports", key: "reports", icon: MessageSquareWarning },
  { href: "/admin/documents", key: "documents", icon: FileText },
  { href: "/admin/campaigns", key: "campaigns", icon: Leaf },
  { href: "/admin/devices", key: "devices", icon: Radio },
  { href: "/admin/users", key: "users", icon: Users },
  { href: "/admin/audit", key: "audit", icon: History },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.admin");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const { data: me, error } = useMe();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const search = (e: FormEvent) => {
    e.preventDefault();
    const code = q.trim().toUpperCase();
    if (/^AL-\d+$/.test(code)) router.push(`/admin/events/${code}`);
    else if (/^EL-\d+$/.test(code)) router.push(`/admin/reports?code=${code}`);
  };
  const staff = me && me.site === "admin";
  return (
    <div className="flex min-h-screen">
      <aside className="glass-dark sticky top-3 m-3 mr-0 hidden h-[calc(100vh-1.5rem)] w-[248px] shrink-0 flex-col rounded-[26px] border px-4 py-5 text-white [--glass-tint:rgb(23_61_42/0.9)] lg:flex">
        <Link href="/" className="mb-6 px-2" aria-label="EcoListen">
          <Logo light />
        </Link>
        <nav aria-label={tc("mainNav")} className="flex flex-col gap-1">
          {NAV.map(({ href, key, icon: Icon }) => (
            <Link
              key={key}
              href={href}
              aria-current={active(href) ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-control px-3.5 py-3 text-body font-semibold",
                active(href) ? "clay-btn bg-brand text-white" : "text-white/85 hover:bg-white/10",
              )}
            >
              <Icon className="size-5" aria-hidden />
              {t(key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <PersonaCard dark />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* P0-63: below lg the side bar gives way to a menu button; on phones the region moves into the menu */}
        <header className="glass sticky top-3 z-30 mx-3 mt-3 flex min-h-[64px] flex-wrap items-center gap-x-3 gap-y-2 rounded-[22px] border px-4 py-2.5 sm:px-5">
          <button
            className="clay-btn inline-flex size-10 shrink-0 items-center justify-center rounded-control border border-white/80 bg-surface transition lg:hidden"
            aria-label={tc("menu")}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <span className="clay hidden items-center gap-2 rounded-control border border-white/80 px-3.5 py-2 text-small font-semibold whitespace-nowrap sm:inline-flex">
            <MapPin className="size-4" aria-hidden />
            {tc("daNangRegion")}
            <ChevronDown className="size-4 text-ink-3" aria-hidden />
          </span>
          <form onSubmit={search} className="relative hidden w-[300px] lg:block" role="search">
            <Search className="absolute top-2.5 left-3 size-4 text-ink-3" aria-hidden />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tc("searchCode")}
              aria-label={tc("searchCode")}
              className="clay-in w-full rounded-control border border-line bg-cream py-2 pr-3 pl-9 text-small placeholder:text-ink-3 focus:border-brand focus:bg-surface focus:outline-none"
            />
          </form>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <SampleBadge />
            <Suspense>
              <LangSwitch />
            </Suspense>
            <Bell className="hidden size-5 text-ink-2 sm:block" aria-hidden />
          </div>
          {open ? (
            <nav aria-label={tc("mainNav")} className="order-last grid max-h-[70vh] basis-full gap-1 overflow-y-auto border-t border-white/70 pt-3 lg:hidden">
              <span className="clay mb-1 inline-flex w-fit items-center gap-2 rounded-control border border-white/80 px-3.5 py-2 text-small font-semibold whitespace-nowrap sm:hidden">
                <MapPin className="size-4" aria-hidden />
                {tc("daNangRegion")}
              </span>
              {NAV.map(({ href, key, icon: Icon }) => (
                <Link
                  key={key}
                  href={href}
                  onClick={() => setOpen(false)}
                  aria-current={active(href) ? "page" : undefined}
                  className={cx(
                    "flex items-center gap-3 rounded-control px-3 py-2.5 font-semibold",
                    active(href) ? "bg-brand-soft text-brand shadow-chip" : "text-ink-2 hover:bg-white/70 hover:text-ink",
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
          ) : !me ? (
            <Loading />
          ) : !staff ? (
            <ErrorBox code="staff_only" />
          ) : (
            <Suspense fallback={<Loading />}>{children}</Suspense>
          )}
        </main>
      </div>
    </div>
  );
}
