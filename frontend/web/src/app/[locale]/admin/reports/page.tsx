"use client";

import { Check, Eye, Layers, MessageSquare, ShieldCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ReportStatusBadge, useCode } from "@/components/domain";
import { MapView } from "@/components/map/MapView";
import { Button, Card, cx, ErrorBox, inputClass, KV, Loading, Notice, PageHeader, SampleBadge } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { ApiError, api, postJson, useApi } from "@/lib/api";
import { useMe } from "@/lib/persona";
import { useFmt } from "@/lib/time";
import type { Report } from "@/lib/types";

type Filter = "all" | "new" | "waiting" | "reopened";
const WAITING = ["accepted", "being_fixed", "question"];
const match = (f: Filter, r: Report) =>
  f === "all" || (f === "new" ? r.status === "new" : f === "reopened" ? r.status === "reopened" : WAITING.includes(r.status));

export default function AdminReportsPage() {
  return (
    <Suspense>
      <Reports />
    </Suspense>
  );
}

/** A5: a moderator checks each report, protects the reporter and sends it to the right place. */
function Reports() {
  const t = useTranslations("adminReports");
  const category = useCode("reportCategory");
  const fmt = useFmt();
  const router = useRouter();
  const search = useSearchParams();
  const { data: me } = useMe();
  const { data, error, reload } = useApi<Report[]>("/api/reports?region=da-nang", { refreshMs: 10_000 });
  const [filter, setFilter] = useState<Filter>("all");
  const [identity, setIdentity] = useState<
    Record<string, { name: string; contact: string; point: [number, number] | null }>
  >({});
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const list = data.filter((r) => match(filter, r));
  const r = data.find((x) => x.code === search.get("code")) ?? list[0];
  const isMod = me?.role === "moderator";
  const dup = r
    ? data.find(
        (x) =>
          x.code !== r.code &&
          x.project_id === r.project_id &&
          x.category === r.category &&
          !["closed", "rejected"].includes(x.status) &&
          r.linked_to !== x.code,
      )
    : undefined;
  const count = (f: Filter) => data.filter((x) => match(f, x)).length;

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setFailed(null);
    try {
      await fn();
      reload();
      return true;
    } catch (e) {
      setFailed(e instanceof ApiError ? e.code : "generic");
      return false;
    } finally {
      setBusy(null);
    }
  };
  const act = (action: string, extra: Record<string, unknown> = {}) =>
    r && run(action, () => postJson(`/api/reports/${r.code}/actions`, { action, ...extra }));
  const reveal = () =>
    r &&
    run("identity", async () => {
      const full = await api<Report>(`/api/reports/${r.code}/review`);
      const { lon, lat } = full.exact ?? { lon: null, lat: null };
      if (full.reporter) {
        const point: [number, number] | null = lon !== null && lat !== null ? [lon, lat] : null;
        setIdentity((m) => ({ ...m, [r.code]: { ...full.reporter!, point } }));
      }
    });

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        badges={<SampleBadge />}
        actions={(["all", "new", "waiting", "reopened"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cx(
              "rounded-control border px-4 py-2.5 text-small font-semibold",
              filter === f ? "border-brand bg-brand-soft text-brand" : "border-line-strong bg-surface text-ink hover:border-brand",
            )}
          >
            {t(`filter.${f}`, { n: count(f) })}
          </button>
        ))}
      />
      {!r ? <Card>{t("none")}</Card> : null}
      {r ? (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px_1fr_320px]">
          <ul className="flex flex-col gap-3">
            {list.map((x) => (
              <li key={x.code}>
                <button
                  type="button"
                  onClick={() => router.replace(`/admin/reports?code=${x.code}`)}
                  aria-current={x.code === r.code}
                  className={cx(
                    "w-full rounded-card border bg-surface p-4 text-left shadow-card",
                    x.code === r.code ? "border-2 border-brand bg-brand-faint" : "border-line hover:border-brand",
                  )}
                >
                  <span className="flex items-center justify-between gap-2 text-caption text-ink-3">
                    {x.code}
                    <ReportStatusBadge status={x.status} />
                  </span>
                  <span className="mt-2 block font-semibold text-ink">{x.title}</span>
                  <span className="mt-1 block text-small text-ink-3">
                    {x.project_name ?? category(x.category)} · {fmt.relative(x.created_at)}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex min-w-0 flex-col gap-5">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-h2 font-bold text-ink">{r.title}</h2>
                  <p className="text-small text-ink-3">
                    {r.code} · {r.place} · {fmt.dateTime(r.happened_at)}
                  </p>
                </div>
                <span className="flex items-center gap-2">
                  {r.is_sample ? <SampleBadge /> : null}
                  <ReportStatusBadge status={r.status} />
                </span>
              </div>
              <p className="mt-3 text-body text-ink">{r.text}</p>
              <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-small sm:grid-cols-2">
                <div>
                  <dt className="text-ink-3">{t("project")}</dt>
                  <dd className="font-semibold">{r.project_name ?? t("noProject")}</dd>
                </div>
                <div>
                  <dt className="text-ink-3">{t("evidence")}</dt>
                  <dd className="font-semibold">{r.attachment ?? t("noEvidence")}</dd>
                </div>
              </dl>
              {r.linked_event ? <Notice className="mt-4">{t("linkedEvent", { code: r.linked_event })}</Notice> : null}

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
                      {t(`author.${m.author_kind}`)}
                      {m.author_org ? ` · ${m.author_org}` : ""} · {fmt.dateTime(m.at)}
                    </p>
                    <p className="mt-1 text-ink">{m.text}</p>
                  </li>
                ))}
              </ul>
              {isMod ? (
                <div className="mt-4 flex gap-2">
                  <label className="flex-1">
                    <span className="sr-only">{t("reply")}</span>
                    <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t("reply")} className={inputClass} />
                  </label>
                  <Button
                    variant="secondary"
                    busy={busy === "reply"}
                    disabled={!reply.trim()}
                    onClick={async () => {
                      if (await run("reply", () => postJson(`/api/reports/${r.code}/messages`, { text: reply }))) setReply("");
                    }}
                  >
                    <MessageSquare className="size-4" aria-hidden />
                    {t("send")}
                  </Button>
                </div>
              ) : null}
            </Card>
          </div>

          <div className="flex flex-col gap-5">
            <Card title={t("checks.title")} subtitle={t("checks.subtitle")}>
              <KV label={t("checks.type")} value={category(r.category)} />
              <KV label={t("checks.due")} value={r.reply_due ? fmt.date(r.reply_due) : "—"} />
              <KV label={t("checks.duplicate")} value={dup ? dup.code : t("checks.noDuplicate")} />
              <KV label={t("checks.linked")} value={r.linked_to ?? "—"} last />
            </Card>

            <Card title={t("reporter.title")}>
              {identity[r.code] ? (
                <>
                  <KV label={t("reporter.name")} value={identity[r.code].name || "—"} />
                  <KV label={t("reporter.contact")} value={identity[r.code].contact || "—"} />
                  <KV
                    label={t("reporter.point")}
                    value={identity[r.code].point?.map((x) => x.toFixed(5)).reverse().join(", ") ?? "—"}
                    last
                  />
                  {identity[r.code].point ? (
                    <div className="relative mt-3 h-44 overflow-hidden rounded-tile border border-line">
                      <MapView
                        className="absolute inset-0"
                        region={r.region}
                        center={identity[r.code].point!}
                        zoom={14}
                        pins={[
                          {
                            id: r.code,
                            lon: identity[r.code].point![0],
                            lat: identity[r.code].point![1],
                            kind: "report",
                            title: `${r.code} · ${t("reporter.point")}`,
                          },
                        ]}
                      />
                    </div>
                  ) : (
                    <p className="mt-2 text-caption text-ink-3">{t("reporter.noPoint")}</p>
                  )}
                  <p className="mt-2 text-caption text-ink-3">{t("reporter.logged")}</p>
                </>
              ) : (
                <>
                  <p className="text-small text-ink-2">{r.keep_private ? t("reporter.private") : t("reporter.hidden")}</p>
                  {isMod ? (
                    <Button variant="secondary" size="sm" className="mt-3" busy={busy === "identity"} onClick={reveal}>
                      <Eye className="size-4" aria-hidden />
                      {t("reporter.show")}
                    </Button>
                  ) : null}
                </>
              )}
            </Card>

            <Card title={t("decide.title")}>
              {!isMod ? <p className="text-small text-ink-3">{t("decide.moderatorOnly")}</p> : null}
              {isMod ? (
                <div className="flex flex-col gap-2.5">
                  {r.status === "new" || r.status === "reopened" ? (
                    <Button busy={busy === "accept"} onClick={() => act("accept")}>
                      <Check className="size-4" aria-hidden />
                      {t("decide.accept")}
                    </Button>
                  ) : null}
                  {dup ? (
                    <Button variant="secondary" busy={busy === "join"} onClick={() => act("join", { join_with: dup.code })}>
                      <Layers className="size-4" aria-hidden />
                      {t("decide.join", { code: dup.code })}
                    </Button>
                  ) : null}
                  {r.status !== "closed" && r.status !== "rejected" && r.status !== "new" ? (
                    <Button variant="secondary" busy={busy === "close"} onClick={() => act("close")}>
                      <Check className="size-4" aria-hidden />
                      {t("decide.close")}
                    </Button>
                  ) : null}
                  {r.status === "new" || r.status === "reopened" ? (
                    rejecting ? (
                      <div className="flex flex-col gap-2">
                        <label>
                          <span className="sr-only">{t("decide.reason")}</span>
                          <textarea
                            rows={2}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder={t("decide.reason")}
                            className={inputClass}
                          />
                        </label>
                        <Button
                          variant="danger"
                          busy={busy === "reject"}
                          disabled={!reason.trim()}
                          onClick={async () => {
                            if (await act("reject", { reason })) {
                              setRejecting(false);
                              setReason("");
                            }
                          }}
                        >
                          <X className="size-4" aria-hidden />
                          {t("decide.confirmReject")}
                        </Button>
                      </div>
                    ) : (
                      <Button variant="danger" onClick={() => setRejecting(true)}>
                        <X className="size-4" aria-hidden />
                        {t("decide.reject")}
                      </Button>
                    )
                  ) : null}
                  {r.status === "closed" ? <p className="text-small text-ink-3">{t("decide.closed")}</p> : null}
                </div>
              ) : null}
              {failed ? (
                <div className="mt-3">
                  <ErrorBox code={failed} />
                </div>
              ) : null}
            </Card>
            <Notice icon={<ShieldCheck className="size-4" />}>{t("privacy")}</Notice>
          </div>
        </div>
      ) : null}
    </>
  );
}
