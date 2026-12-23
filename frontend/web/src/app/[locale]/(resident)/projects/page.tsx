"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { KindDot, PrecisionBadge, StageBadge, STAGE_TONE, useCode } from "@/components/domain";
import { ResidentPage } from "@/components/shell/ResidentShell";
import { Card, ErrorBox, inputClass, Loading, PageHeader, Table, Td } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Project } from "@/lib/types";

export default function ProjectsPage() {
  const t = useTranslations("projects");
  const stage = useCode("stage");
  const kind = useCode("kind");
  const region = useCode("regionName");
  const fmt = useFmt();
  const { data, error } = useApi<Project[]>("/api/projects");
  const [q, setQ] = useState("");
  const [st, setSt] = useState("all");
  const rows = useMemo(
    () =>
      (data ?? [])
        .filter((p) => st === "all" || p.stage === st)
        .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [data, q, st],
  );
  return (
    <ResidentPage>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Card pad={false} className="p-4">
        <div className="mb-4 flex flex-wrap gap-3">
          <label className="relative min-w-[240px] flex-1">
            <span className="sr-only">{t("search")}</span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className={inputClass} />
            <Search className="absolute top-3 right-3 size-4 text-ink-3" aria-hidden />
          </label>
          <select value={st} onChange={(e) => setSt(e.target.value)} className={`${inputClass} w-auto`} aria-label={t("stage")}>
            <option value="all">{t("allStages")}</option>
            {Object.keys(STAGE_TONE).map((s) => (
              <option key={s} value={s}>
                {stage(s)}
              </option>
            ))}
          </select>
        </div>
        {error ? <ErrorBox code={error.code} /> : null}
        {!data && !error ? <Loading /> : null}
        {data ? (
          <Table head={[t("project"), t("region"), t("stage"), t("capacity"), t("location"), t("reports")]}>
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-brand-faint/60">
                <Td>
                  <Link href={`/projects/${p.id}`} className="flex items-center gap-3 hover:underline">
                    <KindDot kind={p.kind} precision={p.location_precision} size={30} />
                    <span>
                      <span className="block font-semibold">{p.name}</span>
                      <span className="block text-caption text-ink-3">{kind(p.kind)}</span>
                    </span>
                  </Link>
                </Td>
                <Td>{region(p.region)}</Td>
                <Td>
                  <StageBadge stage={p.stage} />
                </Td>
                <Td>{p.capacity_mw != null ? `${fmt.number(p.capacity_mw, 1)} MW` : "—"}</Td>
                <Td>
                  <PrecisionBadge precision={p.location_precision} />
                </Td>
                <Td>{p.open_reports || "—"}</Td>
              </tr>
            ))}
          </Table>
        ) : null}
        <p className="mt-4 text-caption text-ink-3">{t("source")}</p>
      </Card>
    </ResidentPage>
  );
}
