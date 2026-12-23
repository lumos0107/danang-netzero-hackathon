"use client";

import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCode } from "@/components/domain";
import { Avatar, Badge, Card, ErrorBox, Loading, PageHeader, SampleBadge, Table, Td } from "@/components/ui";
import { useApi } from "@/lib/api";
import type { Persona } from "@/lib/persona";

type Org = {
  id: string;
  name: string;
  kind: string;
  parent: string | null;
  regions: string[];
  projects: number;
  people: number;
  verified: boolean;
  is_sample: boolean;
};

const ROLES = ["resident", "developer", "ranger", "moderator", "administrator"] as const;
/** Who can do what, as the API enforces it (see the role checks in apps/api). */
const RIGHTS: Record<string, (typeof ROLES)[number][]> = {
  seePublic: ["resident", "developer", "ranger", "moderator", "administrator"],
  sendReport: ["resident", "developer", "ranger", "moderator", "administrator"],
  reopenReport: ["resident", "moderator"],
  reply: ["resident", "developer", "moderator"],
  confirmAlerts: ["moderator"],
  fieldResult: ["ranger", "moderator"],
  closeReports: ["moderator"],
  approveDocs: ["moderator"],
  changeScore: [],
};

/** A9: access comes from the link between a person, a company and a project. */
export default function UsersPage() {
  const t = useTranslations("users");
  const region = useCode("regionName");
  const role = useCode("role");
  const { data, error, reload } = useApi<{ organisations: Org[] }>("/api/admin/users");
  const { data: people } = useApi<Persona[]>("/api/personas");

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      <Card pad={false} title={t("orgs")}>
        <div className="px-2 pb-2">
          <Table head={[t("col.name"), t("col.type"), t("col.regions"), t("col.projects"), t("col.people"), t("col.status")]}>
            {data.organisations.map((o) => (
              <tr key={o.id}>
                <Td>
                  <p className="font-semibold text-ink">{o.name}</p>
                  {o.parent ? <p className="text-caption text-ink-3">{t("partOf", { name: o.parent })}</p> : null}
                </Td>
                <Td>{t(`kind.${o.kind}`)}</Td>
                <Td>{o.regions.length ? o.regions.map((r) => region(r)).join(", ") : "—"}</Td>
                <Td>{o.projects}</Td>
                <Td>{o.people}</Td>
                <Td>{o.verified ? <Badge tone="green">{t("verified")}</Badge> : <Badge tone="amber">{t("toVerify")}</Badge>}</Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>

      <Card className="mt-5" pad={false} title={t("rights.title")} subtitle={t("rights.subtitle")}>
        <div className="px-2 pb-2">
          <Table head={[t("rights.action"), ...ROLES.map((r) => role(r))]}>
            {Object.entries(RIGHTS).map(([k, who]) => (
              <tr key={k}>
                <Td>{t(`rights.${k}`)}</Td>
                {ROLES.map((r) => (
                  <Td key={r}>
                    {who.includes(r) ? (
                      <Check className="size-4 text-brand" aria-label={t("yes")} />
                    ) : (
                      <X className="size-4 text-ink-3" aria-label={t("no")} />
                    )}
                  </Td>
                ))}
              </tr>
            ))}
          </Table>
        </div>
      </Card>

      {people ? (
        <Card className="mt-5" pad={false} title={t("people")} subtitle={t("peopleHint")}>
          <div className="px-2 pb-2">
            <Table head={[t("col.person"), t("col.role"), t("col.orgs")]}>
              {people.map((p) => (
                <tr key={p.id}>
                  <Td>
                    <span className="flex items-center gap-3">
                      <Avatar initials={p.initials} />
                      <span className="font-semibold">{p.name}</span>
                    </span>
                  </Td>
                  <Td>{role(p.role)}</Td>
                  <Td>{p.orgs.map((o) => o.name).join(", ") || "—"}</Td>
                </tr>
              ))}
            </Table>
          </div>
        </Card>
      ) : null}
    </>
  );
}
