"use client";

import { ChevronRight, Eye, MessageSquareReply, Scale } from "lucide-react";
import { useTranslations } from "next-intl";
import { AdviceBadge, ChooseProject, CommitmentBadge, LevelBadge, useCorpApi, useDue, useSeedText } from "@/components/corp";
import { DocList } from "@/components/docs";
import { StageBadge, useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { useCorpParams } from "@/components/shell/CorpShell";
import { Badge, ButtonLink, Card, ErrorBox, Loading, Notice, PageHeader, SimulatedBadge, Stat } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useFmt } from "@/lib/time";
import type { CorpDetail, Report } from "@/lib/types";

/** D3: one project, as its developer sees it. Recorder points and species points are never sent here. */
export default function CorpDetailPage() {
  const { project } = useCorpParams();
  if (project === "all") return <ChooseProject />;
  return <Detail />;
}

function Detail() {
  const t = useTranslations("corp.detail");
  const kind = useCode("kind");
  const orgRole = useCode("orgRole");
  const label = useCode("label");
  const place = useCode("place");
  const ctext = useSeedText("commitmentText");
  const due = useDue();
  const fmt = useFmt();
  const { base } = useCorpParams();
  const { data: p, error, reload } = useCorpApi<CorpDetail>("detail");
  const { data: reports } = useCorpApi<Report[]>("reports");

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!p) return <Loading />;

  const owner = p.companies.find((c) => c.role === "owner");
  const contractor = p.companies.find((c) => c.role === "contractor");
  const online = p.stations.filter((s) => s.online).length;
  const offline = p.stations.filter((s) => !s.online);
  const openAlerts = p.alerts.filter((a) => a.status === "open");
  const late = p.commitments.filter((c) => c.status === "late");
  const toAnswer = (reports ?? []).filter((r) => ["accepted", "being_fixed", "question", "reopened"].includes(r.status));

  const todo = [
    ...toAnswer.map((r) => ({
      key: r.code,
      title: t("todo.reply", { code: r.code }),
      hint: r.reply_due ? t("todo.due", { date: fmt.date(r.reply_due) }) : "",
      href: `${base}/reports?code=${r.code}`,
    })),
    ...late.map((c) => ({
      key: `c${c.id}`,
      title: t("todo.proof", { title: ctext(c.title) }),
      hint: t("todo.late", { n: Math.max(1, -(fmt.daysLeft(c.due) ?? 0)) }),
      href: `${base}/commitments`,
    })),
    ...offline.map((s) => ({
      key: s.id,
      title: t("todo.station", { id: s.id }),
      hint: t("todo.offline", { time: fmt.time(s.last_upload) }),
      href: "",
    })),
  ];

  return (
    <>
      <PageHeader
        title={p.name}
        badges={<StageBadge stage={p.stage} />}
        subtitle={[
          p.capacity_mw ? `${p.capacity_mw} MW` : null,
          kind(p.kind),
          p.communes.length ? t("communes", { n: p.communes.length }) : null,
          owner ? t("owner", { name: owner.name }) : null,
          contractor ? t("contractor", { name: contractor.name }) : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <ButtonLink variant="secondary" href={`/projects/${p.id}`}>
              <Eye className="size-4" aria-hidden />
              {t("publicPage")}
            </ButtonLink>
            <ButtonLink href={`${base}/reports`}>
              <MessageSquareReply className="size-4" aria-hidden />
              {t("replyReports")}
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t("stats.progress")}
          value={p.progress_pct != null ? `${p.progress_pct}%` : "—"}
          hint={p.expected_finish ? t("stats.finish", { when: p.expected_finish }) : undefined}
        />
        <Stat
          label={t("stats.sensitivity")}
          value={p.decision ? <LevelBadge level={p.decision.level} /> : "—"}
          hint={
            p.decision
              ? t("stats.range", { lo: p.decision.score_range[0].toFixed(2), hi: p.decision.score_range[1].toFixed(2) })
              : t("stats.notScored")
          }
        />
        <Stat
          label={t("stats.recorders")}
          value={`${online} / ${p.stations.length}`}
          tone={offline.length ? "amber" : "ink"}
          hint={offline[0] ? t("stats.offline", { id: offline[0].id, time: fmt.time(offline[0].last_upload) }) : t("stats.allOnline")}
        />
        <Stat
          label={t("stats.alerts")}
          value={openAlerts.length}
          tone={openAlerts.length ? "red" : "ink"}
          hint={t("stats.alertsHint")}
        />
      </div>

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title={t("site.title")} subtitle={t("site.subtitle")}>
            <MapView
              region={p.region}
              className="h-[300px] overflow-hidden rounded-control"
              center={[p.zone.lon, p.zone.lat]}
              zoom={10}
              zones={[{ id: "zone", lon: p.zone.lon, lat: p.zone.lat, radiusKm: p.zone.radius_km, tone: "green" }]}
              pins={[{ id: p.id, lon: p.lon, lat: p.lat, kind: p.kind, precision: p.location_precision, title: p.name }]}
            />
            <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {p.stations.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-control bg-brand-faint px-3 py-2 text-small">
                  <span>
                    <span className="font-semibold">{s.id}</span> · {place(s.place)}
                  </span>
                  {s.online ? (
                    <Badge tone="green">{t("site.online", { pct: s.battery_pct })}</Badge>
                  ) : (
                    <Badge tone="red">{t("site.offline")}</Badge>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card title={t("commitments.title")} subtitle={t("commitments.subtitle")}>
            <ul className="divide-y divide-line">
              {p.commitments.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-semibold text-ink">{ctext(c.title)}</p>
                    <p className="text-small text-ink-3">{t("commitments.due", { when: due(c.due) })}</p>
                  </div>
                  <CommitmentBadge c={c} />
                </li>
              ))}
            </ul>
            {p.commitments.length === 0 ? <p className="text-small text-ink-3">{t("commitments.none")}</p> : null}
          </Card>

          <Card title={t("alerts.title")} subtitle={t("alerts.subtitle")}>
            {p.alerts.length === 0 ? <p className="text-small text-ink-3">{t("alerts.none")}</p> : null}
            <ul className="divide-y divide-line">
              {p.alerts.map((a) => (
                <li key={a.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-ink">
                      {a.code} · {label(a.label)}
                    </p>
                    <p className="text-small text-ink-3">{fmt.dateTime(a.start)}</p>
                  </div>
                  <span className="flex items-center gap-2">
                    {a.is_demo ? <SimulatedBadge /> : null}
                    <Badge tone={a.status === "open" ? "amber" : "gray"}>
                      {a.status === "open" ? t("alerts.step", { n: a.step }) : t(`alerts.${a.status}`)}
                    </Badge>
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          <Card title={t("docs")}>
            <DocList docs={p.documents} empty={t("noDocs")} />
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("todo.title")}>
            {todo.length === 0 ? <p className="text-small text-ink-3">{t("todo.none")}</p> : null}
            <ol className="flex flex-col gap-2.5">
              {todo.map((x, i) => {
                const body = (
                  <>
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-amber-soft text-caption font-semibold text-amber-ink">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-small font-semibold text-ink">{x.title}</span>
                      <span className="block text-caption text-ink-3">{x.hint}</span>
                    </span>
                    {x.href ? <ChevronRight className="size-4 text-ink-2" aria-hidden /> : null}
                  </>
                );
                return (
                  <li key={x.key}>
                    {x.href ? (
                      <Link href={x.href} className="flex items-center gap-3 rounded-control border border-line px-3 py-3 hover:border-brand">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 rounded-control border border-line px-3 py-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </Card>

          {p.decision ? (
            <Card title={t("suggested.title")}>
              <AdviceBadge advice={p.decision.advice} />
              <p className="mt-3 text-small text-ink-2">{t(`suggested.${p.decision.advice}`)}</p>
              <ButtonLink variant="soft" href={`${base}/decision`} className="mt-4 w-full">
                <Scale className="size-4" aria-hidden />
                {t("suggested.reasons")}
              </ButtonLink>
            </Card>
          ) : (
            <Card title={t("rules.title")}>
              <dl className="text-small">
                <div className="flex justify-between border-b border-line py-2.5">
                  <dt className="text-ink-2">{t("rules.work")}</dt>
                  <dd className="font-semibold">{p.work_hours ?? "—"}</dd>
                </div>
                <div className="flex justify-between py-2.5">
                  <dt className="text-ink-2">{t("rules.quiet")}</dt>
                  <dd className="font-semibold">{p.quiet_hours ?? "—"}</dd>
                </div>
              </dl>
              <Notice tone="blue" className="mt-3">
                {t("rules.note")}
              </Notice>
            </Card>
          )}

          <Card title={t("companies")}>
            {p.companies.map((c, i) => (
              <div key={c.name} className={i < p.companies.length - 1 ? "border-b border-line py-2.5" : "py-2.5"}>
                <p className="text-caption text-ink-3">{orgRole(c.role)}</p>
                <p className="text-small font-semibold">
                  {c.name}
                  {c.end ? ` · ${t("until", { date: fmt.date(c.end) })}` : ""}
                </p>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
