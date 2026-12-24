"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { clearPersona, useMe } from "@/lib/persona";
import { useCode } from "../domain";
import { Avatar, cx } from "../ui";

export function PersonaCard({ dark }: { dark?: boolean }) {
  const { data: me } = useMe();
  const t = useTranslations("common");
  const role = useCode("role");
  const router = useRouter();
  if (!me) return null;
  return (
    <div
      className={cx(
        "flex items-center gap-3 rounded-tile p-3",
        dark ? "bg-brand text-white shadow-chip" : "bg-brand-faint text-ink shadow-chip",
      )}
    >
      <Avatar initials={me.initials} dark={dark} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-small font-semibold">{me.name}</p>
        <p className={cx("truncate text-caption", dark ? "text-white/80" : "text-ink-3")}>
          {role(me.role)}
          {me.region ? ` · ${me.region === "da-nang" ? t("daNang") : me.region}` : ""}
        </p>
      </div>
      <button
        aria-label={t("signOut")}
        title={t("signOut")}
        onClick={() => {
          clearPersona();
          router.push("/signin");
        }}
        className={cx("rounded-control p-1.5", dark ? "hover:bg-white/10" : "hover:bg-moss")}
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}
