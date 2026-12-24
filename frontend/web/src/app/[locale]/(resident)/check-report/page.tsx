"use client";

import { Check, Clock, History, Plus, Search, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";
import { ReportStatusBadge, useCode } from "@/components/domain";
import { ResidentPage } from "@/components/shell/ResidentShell";
import {
  Button,
  ButtonLink,
  Card,
  cx,
  Empty,
  ErrorBox,
  inputClass,
  Loading,
  Notice,
  PageHeader,
  SampleBadge,
} from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { ApiError, postJson, useApi } from "@/lib/api";
import { clearPersona, useMe } from "@/lib/persona";
import { useFmt } from "@/lib/time";
import { isLookupCode, normaliseCode, SAMPLE_LOOKUP_CODES } from "@/lib/reportCode";
import type { Report } from "@/lib/types";

export default function CheckReportPage() {
  return (
    <Suspense>
      <CheckReport />
    </Suspense>
  );
}

/** No accounts on the resident site: a report is found only by its lookup code, and no list is kept. */
function CheckReport() {
  const t = useTranslations("checkReport");
  const search = useSearchParams();
  const router = useRouter();
  const code = normaliseCode(search.get("code") ?? "");
  const [q, setQ] = useState(code);
  const [bad, setBad] = useState(!!code && !isLookupCode(code)); // e.g. an old link with EL-026 only
  const find = (e: FormEvent) => {
    e.preventDefault();
    const c = normaliseCode(q);
    setBad(!isLookupCode(c));
    if (isLookupCode(c)) router.push(`/check-report?code=${c}`);
  };
  return (
    <ResidentPage>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <ButtonLink href="/report" variant="secondary">
            <Plus className="size-4" /> {t("new")}
          </ButtonLink>
        }
      />
      <form onSubmit={find} className="mb-6 flex max-w-[640px] flex-col gap-2">
        <label className="text-small font-semibold" htmlFor="code">
          {t("codeLabel")}
        </label>
        <div className="flex gap-2">
          <input
            id="code"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="EL-036-K7Q3"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={bad}
            aria-describedby="code-hint"
            className={cx(inputClass, "font-mono uppercase")}
          />
          <Button type="submit">
            <Search className="size-4" aria-hidden /> {t("find")}
          </Button>
        </div>
        <p id="code-hint" className={cx("text-caption", bad ? "text-red-ink" : "text-ink-3")}>
          {bad ? t("badCode") : t("codeHint")}
        </p>
        {!isLookupCode(code) ? (
          <p className="flex flex-wrap items-center gap-2 text-caption text-ink-3">
            <SampleBadge />
            {t("samples")}
            {SAMPLE_LOOKUP_CODES.map((c) => (
              <button
                key={c}
                type="button"
                className="font-mono font-semibold text-brand underline"
                onClick={() => {
                  setQ(c);
                  router.push(`/check-report?code=${c}`);
                }}
              >
                {c}
              </button>
            ))}
          </p>
        ) : null}
      </form>
      {isLookupCode(code) ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
          <ReportDetail key={code} code={code} />
        </div>
      ) : null}
    </ResidentPage>
  );
}

