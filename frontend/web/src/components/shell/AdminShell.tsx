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
  MessageSquareWarning,
  Mic,
  Radio,
  Search,
  TriangleAlert,
  Users,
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
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col bg-brand-dark px-4 py-5 text-white md:flex">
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
                active(href) ? "bg-brand text-white" : "text-white/85 hover:bg-white/10",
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
        <header className="sticky top-0 z-30 flex min-h-[68px] items-center gap-3 border-b border-line bg-surface/95 px-6 backdrop-blur">
          <span className="inline-flex items-center gap-2 rounded-control border border-line-strong px-3.5 py-2 text-small font-semibold">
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
              className="w-full rounded-control border border-line-strong py-2 pr-3 pl-9 text-small placeholder:text-ink-3 focus:border-brand focus:outline-none"
            />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <SampleBadge />
            <Suspense>
              <LangSwitch />
            </Suspense>
            <Bell className="size-5 text-ink-2" aria-hidden />
          </div>
        </header>
        <main className="min-w-0 flex-1 px-6 py-7 xl:px-7">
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
