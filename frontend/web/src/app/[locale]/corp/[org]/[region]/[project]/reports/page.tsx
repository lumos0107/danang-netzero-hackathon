"use client";

import { ArrowRight, ChevronDown, Clock, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useCorpApi } from "@/components/corp";
import { ReportStatusBadge, useCode } from "@/components/domain";
import { Badge, Button, Card, cx, ErrorBox, inputClass, KV, Loading, Notice, PageHeader, SampleBadge } from "@/components/ui";
import { ApiError, postJson } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Report } from "@/lib/types";

const KINDS = ["fixed", "need_more_time", "not_caused_by_us"] as const;

/** D8: only reports a moderator has accepted reach the developer. The reporter is never shown. */
export default function CorpReportsPage() {
  const t = useTranslations("corp.reports");
  const fmt = useFmt();
  const category = useCode("reportCategory");
  const author = useCode("corp.reports.author");
  const params = useSearchParams();
  const { data, error, reload } = useCorpApi<Report[]>("reports");
  const [project, setProject] = useState("all");
  const [dueFirst, setDueFirst] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<(typeof KINDS)[number] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const list = useMemo(() => {
    const xs = (data ?? []).filter((r) => project === "all" || r.project_id === project);
    return dueFirst
      ? [...xs].sort((a, b) => Number(a.status === "closed") - Number(b.status === "closed") || (a.reply_due ?? "9").localeCompare(b.reply_due ?? "9"))
      : [...xs].sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [data, project, dueFirst]);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const projects = [...new Map(data.filter((r) => r.project_id).map((r) => [r.project_id!, r.project_name ?? r.project_id!])).entries()];
  const r = list.find((x) => x.code === (picked ?? params.get("code"))) ?? list[0];
  const similar = r ? data.filter((x) => x.code !== r.code && (x.linked_to === r.code || r.linked_to === x.code)).length : 0;

  const send = async () => {
    if (!r) return;
    setBusy(true);
    setFailed(null);
    try {
      await postJson(`/api/reports/${r.code}/messages`, { text, kind });
      setText("");
      setKind(null);
      reload();
    } catch (e) {
      setFailed(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <label className="relative">
              <span className="sr-only">{t("project")}</span>
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className={cx(inputClass, "h-11 appearance-none pr-9 font-semibold")}
              >
                <option value="all">{t("allProjects")}</option>
                {projects.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-3.5 right-3 size-4 text-ink-2" aria-hidden />
            </label>
            <Button variant="secondary" aria-pressed={dueFirst} onClick={() => setDueFirst((v) => !v)}>
              <Clock className="size-4" aria-hidden />
              {dueFirst ? t("dueFirst") : t("newest")}
            </Button>
          </>
        }
      />
      {list.length === 0 ? <Card>{t("none")}</Card> : null}
      {r ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[320px_1fr_300px]">
          <ul className="flex flex-col gap-3">
            {list.map((x) => {
              const left = fmt.daysLeft(x.reply_due);
              return (
                <li key={x.code}>
                  <button
                    type="button"
                    onClick={() => setPicked(x.code)}
                    aria-current={x.code === r.code}
                    className={cx(
                      "w-full rounded-card border bg-surface p-4 text-left shadow-card",
                      x.code === r.code ? "border-2 border-brand bg-brand-faint" : "border-line hover:border-brand",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-caption text-ink-3">
                      <span>
                        {x.code} · {x.project_name ?? "—"}
                      </span>
                      {x.linked_to ? (
                        <Badge>{t("linked")}</Badge>
                      ) : x.status === "closed" ? (
                        <ReportStatusBadge status={x.status} />
                      ) : left != null ? (
                        <Badge tone={left < 0 ? "red" : left <= 3 ? "amber" : "gray"}>
                          {left < 0 ? t("lateDays", { n: -left }) : t("daysLeft", { n: left })}
                        </Badge>
                      ) : null}
                    </span>
                    <span className="mt-2 block font-semibold text-ink">{x.title}</span>
                    <span className="mt-1 block text-small text-ink-3">
                      {x.linked_to
                        ? t("linkedTo", { code: x.linked_to })
                        : x.status === "closed"
                          ? t("closedBy")
                          : x.reply_due
                            ? t("due", { date: fmt.date(x.reply_due) })
                            : category(x.category)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="flex min-w-0 flex-col gap-5">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-h2 font-bold text-ink">{r.title}</h2>
                  <p className="text-small text-ink-3">
                    {r.code} · {r.place} · {t("sent", { when: fmt.dateTime(r.created_at) })}
                  </p>
                </div>
                <span className="flex items-center gap-2">
                  {r.is_sample ? <SampleBadge /> : null}
                  <ReportStatusBadge status={r.status} />
                </span>
              </div>
              <p className="mt-3 text-body text-ink">{r.text}</p>
              <p className="mt-2 text-caption text-ink-3">{t("original", { lang: r.language.toUpperCase() })}</p>
              {r.linked_event ? (
                <Notice className="mt-4">{t("matches", { code: r.linked_event })}</Notice>
              ) : null}
              <h3 className="mt-5 text-small font-semibold text-ink-2">{t("thread")}</h3>
              {r.messages.length === 0 ? <p className="mt-1 text-small text-ink-3">{t("noMessages")}</p> : null}
              <ul className="mt-2 flex flex-col gap-2">
                {r.messages.map((m, i) => (
                  <li
                    key={i}
                    className={cx(
                      "rounded-control px-4 py-3 text-small",
                      m.author_kind === "developer" ? "bg-brand-soft" : m.author_kind === "moderator" ? "bg-blue-soft" : "bg-moss",
                    )}
                  >
                    <p className="text-caption font-semibold text-ink-2">
                      {author(m.author_kind)}
                      {m.author_org ? ` · ${m.author_org}` : ""} · {fmt.dateTime(m.at)}
                    </p>
                    <p className="mt-1 text-ink">{m.text}</p>
                  </li>
                ))}
              </ul>
            </Card>

            {r.status !== "closed" && r.status !== "rejected" ? (
              <Card title={t("reply.title")}>
                <div className="flex flex-wrap gap-2" role="group" aria-label={t("reply.kind")}>
                  {KINDS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={kind === k}
                      onClick={() => setKind(kind === k ? null : k)}
                      className={cx(
                        "rounded-full px-3 py-1 text-small font-semibold",
                        kind === k ? "bg-brand text-white" : k === "fixed" ? "bg-brand-soft text-brand" : "bg-moss text-ink-2",
                      )}
                    >
                      {t(`reply.${k}`)}
                    </button>
                  ))}
                </div>
                <label className="mt-3 block">
                  <span className="sr-only">{t("reply.title")}</span>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={3}
                    placeholder={t("reply.placeholder")}
                    className={inputClass}
                  />
                </label>
                {failed ? (
                  <div className="mt-3">
                    <ErrorBox code={failed} />
                  </div>
                ) : null}
                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="text-caption text-ink-3">{t("reply.public")}</p>
                  <Button busy={busy} disabled={text.trim().length < 2} onClick={send}>
                    <ArrowRight className="size-4" aria-hidden />
                    {t("reply.send")}
                  </Button>
                </div>
              </Card>
            ) : null}
          </div>

          <div className="flex flex-col gap-5">
            <Card title={t("details.title")}>
              <KV label={t("details.reporter")} value={t("details.hidden")} />
              <KV label={t("details.category")} value={category(r.category)} />
              <KV label={t("details.moderator")} value={t("details.team")} />
              <KV label={t("details.due")} value={r.reply_due ? fmt.date(r.reply_due) : "—"} />
              <KV label={t("details.similar")} value={similar} last />
            </Card>
            <Notice icon={<ShieldCheck className="size-4" />}>{t("rule")}</Notice>
          </div>
        </div>
      ) : null}
    </>
  );
}