function ReportDetail({ code }: { code: string }) {
  const t = useTranslations("checkReport");
  const cat = useCode("reportCategory");
  const fmt = useFmt();
  const { data: r, error, mutate } = useApi<Report>(`/api/reports/${code}`);
  const { data: me } = useMe();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  if (error) return <div className="lg:col-span-2 max-w-[640px]"><ErrorBox code={error.code} /></div>;
  if (!r) return <Loading />;
  const signedIn = me && me.site !== "resident";
  const act = async (path: string, body: unknown, key: string) => {
    setBusy(key);
    setErr(undefined);
    try {
      mutate(await postJson<Report>(path, body));
      setReply("");
    } catch (e) {
      setErr(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(null);
    }
  };
  const steps = timelineSteps(r);
  return (
    <>
      <Card
        title={r.title}
        subtitle={`${r.lookup_code ?? r.code} · ${cat(r.category)} · ${r.project_name ?? r.place}`}
        action={
          <>
            {r.is_sample ? <SampleBadge /> : null}
            <ReportStatusBadge status={r.status} />
          </>
        }
      >
        <p className="mb-4 rounded-control bg-page px-4 py-3 text-small text-ink-2">“{r.text}”</p>
        <ol className="relative">
          {steps.map((s, i) => (
            <li key={s.key} className="relative flex gap-3 pb-5 last:pb-0">
              {i < steps.length - 1 ? (
                <span className={cx("absolute top-7 left-[13px] h-[calc(100%-24px)] w-0.5", s.state === "done" ? "bg-leaf-strong" : "bg-moss")} />
              ) : null}
              <span
                className={cx(
                  "relative z-10 inline-flex size-7 shrink-0 items-center justify-center rounded-full",
                  s.state === "done" ? "bg-brand text-white" : s.state === "now" ? "bg-amber text-white" : "bg-moss",
                )}
              >
                {s.state === "done" ? <Check className="size-4" /> : s.state === "now" ? <Clock className="size-4" /> : null}
              </span>
              <span>
                <span className="block text-small font-semibold">{t(`timeline.${s.key}`)}</span>
                <span className="block text-caption text-ink-3">
                  {s.at ? fmt.dateTime(s.at) : t(`timeline.${s.key}Hint`, { due: fmt.date(r.reply_due) })}
                </span>
              </span>
            </li>
          ))}
        </ol>
        {r.timeline.some((x) => x.action === "report.identity_viewed") ? (
          <p className="mt-4 text-caption text-ink-3">{t("identityViewed")}</p>
        ) : null}
      </Card>
      <div className="flex flex-col gap-5">
        <Card title={t("replies")}>
          {r.messages.length ? (
            <ul className="flex flex-col gap-3">
              {r.messages.map((m, i) => (
                <li key={i} className="rounded-tile bg-page px-4 py-3">
                  <span className="flex justify-between text-small font-semibold">
                    {m.author_kind === "developer" ? (m.author_org ?? t("developer")) : t(`author.${m.author_kind}`)}
                    <span className="font-normal text-ink-3">{fmt.time(m.at)}</span>
                  </span>
                  <p className="mt-1 text-small text-ink-2">{m.text}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>{t("noReplies")}</Empty>
          )}
          {signedIn ? (
            <div className="mt-3">
              <Notice tone="amber">
                {t("signedInAs", { name: me.name })}{" "}
                <button
                  className="font-semibold underline"
                  onClick={() => {
                    clearPersona();
                    window.location.reload();
                  }}
                >
                  {t("signOut")}
                </button>
              </Notice>
            </div>
          ) : (
            <form
              className="mt-3 grid gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (reply.trim()) act(`/api/reports/${code}/messages`, { text: reply }, "reply");
              }}
            >
              <label className="sr-only" htmlFor="reply">
                {t("writeReply")}
              </label>
              <textarea id="reply" value={reply} onChange={(e) => setReply(e.target.value)} rows={3} placeholder={t("writeReply")} className={inputClass} />
              <Button type="submit" busy={busy === "reply"}>
                {t("send")}
              </Button>
            </form>
          )}
        </Card>
        {!signedIn && (r.status === "being_fixed" || r.status === "closed") ? (
          <Card title={t("still.title")}>
            <div className="grid gap-2">
              {r.status === "being_fixed" ? (
                <Button variant="soft" busy={busy === "fixed"} onClick={() => act(`/api/reports/${code}/actions`, { action: "fixed_confirmed" }, "fixed")}>
                  <Check className="size-4" /> {t("still.fixed")}
                </Button>
              ) : null}
              {r.status === "closed" ? (
                <Button variant="secondary" busy={busy === "reopen"} onClick={() => act(`/api/reports/${code}/actions`, { action: "reopen" }, "reopen")}>
                  <History className="size-4" /> {t("still.reopen")}
                </Button>
              ) : null}
            </div>
          </Card>
        ) : null}
        {err ? <ErrorBox code={err} /> : null}
        {r.keep_private ? (
          <Notice tone="blue" icon={<ShieldCheck className="size-4" />}>
            {t("hidden")}
          </Notice>
        ) : null}
      </div>
    </>
  );
}

type Step = { key: string; state: "done" | "now" | "todo"; at?: string };

function timelineSteps(r: Report): Step[] {
  const at = (a: string) => r.timeline.find((x) => x.action === a)?.at;
  const accepted = at("report.accept");
  const replied = r.messages.find((m) => m.author_kind === "developer")?.at;
  const closed = [...r.timeline].reverse().find((x) => x.action === "report.close")?.at;
  const reopened = [...r.timeline].reverse().find((x) => x.action === "report.reopen")?.at;
  const isClosed = r.status === "closed" || r.status === "rejected";
  const steps: Step[] = [
    { key: "received", state: "done", at: r.created_at },
    {
      key: "checked",
      state: accepted || replied || isClosed ? "done" : "now",
      at: accepted,
    },
    {
      key: "fixing",
      state: isClosed ? "done" : replied ? "now" : accepted ? "now" : "todo",
      at: replied,
    },
    { key: "closed", state: isClosed ? "done" : "todo", at: closed },
  ];
  if (reopened && r.status === "reopened") steps.push({ key: "reopened", state: "now", at: reopened });
  return steps;
}
