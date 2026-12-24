"use client";

import { LayoutGrid, ShieldCheck, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCode } from "@/components/domain";
import { ResidentPage } from "@/components/shell/ResidentShell";
import { Avatar, Button, Card, Notice } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { clearPersona, type Persona, setPersona } from "@/lib/persona";

export default function SignInPage() {
  const t = useTranslations("signin");
  const role = useCode("role");
  const router = useRouter();
  const { data } = useApi<Persona[]>("/api/personas");
  const corp = (data ?? []).filter((p) => p.site === "corp");
  const staff = (data ?? []).filter((p) => p.site === "admin");
  const pick = (p: Persona) => {
    setPersona(p.id);
    router.push(p.site === "corp" ? "/corp" : "/admin");
  };
  const list = (people: Persona[]) => (
    <ul className="mt-4 flex flex-col gap-2">
      {people.map((p) => (
        <li key={p.id}>
          <button
            onClick={() => pick(p)}
            className="flex w-full items-center gap-3 rounded-control border border-line-strong px-3 py-2.5 text-left hover:border-brand hover:bg-brand-faint"
          >
            <Avatar initials={p.initials} />
            <span className="min-w-0 flex-1">
              <span className="block text-small font-semibold">{t("as", { name: p.name })}</span>
              <span className="block truncate text-caption text-ink-3">
                {role(p.role)}
                {p.orgs[0] ? ` · ${p.orgs[0].name}` : ""}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <ResidentPage>
      <div className="py-6 text-center">
        <h1 className="text-display font-bold">{t("title")}</h1>
        <p className="mt-2 text-body text-ink-3">{t("subtitle")}</p>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card>
          <UserRound className="size-8 text-brand" aria-hidden />
          <h2 className="mt-3 text-h2 font-bold">{t("resident.title")}</h2>
          <p className="mt-2 text-small text-ink-2">{t("resident.text")}</p>
          <Button
            className="mt-4 w-full"
            onClick={() => {
              clearPersona();
              router.push("/");
            }}
          >
            {t("resident.open")}
          </Button>
        </Card>
        <Card>
          <LayoutGrid className="size-8 text-brand" aria-hidden />
          <h2 className="mt-3 text-h2 font-bold">{t("developer.title")}</h2>
          <p className="mt-2 text-small text-ink-2">{t("developer.text")}</p>
          {list(corp)}
        </Card>
        <Card>
          <ShieldCheck className="size-8 text-brand" aria-hidden />
          <h2 className="mt-3 text-h2 font-bold">{t("staff.title")}</h2>
          <p className="mt-2 text-small text-ink-2">{t("staff.text")}</p>
          {list(staff)}
        </Card>
      </div>
      <div className="mx-auto mt-6 max-w-[760px]">
        <Notice tone="amber">{t("fake")}</Notice>
      </div>
    </ResidentPage>
  );
}
