"use client";

import { CheckCircle2, Pause } from "lucide-react";
import { useTranslations } from "next-intl";
import { ChooseProject, useCorpApi, useSeedText } from "@/components/corp";
import { useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { useCorpParams } from "@/components/shell/CorpShell";
import { Card, cx, ErrorBox, KV, Loading, Notice, PageHeader, SampleBadge, SimulatedBadge } from "@/components/ui";
import { toDate, useFmt } from "@/lib/time";
import type { CorpDetail } from "@/lib/types";

/** Labels that stop work while a person checks them (sample rule set). */
const PAUSE_LABELS = new Set(["dolphin", "gibbon", "langur", "hornbill"]);
/** UK JNCC (2010) piling protocol: 30 min watch, 500 m zone, 20 min wait after the last detection. */
const MARINE = { watchMin: 30, zoneM: 500, waitMin: 20 };

/** D7: pauses during sensitive times. Pauses come from alerts a person confirms, never from the detector alone. */
export default function ConstructionPage() {
  const { project } = useCorpParams();
  if (project === "all") return <ChooseProject prefer={(p) => p.kind === "wind"} />;
  return <Construction />;
}

function Construction() {
  const t = useTranslations("corp.construction");
  const label = useCode("label");
  const kind = useCode("kind");
  const ctext = useSeedText("commitmentText");
  const fmt = useFmt();
  const { data: p, error, reload } = useCorpApi<CorpDetail>("detail", { refreshMs: 15_000 });

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!p) return <Loading />;
  const marine = p.kind === "wind";
  const pause = p.alerts.find((a) => a.status === "open" && PAUSE_LABELS.has(a.label));
  const restart = pause ? new Date((toDate(pause.start)?.getTime() ?? 0) + MARINE.waitMin * 60_000) : null;
  const [workFrom, workTo] = (p.work_hours ?? "").split("-");
  const [quietFrom, quietTo] = (p.quiet_hours ?? "").split("-");

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t(marine ? "subtitleMarine" : "subtitleLand", { name: p.name, kind: kind(p.kind) })}
        badges={p.is_sample ? <SampleBadge /> : null}
      />

      {pause ? (
        <section className="mb-5 flex flex-wrap items-center gap-4 rounded-card border border-red/60 bg-red-soft p-5">
          <span className="flex size-12 items-center justify-center rounded-control bg-red-ink text-white">
            <Pause className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="flex flex-wrap items-center gap-2 text-h1 font-bold text-red-ink">
              {t("paused")}
              {pause.is_demo ? <SimulatedBadge /> : null}
            </h2>
            <p className="text-body text-ink">
              {t("pausedText", { label: label(pause.label), time: fmt.time(pause.start), step: pause.step })}
            </p>
          </div>
          {marine && restart ? (
            <div className="text-right">
              <p className="text-small text-ink-2">{t("restart")}</p>
              {fmt.minutesSince(restart) ? (
                <p className="max-w-[220px] text-small font-semibold text-ink">{t("restartAfterCheck")}</p>
              ) : (
                <>
                  <p className="text-display font-bold text-ink">{fmt.time(restart)}</p>
                  <p className="text-caption text-ink-3">{t("restartHint", { n: MARINE.waitMin })}</p>
                </>
              )}
            </div>
          ) : null}
        </section>
      ) : (
        <section className="mb-5 flex items-center gap-4 rounded-card border border-leaf bg-brand-soft p-5">
          <CheckCircle2 className="size-8 text-brand" aria-hidden />
          <div>
            <h2 className="text-h2 font-bold text-brand">{t("clear")}</h2>
            <p className="text-small text-ink-2">{t("clearText")}</p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title={t("zone.title")} subtitle={marine ? t("zone.marine", { m: MARINE.zoneM }) : t("zone.land")}>
            <MapView
              region={p.region}
              className="h-[300px] overflow-hidden rounded-control"
              center={[p.lon, p.lat]}
              zoom={marine ? 12 : 10}
              zones={[
                marine
                  ? { id: "safety", lon: p.lon, lat: p.lat, radiusKm: MARINE.zoneM / 1000, tone: pause ? "red" : "green" }
                  : { id: "area", lon: p.zone.lon, lat: p.zone.lat, radiusKm: p.zone.radius_km, tone: pause ? "red" : "green" },
              ]}
              pins={[{ id: p.id, lon: p.lon, lat: p.lat, kind: p.kind, precision: p.location_precision, title: p.name }]}
            />
          </Card>

          <Card title={t("today.title")}>
            {p.work_hours ? (
              <>
                <div className="flex h-12 overflow-hidden rounded-control text-caption font-semibold">
                  <span className="flex flex-[5] items-center justify-center bg-moss text-ink-2">{t("today.off")}</span>
                  {quietFrom ? (
                    <span className="flex flex-[2] items-center justify-center bg-blue-soft text-blue-ink">{t("today.quiet")}</span>
                  ) : null}
                  <span
                    className={cx("flex flex-[10] items-center justify-center text-white", pause ? "bg-red-ink" : "bg-brand")}
                  >
                    {pause ? t("today.pause") : t("today.work")}
                  </span>
                  <span className="flex flex-[7] items-center justify-center bg-moss text-ink-2">{t("today.off")}</span>
                </div>
                <div className="mt-2 flex justify-between text-caption text-ink-3">
                  <span>00:00</span>
                  <span>{quietFrom}</span>
                  <span>{workFrom ?? quietTo}</span>
                  <span>{workTo}</span>
                  <span>24:00</span>
                </div>
              </>
            ) : (
              <p className="text-small text-ink-2">{marine ? t("today.marine", { n: MARINE.watchMin }) : t("today.none")}</p>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("log.title")}>
            {p.alerts.length === 0 ? <p className="text-small text-ink-3">{t("log.none")}</p> : null}
            <ol className="divide-y divide-line">
              {p.alerts.map((a) => (
                <li key={a.code} className="flex items-start gap-3 py-3">
                  <span className="w-12 shrink-0 text-small font-semibold text-ink">{fmt.time(a.start)}</span>
                  <span
                    className={cx("mt-1.5 size-2.5 shrink-0 rounded-full", a.status === "open" ? "bg-amber" : "bg-line-strong")}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block text-small font-semibold text-ink">
                      {t("log.heard", { label: label(a.label), code: a.code })}
                    </span>
                    <span className="block text-caption text-ink-3">
                      {a.status === "open" ? t("log.step", { n: a.step }) : t("log.closed")}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          <Card title={t("rules.title")}>
            {marine ? (
              <>
                <KV label={t("rules.watch")} value={t("rules.minutes", { n: MARINE.watchMin })} />
                <KV label={t("rules.zone")} value={`${MARINE.zoneM} m`} />
                <KV label={t("rules.wait")} value={t("rules.minutes", { n: MARINE.waitMin })} last />
                <Notice tone="amber" className="mt-3">
                  {t("rules.jncc")}
                </Notice>
              </>
            ) : (
              <>
                <KV label={t("rules.work")} value={p.work_hours ?? "—"} />
                <KV label={t("rules.quiet")} value={p.quiet_hours ?? "—"} last />
                {p.commitments
                  .filter((c) => c.checked_by === "recorders")
                  .map((c) => (
                    <p key={c.id} className="mt-2 text-caption text-ink-3">
                      {t("rules.source", { title: ctext(c.title), source: c.source })}
                    </p>
                  ))}
              </>
            )}
            <Notice className="mt-3">{t("rules.person")}</Notice>
          </Card>
        </div>
      </div>
    </>
  );
}
