"use client";

import { Info, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, Suspense, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { LangSwitch, Logo } from "../domain";
import { buttonClass, cx, SampleBadge } from "../ui";
import { RESIDENT_NAV as NAV } from "./residentNav";

export function ResidentShell({ children }: { children: ReactNode }) {
  const t = useTranslations("nav.resident");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <div className="flex min-h-screen flex-col">
      <header className="glass sticky top-0 z-30 border-b">
        <div className="flex h-[72px] items-center gap-6 px-4 md:px-8">
          <Link href="/" aria-label="EcoListen">
            <Logo />
          </Link>
          <nav aria-label={tc("mainNav")} className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className={cx(
                  "rounded-control px-3 py-2 text-body font-semibold whitespace-nowrap transition-colors",
                  active(n.href) ? "bg-brand-soft text-brand shadow-chip" : "text-ink-2 hover:bg-white/70 hover:text-ink",
                )}
              >
                {t(n.key)}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden lg:contents">
              {/* icon only between lg and xl, where the text would push the tabs onto two lines */}
              <Link
                href="/about"
                aria-label={t("about")}
                title={t("about")}
                className="inline-flex items-center rounded-control px-2 py-2 text-small font-semibold text-ink-2 hover:bg-white/70 hover:text-ink"
              >
                <Info className="size-5 xl:hidden" aria-hidden />
                <span className="hidden xl:inline">{t("about")}</span>
              </Link>
            </span>
            <span className="hidden sm:contents">
              <SampleBadge />
            </span>
            <Suspense>
              <LangSwitch />
            </Suspense>
            <span className="hidden sm:contents">
              <Link href="/signin" className={buttonClass("secondary")}>
                {tc("signIn")}
              </Link>
            </span>
            <button
              className="clay-btn inline-flex size-10 items-center justify-center rounded-control border border-white/80 bg-surface transition lg:hidden"
              aria-label={tc("menu")}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open ? (
          <nav aria-label={tc("mainNav")} className="grid gap-1 border-t border-white/70 px-4 py-3 lg:hidden">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={cx(
                  "rounded-control px-3 py-2.5 font-semibold",
                  active(n.href) ? "bg-brand-soft text-brand" : "text-ink-2",
                )}
              >
                {t(n.key)}
              </Link>
            ))}
            <Link href="/signin" onClick={() => setOpen(false)} className="rounded-control px-3 py-2.5 font-semibold">
              {tc("signIn")}
            </Link>
            <Link href="/about" onClick={() => setOpen(false)} className="rounded-control px-3 py-2.5 font-semibold text-ink-2">
              {t("about")}
            </Link>
          </nav>
        ) : null}
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}

/** Standard page width and padding for resident pages (the map page is full-bleed). */
export function ResidentPage({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-[1320px] px-4 py-8 md:px-8">{children}</div>;
}
