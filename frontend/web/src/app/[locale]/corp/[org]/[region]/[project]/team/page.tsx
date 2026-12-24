"use client";

import { useTranslations } from "next-intl";
import { useCorpApi } from "@/components/corp";
import { useCode } from "@/components/domain";
import { Avatar, Badge, Card, ErrorBox, KV, Loading, PageHeader, SampleBadge, type Tone } from "@/components/ui";
import { useFmt } from "@/lib/time";

type Team = {
  projects: { id: string; name: string }[];
  people: { id: string; name: string; initials: string; org: string | null; roles: Record<string, string> }[];
  focus: string | null;
  companies: { role: string; name: string; end: string | null }[];
};

const ROLE_TONE: Record<string, Tone> = {
  owner: "green",
  contractor: "blue",
  consultant: "purple",
  site_manager: "amber",
  view_only: "gray",
};

/** D10: one person can have a different role in each project. Invitations arrive with real accounts (phase 1). */
export default function TeamPage() {
  const t = useTranslations("corp.team");
  const role = useCode("corp.team.role");
  const orgRole = useCode("orgRole");
  const fmt = useFmt();
  const { data, error, reload } = useCorpApi<Team>("team");

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      <Card pad={false}>
        <div className="overflow-x-auto p-2">
          <table className="w-full min-w-[640px] border-collapse text-left text-small">
            <thead>
              <tr className="bg-brand-faint text-caption font-semibold text-ink-2">
                <th className="rounded-l-control px-4 py-3">{t("person")}</th>
                {data.projects.map((p) => (
                  <th key={p.id} className="px-4 py-3 last:rounded-r-control">
                    {p.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.people.map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      <Avatar initials={x.initials} />
                      <span>
                        <span className="block font-semibold text-ink">{x.name}</span>
                        <span className="block text-caption text-ink-3">{x.org ?? "—"}</span>
                      </span>
                    </span>
                  </td>
                  {data.projects.map((p) => (
                    <td key={p.id} className="px-4 py-3">
                      {x.roles[p.id] ? (
                        <Badge tone={ROLE_TONE[x.roles[p.id]] ?? "gray"}>{role(x.roles[p.id])}</Badge>
                      ) : (
                        <span className="text-ink-3">{t("noAccess")}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        {data.focus ? (
          <Card title={t("companies", { name: data.focus })}>
            {data.companies.map((c, i) => (
              <KV
                key={c.name}
                label={orgRole(c.role)}
                value={c.end ? t("until", { name: c.name, date: fmt.dateLong(c.end) }) : c.name}
                last={i === data.companies.length - 1}
              />
            ))}
          </Card>
        ) : null}
        <Card title={t("cannot.title")}>
          <KV label={t("cannot.scores")} value={t("cannot.scoresBy")} />
          <KV label={t("cannot.alerts")} value={t("cannot.alertsBy")} />
          <KV label={t("cannot.close")} value={t("cannot.closeBy")} />
          <KV label={t("cannot.locations")} value={t("cannot.locationsBy")} last />
        </Card>
      </div>
    </>
  );
}
