"use client";

import { Link2, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useCode } from "@/components/domain";
import { ClipPlayer } from "@/components/events/Clip";
import { DetectorNotice } from "@/components/events/Detector";
import { GraphLegend, ReviewActions, STEP_KEYS, StepGraph, StepList } from "@/components/events/EventFlow";
import {
  Badge,
  ButtonLink,
  Card,
  ErrorBox,
  Loading,
  Notice,
  PageHeader,
  Progress,
  Segmented,
  SimulatedBadge,
} from "@/components/ui";
import { useApi } from "@/lib/api";
import type { EventOut, Project } from "@/lib/types";

export default function EventPage() {
  const { code } = useParams<{ code: string }>();
  const t = useTranslations("event");
  const tc = useTranslations("clip");
  const label = useCode("label");
  const { data: ev, error, mutate } = useApi<EventOut>(`/api/events/${code}`, { refreshMs: 4000 });
  const { data: projects } = useApi<Project[]>("/api/projects");
  const [view, setView] = useState<"graph" | "list">("graph");
  if (error) return <ErrorBox code={error.code} />;
  if (!ev) return <Loading />;
  const pname = projects?.find((p) => p.id === ev.project_id)?.name ?? ev.project_id ?? "";
  const stepNo = ev.status === "open" ? ev.step : ev.status === "closed" ? 7 : 4;
  const lastHash = ev.history?.at(-1)?.hash;
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={`${ev.code} · ${label(ev.label)} · ${pname}`}
        badges={ev.is_demo ? <SimulatedBadge /> : null}
        actions={
          <ButtonLink href={`/admin/alerts?code=${ev.code}`} variant="secondary">
            <TriangleAlert className="size-4" /> {t("back")}
          </ButtonLink>
        }
      />
      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-small font-semibold text-amber-ink">{t("lifeCycle")}</p>
                <Badge tone={ev.status === "false_alarm" ? "red" : ev.status === "closed" ? "green" : "amber"} className="mt-1">
                  {ev.status === "false_alarm"
                    ? t("statusFalse")
                    : ev.status === "closed"
                      ? t("statusClosed")
                      : t("stepOf", { n: stepNo, name: t(`steps.${STEP_KEYS[stepNo - 1]}`) })}
                </Badge>
              </div>
              <div className="flex items-center gap-3">
                <Segmented
                  label={t("view")}
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "graph", label: t("graphView") },
                    { value: "list", label: t("listView", { n: 7 }) },
                  ]}
                />
                <Badge tone="gray">{t("percent", { n: ev.progress })}</Badge>
              </div>
            </div>
            <div className="mt-4">
              <Progress value={ev.progress} />
            </div>
            {view === "graph" ? (
              <>
                <div className="mt-5 mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-h2 font-bold">{t("fromSound")}</h2>
                  <GraphLegend />
                </div>
                <div className="rounded-tile border border-line bg-page p-3">
                  <StepGraph ev={ev} />
                </div>
              </>
            ) : (
              <div className="mt-5">
                <StepList ev={ev} />
              </div>
            )}
          </Card>
          <Card title={tc("title")}>
            <ClipPlayer ev={ev} />
          </Card>
          {view === "graph" ? (
            <Card title={t("soFar")}>
              <StepList ev={ev} />
            </Card>
          ) : null}
        </div>
        <div className="flex flex-col gap-5">
          <Card title={t("decide")}>
            <ReviewActions ev={ev} onDone={mutate} />
          </Card>
          <Card title={t("log")}>
            {ev.chain_ok ? (
              <Notice tone="green" icon={<ShieldCheck className="size-4" />}>
                {t("chainOk")}
              </Notice>
            ) : (
              <Notice tone="red" icon={<ShieldAlert className="size-4" />}>
                {t("chainBroken")}
              </Notice>
            )}
            {lastHash ? (
              <p className="mt-3 flex items-center gap-1.5 text-caption break-all text-ink-3">
                <Link2 className="size-3 shrink-0" aria-hidden />
                <code>{lastHash}</code>
              </p>
            ) : null}
            <p className="mt-2 text-caption text-ink-3">{ev.status === "open" ? t("lockNote") : t("lockedNote")}</p>
          </Card>
          <DetectorNotice detector={ev.detector} />
        </div>
      </div>
    </>
  );
}
