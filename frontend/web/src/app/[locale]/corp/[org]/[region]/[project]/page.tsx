"use client";

import { AlertTriangle, ChevronDown, Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useCorpApi, useDue, useSeedText } from "@/components/corp";
import { StageBadge, useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { useCorpParams } from "@/components/shell/CorpShell";
import { Badge, Button, Card, cx, ErrorBox, inputClass, Loading, PageHeader, Stat, Table, Td } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import type { PortfolioProject, Region } from "@/lib/types";

type Portfolio = {
  projects: PortfolioProject[];
  stats: {
    projects: number;
    regions: number;
    by_stage: Record<string, number>;
    open_reports: number;
    alerts: number;
    overdue: number;
  };
};

/** D1: every project of the company, in every region the switcher allows. */
export default function PortfolioPage() {
  const t = useTranslations("corp.portfolio");
  const stage = useCode("stage");
  const kind = useCode("kind");
  const region = useCode("regionName");
  const due = useDue();
  const ctext = useSeedText("commitmentText");
  const router = useRouter();
  const { org } = useCorpParams();
  const { data, error, reload } = useCorpApi<Portfolio>("portfolio");
  const { data: regions } = useApi<Region[]>("/api/regions");
  const [needsAction, setNeedsAction] = useState(false);
  const [stageFilter, setStageFilter] = useState("all");

  const rows = useMemo(
    () =>
      (data?.projects ?? []).filter(
        (p) =>
          (!needsAction || p.open_reports + p.alerts + p.overdue > 0) &&
          (stageFilter === "all" || p.stage === stageFilter),
      ),
    [data, needsAction, stageFilter],
  );

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const s = data.stats;
  const late = data.projects.find((p) => p.overdue > 0);
  const byRegion = (regions ?? []).filter((r) => data.projects.some((p) => p.region === r.code));

  const exportCsv = () => {
    const head = ["project", "region", "stage", "capacity_mw", "open_reports", "alerts", "overdue", "next_deadline"];
    const lines = data.projects.map((p) =>
      [p.name, p.region, p.stage, p.capacity_mw ?? "", p.open_reports, p.alerts, p.overdue, p.next_deadline?.due ?? ""]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob(["\ufeff" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ecolisten-portfolio-${org}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download className="size-4" aria-hidden />
            {t("export")}
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t("stats.projects", { n: s.regions })}
          value={s.projects}
          hint={Object.entries(s.by_stage)
            .map(([k, n]) => `${n} ${stage(k).toLowerCase()}`)
            .join(", ")}
        />
        <Stat label={t("stats.reports")} value={s.open_reports} tone={s.open_reports ? "amber" : "ink"} hint={t("stats.reportsHint")} />
        <Stat label={t("stats.alerts")} value={s.alerts} tone={s.alerts ? "red" : "ink"} hint={t("stats.alertsHint")} />
        <Stat
          label={t("stats.overdue")}
          value={s.overdue}
          tone={s.overdue ? "red" : "ink"}
          hint={late?.next_deadline ? `${late.name} · ${ctext(late.next_deadline.title)}` : t("stats.overdueNone")}
        />
      </div>

      <div className={cx("mt-5 grid gap-4", byRegion.length > 1 && "lg:grid-cols-2")}>
        {byRegion.map((r) => {
          const ps = data.projects.filter((p) => p.region === r.code);
          return (
            <Card
              key={r.code}
              title={region(r.code)}
              action={<Badge>{t("projectsIn", { n: ps.length })}</Badge>}
              className="overflow-hidden"
            >
              <MapView
                region={r.code}
                className="h-[240px] overflow-hidden rounded-control"
                center={r.center}
                zoom={r.zoom}
                fit
                pins={ps.map((p) => ({
                  id: p.id,
                  lon: p.lon,
                  lat: p.lat,
                  kind: p.alerts || p.overdue ? "alert" : p.kind,
                  precision: p.location_precision,
                  title: p.name,
                  onClick: () => router.push(`/corp/${org}/${p.region}/${p.id}/detail`),
                }))}
              />
            </Card>
          );
        })}
      </div>

      <Card
        className="mt-5"
        pad={false}
        title={t("all")}
        action={
          <>
            <button
              type="button"
              aria-pressed={needsAction}
              onClick={() => setNeedsAction((v) => !v)}
              className={cx(
                "flex items-center gap-2 rounded-control px-4 py-2.5 text-small font-semibold",
                needsAction ? "bg-brand text-white" : "bg-brand-soft text-brand",
              )}
            >
              <AlertTriangle className="size-4" aria-hidden />
              {t("needsAction")}
            </button>
            <label className="relative">
              <span className="sr-only">{t("stage")}</span>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className={cx(inputClass, "appearance-none py-2.5 pr-9")}
              >
                <option value="all">{t("allStages")}</option>
                {Object.keys(s.by_stage).map((k) => (
                  <option key={k} value={k}>
                    {stage(k)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-ink-2" aria-hidden />
            </label>
          </>
        }
      >
        <div className="px-2 pb-2">
          <Table
            head={[t("col.project"), t("col.region"), t("col.stage"), t("col.reports"), t("col.alerts"), t("col.overdue"), t("col.next")]}
          >
            {rows.map((p) => (
              <tr
                key={p.id}
                onClick={() => router.push(`/corp/${org}/${p.region}/${p.id}/detail`)}
                className="cursor-pointer hover:bg-brand-faint"
              >
                <Td>
                  <p className="font-semibold text-ink">{p.name}</p>
                  <p className="text-caption text-ink-3">
                    {kind(p.kind)}
                    {p.capacity_mw ? ` · ${p.capacity_mw} MW` : ""}
                  </p>
                </Td>
                <Td>{region(p.region)}</Td>
                <Td>
                  <StageBadge stage={p.stage} />
                </Td>
                <Td>{p.open_reports ? <Badge tone="amber">{t("open", { n: p.open_reports })}</Badge> : 0}</Td>
                <Td>{p.alerts ? <Badge tone="red">{p.alerts}</Badge> : 0}</Td>
                <Td>{p.overdue ? <Badge tone="red">{p.overdue}</Badge> : 0}</Td>
                <Td className="text-ink-2">
                  {p.next_deadline ? `${due(p.next_deadline.due)} · ${ctext(p.next_deadline.title)}` : "—"}
                </Td>
              </tr>
            ))}
          </Table>
          {rows.length === 0 ? <p className="p-6 text-center text-small text-ink-3">{t("none")}</p> : null}
        </div>
      </Card>
    </>
  );
}
