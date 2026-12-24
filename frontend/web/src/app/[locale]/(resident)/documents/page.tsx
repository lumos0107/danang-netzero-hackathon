"use client";

import { ExternalLink, FileText, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { useDocTitle } from "@/components/docs";
import { DocStatusBadge, useCode } from "@/components/domain";
import { ResidentPage } from "@/components/shell/ResidentShell";
import {
  Badge,
  ButtonLink,
  Card,
  ErrorBox,
  inputClass,
  Loading,
  PageHeader,
  SampleBadge,
  Table,
  Td,
} from "@/components/ui";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Doc, Project } from "@/lib/types";

export default function DocumentsPage() {
  return (
    <Suspense>
      <Documents />
    </Suspense>
  );
}

function Documents() {
  const t = useTranslations("documents");
  const kind = useCode("docKind");
  const title = useDocTitle();
  const fmt = useFmt();
  const search = useSearchParams();
  const { data: docs, error } = useApi<Doc[]>("/api/documents");
  const { data: projects } = useApi<Project[]>("/api/projects");
  const [project, setProject] = useState(search.get("project") ?? "all");
  const [q, setQ] = useState("");
  const pname = (id: string | null) => (id ? (projects?.find((p) => p.id === id)?.name ?? id) : t("wholeRegion"));
  const rows = useMemo(
    () =>
      (docs ?? [])
        .filter((d) => project === "all" || (d.project_id ?? "") === project)
        .filter((d) => !q || title(d).toLowerCase().includes(q.toLowerCase())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [docs, project, q],
  );
  const featured =
    rows.find((d) => d.status === "open_for_comments") ?? (docs ?? []).find((d) => d.status === "open_for_comments");
  const plan = (docs ?? []).find((d) => d.id === "plan-417");
  return (
    <ResidentPage>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      {error ? <ErrorBox code={error.code} /> : null}
      {!docs && !error ? <Loading /> : null}
      {docs ? (
        <>
          <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
            {featured ? (
              <Card
                title={<span className="text-h1">{title(featured)}</span>}
                action={
                  <>
                    {featured.is_sample ? <SampleBadge /> : null}
                    <DocStatusBadge status={featured.status} />
                  </>
                }
              >
                <div className="rounded-tile border border-leaf bg-brand-faint px-4 py-3">
                  <p className="text-caption font-semibold tracking-wide text-brand uppercase">{t("where")}</p>
                  <p className="text-h2 font-bold text-brand">{pname(featured.project_id)}</p>
                </div>
                {featured.summary ? (
                  <>
                    <h3 className="mt-5 text-h2 font-bold">{t("planned")}</h3>
                    <p className="mt-1 text-body text-ink-2">{t(`summary.${featured.summary}`)}</p>
                  </>
                ) : null}
                <div className="mt-5 grid grid-cols-1 gap-4 rounded-tile border border-line bg-page p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-h2 font-bold">{fmt.dateLong(featured.comments_close)}</p>
                    <p className="text-small font-semibold">{t("lastDay")}</p>
                    <p className="text-caption text-ink-3">{t("lastDayHint")}</p>
                  </div>
                  {featured.schedule ? (
                    <div>
                      <p className="text-h2 font-bold">{t(`schedule.${featured.schedule}`)}</p>
                      <p className="text-small font-semibold">{t("scheduleTitle")}</p>
                      <p className="text-caption text-ink-3">{t("scheduleHint")}</p>
                    </div>
                  ) : null}
                </div>
                <p className="mt-4 text-caption text-ink-3">
                  {t("commentCount", { n: featured.comments, answered: featured.answered })}
                </p>
              </Card>
            ) : (
              <div />
            )}
            <div className="flex flex-col gap-5">
              {featured ? (
                <Card title={t("say.title")} subtitle={t("say.by", { date: fmt.dateLong(featured.comments_close) })}>
                  <ButtonLink href={`/report?project=${featured.project_id}&category=other`} className="w-full">
                    {t("say.comment")}
                  </ButtonLink>
                  <p className="mt-3 text-caption text-ink-3">{t("say.public")}</p>
                </Card>
              ) : null}
              {plan ? (
                <Card title={t("plan.title")}>
                  <p className="text-small text-ink-2">{t("plan.text")}</p>
                  {plan.url ? (
                    <a
                      href={plan.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex items-center gap-2 text-small font-semibold text-brand underline"
                    >
                      <ExternalLink className="size-4" /> {t("plan.open")}
                    </a>
                  ) : null}
                </Card>
              ) : null}
            </div>
          </div>
          <Card title={t("all")} subtitle={t("allHint")}>
            <div className="mb-4 flex flex-wrap gap-3">
              <label className="relative min-w-[240px] flex-1">
                <span className="sr-only">{t("search")}</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className={inputClass} />
                <Search className="absolute top-3 right-3 size-4 text-ink-3" aria-hidden />
              </label>
              <select value={project} onChange={(e) => setProject(e.target.value)} className={`${inputClass} w-auto`} aria-label={t("project")}>
                <option value="all">{t("allProjects")}</option>
                {[...new Set((docs ?? []).map((d) => d.project_id))].map((id) => (
                  <option key={id ?? "region"} value={id ?? ""}>
                    {pname(id)}
                  </option>
                ))}
              </select>
            </div>
            <Table head={[t("document"), t("location"), t("type"), t("status"), t("updated")]}>
              {rows.map((d) => (
                <tr key={d.id}>
                  <Td>
                    <span className="flex items-center gap-3">
                      <FileText className="size-5 shrink-0 text-brand" aria-hidden />
                      <span>
                        {d.url ? (
                          <a href={d.url} target="_blank" rel="noreferrer" className="block font-semibold underline">
                            {title(d)}
                          </a>
                        ) : (
                          <span className="block font-semibold">{title(d)}</span>
                        )}
                        <span className="block text-caption text-ink-3">
                          {d.fmt}
                          {d.size_mb ? ` · ${fmt.number(d.size_mb, 1)} MB` : ""}
                        </span>
                      </span>
                    </span>
                  </Td>
                  <Td>{pname(d.project_id)}</Td>
                  <Td>{kind(d.kind)}</Td>
                  <Td>
                    <span className="flex flex-wrap gap-1.5">
                      <DocStatusBadge status={d.status} />
                      {d.is_sample ? <Badge tone="amber">{t("sample")}</Badge> : <Badge tone="green">{t("real")}</Badge>}
                    </span>
                  </Td>
                  <Td>{fmt.date(d.updated)}</Td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-caption text-ink-3">{t("sampleNote")}</p>
          </Card>
        </>
      ) : null}
    </ResidentPage>
  );
}
