"use client";

import { Check, Clock, History, Plus, Search, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useMemo, useState } from "react";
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
import { rememberReport, useMyReports } from "@/lib/myReports";
import { clearPersona, useMe } from "@/lib/persona";
import { useFmt } from "@/lib/time";
import type { Report } from "@/lib/types";

const DEMO_CODES = ["EL-026", "EL-019"];

export default function MyReportsPage() {
  return (
    <Suspense>
      <MyReports />
    </Suspense>
  );
}

function MyReports() {
  const t = useTranslations("myReports");
  const search = useSearchParams();
  const router = useRouter();
  const mine = useMyReports();
  const codes = useMemo(() => [...mine, ...DEMO_CODES.filter((c) => !mine.includes(c))], [mine]);
  const [q, setQ] = useState("");
  const code = search.get("code") ?? codes[0];
  const find = (e: FormEvent) => {
    e.preventDefault();
    const c = q.trim().toUpperCase();
    if (!c) return;
    rememberReport(c);
    router.push(`/my-reports?code=${c}`);
    setQ("");
  };
  return (
    <ResidentPage>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <ButtonLink href="/report">
            <Plus className="size-4" /> {t("new")}
          </ButtonLink>
        }
      />
      <div className="grid gap-5 lg:grid-cols-[380px_1fr_380px]">
        <div className="flex flex-col gap-3">
          <form onSubmit={find} className="relative">
            <label className="sr-only" htmlFor="code">
              {t("enterCode")}
            </label>
            <input id="code" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("enterCode")} className={inputClass} />
            <button type="submit" aria-label={t("find")} className="absolute top-3 right-3">
              <Search className="size-4 text-ink-3" />
            </button>
          </form>
          {codes.map((c) => (
            <ReportTile key={c} code={c} active={c === code} onClick={() => router.push(`/my-reports?code=${c}`)} />
          ))}
        </div>
        {code ? <ReportDetail key={code} code={code} /> : <Empty>{t("none")}</Empty>}
      </div>
    </ResidentPage>
  );
}

function ReportTile({ code, active, onClick }: { code: string; active: boolean; onClick: () => void }) {
  const { data, error } = useApi<Report>(`/api/reports/${code}`);
  const fmt = useFmt();
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        "rounded-card border p-4 text-left transition-colors",
        active ? "border-brand bg-brand-faint" : "border-line bg-surface hover:border-line-strong",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-caption font-semibold text-ink-3">{code}</span>
        {data ? <ReportStatusBadge status={data.status} /> : null}
      </span>
      <span className="mt-2 block text-body font-semibold">{data?.title ?? (error ? "—" : "…")}</span>
      {data ? (
        <span className="mt-1 block text-small text-ink-3">
          {data.project_name ?? data.place} · {fmt.dateTime(data.created_at)}
        </span>
      ) : null}
    </button>
  );
}

function ReportDetail({ code }: { code: string }) {
  const t = useTranslations("myReports");
  const cat = useCode("reportCategory");
  const fmt = useFmt();
  const { data: r, error, mutate } = useApi<Report>(`/api/reports/${code}`);
  const { data: me } = useMe();
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  if (error) return <div className="lg:col-span-2"><ErrorBox code={error.code} /></div>;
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
        subtitle={`${r.code} · ${cat(r.category)} · ${r.project_name ?? r.place}`}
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
                if (reply.trim()) act(`/api/reports/${r.code}/messages`, { text: reply }, "reply");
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
                <Button variant="soft" busy={busy === "fixed"} onClick={() => act(`/api/reports/${r.code}/actions`, { action: "fixed_confirmed" }, "fixed")}>
                  <Check className="size-4" /> {t("still.fixed")}
                </Button>
              ) : null}
              {r.status === "closed" ? (
                <Button variant="secondary" busy={busy === "reopen"} onClick={() => act(`/api/reports/${r.code}/actions`, { action: "reopen" }, "reopen")}>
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
