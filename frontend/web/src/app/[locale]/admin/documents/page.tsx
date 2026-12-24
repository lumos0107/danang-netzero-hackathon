"use client";

import { Check, FileText, MessageSquareWarning } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useDocTitle } from "@/components/docs";
import { DocStatusBadge, useCode } from "@/components/domain";
import { Button, Card, cx, ErrorBox, inputClass, Loading, Notice, PageHeader, SampleBadge } from "@/components/ui";
import { ApiError, postJson, useApi } from "@/lib/api";
import { useMe } from "@/lib/persona";
import { useFmt } from "@/lib/time";
import type { Doc } from "@/lib/types";

const CHECKS = ["summary", "hours", "locations", "answers"] as const;
type CheckKey = (typeof CHECKS)[number];

/** A6: a person checks each plan before it becomes public. Approving publishes it and writes the public log. */
export default function AdminDocumentsPage() {
  const t = useTranslations("adminDocs");
  const kind = useCode("docKind");
  const title = useDocTitle();
  const fmt = useFmt();
  const { data: me } = useMe();
  const { data, error, reload } = useApi<Doc[]>("/api/admin/documents");
  const [picked, setPicked] = useState<string | null>(null);
  const [ticks, setTicks] = useState<Record<string, Partial<Record<CheckKey, boolean>>>>({});
  const [notes, setNotes] = useState("");
  const [sendingBack, setSendingBack] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const order = (d: Doc) => (d.status === "to_check" ? 0 : d.status === "open_for_comments" ? 1 : 2);
  const docs = [...data].sort((a, b) => order(a) - order(b));
  const d = docs.find((x) => x.id === picked) ?? docs[0];
  if (!d) return <Card>{t("none")}</Card>;
  const isMod = me?.role === "moderator";
  const auto: Partial<Record<CheckKey, boolean>> = {
    summary: d.summary ? true : undefined,
    answers: d.comments === 0 || d.answered >= d.comments ? true : undefined,
  };
  const checked = (k: CheckKey) => auto[k] ?? ticks[d.id]?.[k] ?? false;
  const allChecked = CHECKS.every(checked);
  const decided = d.status === "approved" || d.status === "in_force";

  const act = async (action: "approve" | "send_back") => {
    setBusy(action);
    setFailed(null);
    try {
      await postJson(`/api/admin/documents/${d.id}/actions`, { action, notes });
      setNotes("");
      setSendingBack(false);
      reload();
    } catch (e) {
      setFailed(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[300px_1fr_340px]">
        <ul className="flex flex-col gap-3">
          {docs.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                onClick={() => setPicked(x.id)}
                aria-current={x.id === d.id}
                className={cx(
                  "w-full rounded-card border bg-surface p-4 text-left shadow-card",
                  x.id === d.id ? "border-2 border-brand bg-brand-faint" : "border-line hover:border-brand",
                )}
              >
                <span className="flex items-center justify-between gap-2 text-caption text-ink-3">
                  {x.project_name ?? t("wholeRegion")} · v{x.version}
                  <DocStatusBadge status={x.status} />
                </span>
                <span className="mt-2 block font-semibold text-ink">{title(x)}</span>
              </button>
            </li>
          ))}
        </ul>

        <Card title={t("preview")}>
          <div className="rounded-card border border-line bg-cream p-7">
            <h2 className="text-h2 font-bold text-ink">{title(d)}</h2>
            <p className="mt-1 text-small text-ink-3">
              {[d.project_name, kind(d.kind), t("version", { n: d.version }), d.fmt, d.pages ? t("pages", { n: d.pages }) : null]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-6 flex flex-col gap-2.5" aria-hidden>
              {[100, 92, 96, 60].map((w, i) => (
                <span key={i} className="h-2 rounded-full bg-moss" style={{ width: `${w}%` }} />
              ))}
            </div>
            <div className="my-6 flex h-[150px] items-center justify-center rounded-control bg-brand-faint text-brand">
              <FileText className="size-8" aria-hidden />
            </div>
            <p className="text-small text-ink-3">{d.url ? t("realFile") : t("noFile")}</p>
          </div>
          <dl className="mt-4 grid grid-cols-1 gap-3 text-small sm:grid-cols-3">
            <div>
              <dt className="text-ink-3">{t("updated")}</dt>
              <dd className="font-semibold">{fmt.date(d.updated)}</dd>
            </div>
            <div>
              <dt className="text-ink-3">{t("visibility")}</dt>
              <dd className="font-semibold">{t(`vis.${d.visibility}`)}</dd>
            </div>
            <div>
              <dt className="text-ink-3">{t("comments")}</dt>
              <dd className="font-semibold">{t("answered", { a: d.answered, n: d.comments })}</dd>
            </div>
          </dl>
        </Card>

        <div className="flex flex-col gap-5">
          <Card title={t("checklist.title")} subtitle={t("checklist.subtitle")}>
            <ul className="divide-y divide-line">
              {CHECKS.map((k) => (
                <li key={k}>
                  <label className="flex cursor-pointer items-start gap-3 py-3">
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-brand"
                      checked={checked(k)}
                      disabled={auto[k] !== undefined || decided || !isMod}
                      onChange={(e) => setTicks((m) => ({ ...m, [d.id]: { ...m[d.id], [k]: e.target.checked } }))}
                    />
                    <span>
                      <span className="block text-small font-semibold text-ink">{t(`checklist.${k}`)}</span>
                      <span className="block text-caption text-ink-3">
                        {k === "answers"
                          ? t("answered", { a: d.answered, n: d.comments })
                          : auto[k] !== undefined
                            ? t("checklist.auto")
                            : t(`checklist.${k}Hint`)}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            {decided ? (
              <Notice tone="green" icon={<Check className="size-4" />}>
                {t("published")}
              </Notice>
            ) : !isMod ? (
              <p className="text-small text-ink-3">{t("moderatorOnly")}</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                <Button busy={busy === "approve"} disabled={!allChecked} onClick={() => act("approve")}>
                  <Check className="size-4" aria-hidden />
                  {t("approve")}
                </Button>
                {!allChecked ? <p className="text-caption text-ink-3">{t("tickAll")}</p> : null}
                {sendingBack ? (
                  <>
                    <label>
                      <span className="sr-only">{t("notes")}</span>
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t("notes")}
                        className={inputClass}
                      />
                    </label>
                    <Button variant="secondary" busy={busy === "send_back"} disabled={!notes.trim()} onClick={() => act("send_back")}>
                      <MessageSquareWarning className="size-4" aria-hidden />
                      {t("sendBack")}
                    </Button>
                  </>
                ) : (
                  <Button variant="secondary" onClick={() => setSendingBack(true)}>
                    <MessageSquareWarning className="size-4" aria-hidden />
                    {t("sendBack")}
                  </Button>
                )}
              </div>
            )}
            {failed ? (
              <div className="mt-3">
                <ErrorBox code={failed} />
              </div>
            ) : null}
            <p className="mt-3 text-caption text-ink-3">{t("logNote")}</p>
          </Card>
        </div>
      </div>
    </>
  );
}
