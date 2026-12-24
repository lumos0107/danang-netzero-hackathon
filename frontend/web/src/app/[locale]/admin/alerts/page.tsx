"use client";

import { GitBranch, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useCode } from "@/components/domain";
import { ClipPlayer } from "@/components/events/Clip";
import { DetectorNotice, MeasureBars } from "@/components/events/Detector";
import { ReviewActions } from "@/components/events/EventFlow";
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  cx,
  Empty,
  ErrorBox,
  KV,
  Loading,
  PageHeader,
  SimulatedBadge,
  type Tone,
} from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { ApiError, postJson, useApi } from "@/lib/api";
import { toDate, useFmt } from "@/lib/time";
import type { EventOut, Project } from "@/lib/types";

const URGENCY: Record<string, Tone> = { high: "red", medium: "amber", low: "gray" };

export default function AlertsPage() {
  return (
    <Suspense>
      <Alerts />
    </Suspense>
  );
}

function Alerts() {
  const t = useTranslations("alerts");
  const label = useCode("label");
  const fmt = useFmt();
  const router = useRouter();
  const search = useSearchParams();
  const { data, error, reload } = useApi<EventOut[]>("/api/admin/alerts", { refreshMs: 5000 });
  const { data: projects } = useApi<Project[]>("/api/projects");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string>();
  const pname = (id: string | null) => projects?.find((p) => p.id === id)?.name ?? id ?? "";
  const list = (data ?? []).filter((e) => e.step === 4);
  const later = (data ?? []).filter((e) => e.step > 4);
  const code = search.get("code") ?? list[0]?.code ?? later[0]?.code;
  const sample = async () => {
    setBusy(true);
    setFailed(undefined);
    try {
      const ev = await postJson<EventOut>("/api/events/sample", { region: "da-nang", station_id: "MIC-LAPTOP" });
      reload();
      router.push(`/admin/alerts?code=${ev.code}`);
    } catch (e) {
      setFailed(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(false);
    }
  };
  if (error) return <ErrorBox code={error.code} />;
  if (!data) return <Loading />;
  const tile = (e: EventOut) => (
    <button
      key={e.code}
      onClick={() => router.push(`/admin/alerts?code=${e.code}`)}
      aria-pressed={e.code === code}
      className={cx(
        "w-full rounded-card border p-4 text-left transition-colors",
        e.code === code ? "border-brand bg-brand-faint" : "border-line bg-surface hover:border-line-strong",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-body font-semibold">{label(e.label)}</span>
        <Badge tone={URGENCY[e.urgency ?? "medium"]}>{t(`urgency.${e.urgency ?? "medium"}`)}</Badge>
      </span>
      <span className="mt-1 block text-small text-ink-3">
        {pname(e.project_id)} · {fmt.time(e.start)} · {e.code}
      </span>
      {e.step > 4 ? <span className="mt-1 block text-caption text-ink-2">{t("atStep", { n: e.step })}</span> : null}
    </button>
  );
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <Button variant="secondary" onClick={sample} busy={busy}>
              <Plus className="size-4" /> {t("sample")}
            </Button>
            {code ? (
              <ButtonLink href={`/admin/events/${code}`} variant="secondary">
                <GitBranch className="size-4" /> {t("process")}
              </ButtonLink>
            ) : null}
          </>
        }
      />
      {failed ? (
        <div className="mb-4">
          <ErrorBox code={failed} />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[290px_1fr_300px]">
        <div className="flex flex-col gap-3">
          {list.length ? list.map(tile) : <Empty>{t("empty")}</Empty>}
          {later.length ? <p className="mt-2 text-caption font-semibold text-ink-3">{t("later")}</p> : null}
          {later.map(tile)}
        </div>
        {code ? <AlertDetail key={code} code={code} pname={pname} onChange={reload} /> : null}
      </div>
    </>
  );
}

function AlertDetail({ code, pname, onChange }: { code: string; pname: (id: string | null) => string; onChange: () => void }) {
  const t = useTranslations("alerts");
  const label = useCode("label");
  const place = useCode("place");
  const step = useCode("stepState");
  const fmt = useFmt();
  const { data: ev, error, mutate } = useApi<EventOut>(`/api/events/${code}`);
  if (error) return <ErrorBox code={error.code} />;
  if (!ev) return <Loading />;
  const seconds = Math.max(1, Math.round(((toDate(ev.end)?.getTime() ?? 0) - (toDate(ev.start)?.getTime() ?? 0)) / 1000));
  return (
    <>
      <Card
        title={`${label(ev.label)} · ${pname(ev.project_id)}`}
        subtitle={t("meta", { station: ev.station, time: fmt.timeSec(ev.start), seconds })}
        action={
          <>
            {ev.is_demo ? <SimulatedBadge /> : null}
            <Badge tone={ev.status === "open" && ev.step === 4 ? "amber" : "green"}>
              {step(ev.status === "open" ? `s${ev.step}` : ev.status)}
            </Badge>
          </>
        }
      >
        <ClipPlayer ev={ev} />
        <div className="mt-5">
          <MeasureBars ev={ev} />
        </div>
        <div className="mt-4">
          <DetectorNotice detector={ev.detector} />
        </div>
      </Card>
      <div className="flex flex-col gap-5">
        <Card title={t("decision")}>
          <ReviewActions
            ev={ev}
            onDone={(next) => {
              mutate(next);
              onChange();
            }}
          />
        </Card>
        <Card title={t("linked")}>
          <KV label={t("reports")} value={ev.linked_reports.length ? ev.linked_reports.join(", ") : "—"} />
          <KV label={t("place")} value={place(ev.station_place)} />
          <KV label={t("windows")} value={ev.windows} />
          <KV label={t("nextActor")} value={ev.next_actor ? t(`actor.${ev.next_actor}`) : "—"} last />
        </Card>
      </div>
    </>
  );
}
