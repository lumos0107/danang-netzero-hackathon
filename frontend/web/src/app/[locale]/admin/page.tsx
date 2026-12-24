"use client";

import { ArrowRight, ChevronRight, FileText, Mic, Radio, TriangleAlert, MessageSquareWarning } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { useCode } from "@/components/domain";
import { MapView, type Pin } from "@/components/map/MapView";
import { Badge, ButtonLink, Card, ErrorBox, Loading, PageHeader, Progress, SimulatedBadge, Stat, type Tone } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { MapData } from "@/lib/types";

type QueueItem = {
  type: "event" | "report" | "document" | "station";
  code: string;
  label?: string;
  title?: string;
  project_id?: string | null;
  at?: string;
  score?: number;
  detector?: string;
  urgency: "high" | "medium" | "low";
  is_demo?: boolean;
};

type Ops = {
  alerts_to_check: number;
  oldest_alert_min: number | null;
  reports_to_check: number;
  documents_to_approve: number;
  recorders_online: number;
  recorders_total: number;
  offline: string[];
  queue: QueueItem[];
  map: { type: string; code: string; project_id: string | null }[];
};

const URGENCY: Record<string, Tone> = { high: "red", medium: "amber", low: "gray" };

function queueHref(q: QueueItem) {
  if (q.type === "event") return `/admin/alerts?code=${q.code}`;
  if (q.type === "report") return `/admin/reports?code=${q.code}`;
  if (q.type === "document") return "/admin/documents";
  return "/admin/devices";
}

export default function OperationsPage() {
  const t = useTranslations("ops");
  const label = useCode("label");
  const cat = useCode("reportCategory");
  const fmt = useFmt();
  const { data, error } = useApi<Ops>("/api/admin/operations", { refreshMs: 10_000 });
  const { data: map } = useApi<MapData>("/api/map?region=da-nang");
  const pins: Pin[] = useMemo(() => {
    const where = new Map((map?.projects ?? []).map((p) => [p.id, p]));
    return (data?.map ?? [])
      .map((m) => {
        const p = m.project_id ? where.get(m.project_id) : undefined;
        if (!p) return null;
        return {
          id: m.code,
          lon: p.lon,
          lat: p.lat,
          kind: m.type === "event" ? "alert" : m.type === "report" ? "report" : "recorder",
          precision: p.location_precision,
          title: `${m.code} · ${p.name}`,
        } as Pin;
      })
      .filter(Boolean) as Pin[];
  }, [data, map]);
  if (error) return <ErrorBox code={error.code} />;
  if (!data) return <Loading />;
  const pname = (id?: string | null) => map?.projects.find((p) => p.id === id)?.name ?? id ?? "";
  const first = data.queue[0];
  const online = data.recorders_total ? (data.recorders_online / data.recorders_total) * 100 : 0;
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <ButtonLink href="/admin/live">
            <Mic className="size-4" /> {t("startDemo")}
          </ButtonLink>
        }
      />
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t("alerts")}
          value={data.alerts_to_check}
          tone="red"
          hint={data.oldest_alert_min != null ? t("oldest", { min: data.oldest_alert_min }) : t("none")}
        />
        <Stat label={t("reports")} value={data.reports_to_check} tone="amber" hint={t("reportsHint")} />
        <Stat label={t("documents")} value={data.documents_to_approve} hint={t("documentsHint")} />
        <Stat
          label={t("recorders")}
          value={`${data.recorders_online} / ${data.recorders_total}`}
          hint={data.offline.length ? t("offline", { ids: data.offline.join(", ") }) : t("allOnline")}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_410px]">
        <Card
          title={t("queue")}
          subtitle={t("queueHint")}
          action={
            first ? (
              <ButtonLink href={queueHref(first)} variant="soft">
                <ArrowRight className="size-4" /> {t("next")}
              </ButtonLink>
            ) : null
          }
        >
          <ul className="divide-y divide-line">
            {data.queue.map((q) => (
              <li key={`${q.type}-${q.code}`}>
                <Link href={queueHref(q)} className="flex items-center gap-4 py-3 hover:bg-brand-faint/50">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-control bg-page text-ink-2">
                    {q.type === "event" ? (
                      <TriangleAlert className="size-5" />
                    ) : q.type === "report" ? (
                      <MessageSquareWarning className="size-5" />
                    ) : q.type === "document" ? (
                      <FileText className="size-5" />
                    ) : (
                      <Radio className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-small font-semibold">
                      {q.type === "event"
                        ? `${label(q.label)} · ${pname(q.project_id)}`
                        : q.type === "report"
                          ? `${cat(q.label)} · ${q.code}`
                          : q.type === "station"
                            ? t("stationOffline", { id: q.code })
                            : (q.title ?? q.code)}
                    </span>
                    <span className="block truncate text-caption text-ink-3">
                      {q.at ? fmt.time(q.at) : ""}
                      {q.type === "event" ? ` · ${q.code}` : ""}
                      {q.type === "report" && q.title ? ` · ${q.title}` : ""}
                      {q.type !== "event" && q.project_id ? ` · ${pname(q.project_id)}` : ""}
                    </span>
                  </span>
                  {q.is_demo ? <SimulatedBadge /> : null}
                  <Badge tone={URGENCY[q.urgency]}>{t(`urgency.${q.urgency}`)}</Badge>
                  <ChevronRight className="size-4 text-ink-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex flex-col gap-5">
          <Card title={t("map")} pad={false}>
            <div className="relative mx-5 mb-5 h-[260px] overflow-hidden rounded-tile">
              <MapView region="da-nang" className="absolute inset-0" center={[107.9, 15.55]} zoom={8.2} pins={pins} interactive={false} fit />
            </div>
          </Card>
          <Card title={t("health")}>
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 flex justify-between text-small">
                  <span className="font-semibold">{t("recordersOnline")}</span>
                  <span className="text-ink-3">
                    {data.recorders_online} / {data.recorders_total}
                  </span>
                </div>
                <Progress value={online} tone={online < 80 ? "amber" : "green"} />
              </div>
              <p className="text-caption text-ink-3">{t("healthNote")}</p>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
