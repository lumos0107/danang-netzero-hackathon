"use client";

import { Clock, MessageSquareWarning, PenLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { DocList } from "@/components/docs";
import { KindIcon, PrecisionBadge, ReportStatusBadge, StageBadge, useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { ResidentPage } from "@/components/shell/ResidentShell";
import {
  Badge,
  ButtonLink,
  Card,
  cx,
  Empty,
  ErrorBox,
  KV,
  Loading,
  Notice,
  SampleBadge,
  SimulatedBadge,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { ProjectDetail } from "@/lib/types";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations("project");
  const kind = useCode("kind");
  const region = useCode("regionName");
  const fmt = useFmt();
  const { data: p, error } = useApi<ProjectDetail>(`/api/projects/${id}`);
  if (error) return <ResidentPage><ErrorBox code={error.code} /></ResidentPage>;
  if (!p) return <ResidentPage><Loading /></ResidentPage>;
  const reserve = p.communes_detail.find((c) => c.reserve)?.reserve;
  const days = fmt.daysLeft(p.comments_close);
  return (
    <ResidentPage>
      <nav aria-label={t("breadcrumb")} className="mb-2 text-small text-ink-3">
        <Link href="/" className="hover:underline">
          {t("map")}
        </Link>{" "}
        / {p.name}
      </nav>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-h1 font-bold">{p.name}</h1>
            <StageBadge stage={p.stage} />
            {reserve ? <Badge tone="red">{t("reserveBadge")}</Badge> : null}
            {p.is_sample ? <SampleBadge /> : null}
          </div>
          <p className="mt-1 text-body text-ink-3">
            {kind(p.kind)}
            {p.capacity_mw != null ? ` · ${fmt.number(p.capacity_mw, 1)} MW` : ""} · {region(p.region)}
            {p.owner ? ` · ${t("developer")}: ${p.owner.name}` : ""}
            {p.owner?.is_sample ? ` (${t("sampleOwner")})` : ""}
          </p>
        </div>
        <ButtonLink href={`/report?project=${p.id}`} variant="secondary">
          <MessageSquareWarning className="size-4" /> {t("reportHere")}
        </ButtonLink>
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_400px]">
        <div className="flex flex-col gap-5">
          <div className="relative h-[280px] overflow-hidden rounded-card border border-line shadow-card">
            <MapView
              region={p.region}
              className="absolute inset-0"
              center={[p.lon, p.lat]}
              zoom={10.5}
              pins={[{ id: p.id, lon: p.lon, lat: p.lat, kind: p.kind, precision: p.location_precision, title: p.name, selected: true }]}
            />
          </div>
          <Card title={t("where.title")} subtitle={t("where.subtitle")}>
            <StageTrack p={p} days={days} />
          </Card>
          <Card
            title={t("heard.title")}
            subtitle={t("heard.subtitle")}
            action={p.heard.some((h) => h.is_demo) ? <SimulatedBadge /> : null}
          >
            {p.heard.length ? (
              <ul className="divide-y divide-line">
                {p.heard.map((h) => (
                  <HeardRow key={h.code} label={h.label} start={h.start} state={h.state} />
                ))}
              </ul>
            ) : (
              <Empty>{p.recorders ? t("heard.none") : t("heard.noRecorders")}</Empty>
            )}
            <p className="mt-3 text-caption text-ink-3">{t("heard.note")}</p>
          </Card>
          <Card title={t("location.title")}>
            <div className="flex flex-wrap items-center gap-2">
              <PrecisionBadge precision={p.location_precision} />
              <span className="text-small text-ink-2">{t(`location.${p.location_precision}`)}</span>
            </div>
            <p className="mt-2 text-small text-ink-3">
              {t("location.source")}: {p.location_source}
            </p>
            <p className="mt-1 text-small text-ink-3">
              {t("location.data")}: {p.data_source}
            </p>
            <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {p.communes_detail.map((c) => (
                <li key={c.pcode} className="rounded-control bg-brand-faint px-3 py-2 text-small">
                  <span className="font-semibold">{c.name}</span>
                  <span className="block text-caption text-ink-3">
                    {t("location.treeCover", { pct: fmt.number(c.tree_cover_pct, 1) })}
                    {c.reserve ? ` · ${c.reserve}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="flex flex-col gap-5">
          <Card title={t("schedule.title")}>
            <KV label={t("schedule.hours")} value={p.work_hours ?? t("schedule.unknown")} />
            <KV label={t("schedule.quiet")} value={p.quiet_hours ?? "—"} last={!p.progress_pct} />
            {p.progress_pct != null ? <KV label={t("schedule.progress")} value={`${p.progress_pct}%`} last /> : null}
            {p.quiet_hours ? (
              <div className="mt-3">
                <Notice icon={<Clock className="size-4" />}>{t("schedule.quietNote")}</Notice>
              </div>
            ) : null}
          </Card>
          <Card title={t("docs.title")}>
            <DocList docs={p.documents} empty={t("docs.none")} />
            <ButtonLink href={`/documents?project=${p.id}`} variant="soft" className="mt-3 w-full">
              {t("docs.all")}
            </ButtonLink>
          </Card>
          <Card title={t("say.title")}>
            <p className="text-small text-ink-2">
              {days != null && days >= 0
                ? t("say.open", { date: fmt.dateLong(p.comments_close) })
                : t("say.closed")}
            </p>
            <div className="mt-4 grid gap-2">
              <ButtonLink href={`/report?project=${p.id}&category=other`}>
                <PenLine className="size-4" /> {t("say.comment")}
              </ButtonLink>
              <ButtonLink href={`/report?project=${p.id}`} variant="secondary">
                <MessageSquareWarning className="size-4" /> {t("reportHere")}
              </ButtonLink>
            </div>
          </Card>
          {p.reports.length ? (
            <Card title={t("reports.title")}>
              <ul className="divide-y divide-line">
                {p.reports.map((r) => (
                  <li key={r.code} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block text-caption text-ink-3">{r.code}</span>
                      <span className="block truncate text-small font-semibold">{r.title}</span>
                    </span>
                    <ReportStatusBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </ResidentPage>
  );
}

function StageTrack({ p, days }: { p: ProjectDetail; days: number | null }) {
  const t = useTranslations("project.where");
  const order = ["candidate", "planned", "building", "operating"];
  const at = p.stage === "on_hold" ? 1 : order.indexOf(p.stage);
  const steps = [
    { key: "survey", sub: at >= 1 ? t("done") : t("planned") },
    {
      key: "comments",
      sub: days != null && days >= 0 ? t("openDays", { n: days }) : at >= 2 ? t("done") : t("notYet"),
    },
    {
      key: "construction",
      sub: p.stage === "building" ? t("progress", { pct: p.progress_pct ?? 0 }) : at > 2 ? t("done") : t("notYet"),
    },
    { key: "operation", sub: p.stage === "operating" ? (p.commissioned ?? t("running")) : (p.expected_finish ?? t("notYet")) },
  ];
  const state = (i: number) => {
    if (p.stage === "operating") return "done";
    if (i === 1 && days != null && days >= 0) return "now";
    if (i < at) return "done";
    if (i === at) return "now";
    return "todo";
  };
  return (
    <>
      {p.stage === "on_hold" ? (
        <div className="mb-3">
          <Notice tone="amber">{t("onHold")}</Notice>
        </div>
      ) : null}
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.key}>
            <div
              className={cx(
                "h-1.5 rounded-full",
                state(i) === "done" ? "bg-brand" : state(i) === "now" ? "bg-amber" : "bg-moss",
              )}
            />
            <p className="mt-2 text-small font-semibold">{t(s.key)}</p>
            <p className="text-caption text-ink-3">{s.sub}</p>
          </li>
        ))}
      </ol>
    </>
  );
}

function HeardRow({ label, start, state }: { label: string; start: string; state: string }) {
  const t = useTranslations("project.heard");
  const lab = useCode("label");
  const fmt = useFmt();
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="inline-flex size-10 items-center justify-center rounded-control bg-brand-faint text-brand">
        <KindIcon kind={label === "gibbon" || label === "dolphin" ? label : label === "loud_sound" ? "alert" : "recorder"} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold">{lab(label)}</span>
        <span className="block text-small text-ink-3">
          {fmt.dateTime(start)} · {t("zoneOnly")}
        </span>
      </span>
      <Badge tone={state === "confirmed" ? "green" : "amber"}>{t(`state.${state}`)}</Badge>
    </li>
  );
}
