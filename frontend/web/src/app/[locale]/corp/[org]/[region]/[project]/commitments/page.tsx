"use client";

import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { CommitmentBadge, useCorpApi, useDue, useSeedText } from "@/components/corp";
import { useDocTitle } from "@/components/docs";
import { DocStatusBadge, useCode } from "@/components/domain";
import { Card, ErrorBox, Loading, PageHeader, SampleBadge, Stat, Table, Td } from "@/components/ui";
import { useFmt } from "@/lib/time";
import type { Commitment, Doc } from "@/lib/types";

type Data = { commitments: (Commitment & { project_name: string })[]; documents: (Doc & { project_name: string | null })[] };

/** D9: every promise from the approved assessment and every document owed, across the selected projects. */
export default function CommitmentsPage() {
  const t = useTranslations("corp.commitments");
  const checkedBy = useCode("corp.checkedBy");
  const visibility = useCode("corp.visibility");
  const ctext = useSeedText("commitmentText");
  const due = useDue();
  const docTitle = useDocTitle();
  const fmt = useFmt();
  const { data, error, reload } = useCorpApi<Data>("commitments");

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const cs = data.commitments;
  const late = cs.filter((c) => c.status === "late");
  const onTrack = cs.filter((c) => c.status === "kept" || c.status === "in_progress");
  const now = new Date();
  const thisMonth = cs.filter((c) => {
    if (c.status === "due_soon") return true;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(c.due) ? new Date(c.due) : null;
    return !!d && c.status !== "late" && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const names = (xs: typeof cs) => [...new Set(xs.map((c) => c.project_name))].join(", ");

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={t("stats.active")} value={cs.length} hint={t("stats.inProjects", { n: new Set(cs.map((c) => c.project_id)).size })} />
        <Stat label={t("stats.onTrack")} value={onTrack.length} tone="green" hint={t("stats.onTrackHint")} />
        <Stat label={t("stats.month")} value={thisMonth.length} tone={thisMonth.length ? "amber" : "ink"} hint={names(thisMonth) || "—"} />
        <Stat
          label={t("stats.overdue")}
          value={late.length}
          tone={late.length ? "red" : "ink"}
          hint={late.map((c) => `${c.project_name} · ${ctext(c.title)}`).join("; ") || "—"}
        />
      </div>

      <Card className="mt-5" pad={false} title={t("list")}>
        <div className="px-2 pb-2">
          <Table head={[t("col.commitment"), t("col.project"), t("col.checkedBy"), t("col.due"), t("col.status")]}>
            {cs.map((c) => (
              <tr key={c.id}>
                <Td>
                  <p className="font-semibold text-ink">{ctext(c.title)}</p>
                  <p className="text-caption text-ink-3">{ctext(c.source)}</p>
                </Td>
                <Td>{c.project_name}</Td>
                <Td>{checkedBy(c.checked_by)}</Td>
                <Td>{due(c.due)}</Td>
                <Td>
                  <CommitmentBadge c={c} />
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>

      <Card className="mt-5" pad={false} title={t("docs")} subtitle={t("docsHint")}>
        <div className="px-2 pb-2">
          <Table head={[t("col.document"), t("col.project"), t("col.version"), t("col.updated"), t("col.status")]}>
            {data.documents.map((d) => (
              <tr key={d.id}>
                <Td>
                  <span className="flex items-start gap-3">
                    <FileText className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    <span>
                      <span className="block font-semibold text-ink">{docTitle(d)}</span>
                      <span className="block text-caption text-ink-3">
                        {d.fmt}
                        {d.size_mb ? ` · ${d.size_mb} MB` : ""}
                      </span>
                    </span>
                  </span>
                </Td>
                <Td>{d.project_name ?? "—"}</Td>
                <Td>
                  v{d.version} · {visibility(d.visibility)}
                </Td>
                <Td>{fmt.date(d.updated)}</Td>
                <Td>
                  <DocStatusBadge status={d.status} />
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
    </>
  );
}
