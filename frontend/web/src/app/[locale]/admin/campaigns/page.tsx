"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useSeedText } from "@/components/corp";
import { Badge, Card, cx, ErrorBox, KV, Loading, Notice, PageHeader, SampleBadge, type Tone } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";

type Campaign = {
  code: string;
  title: string;
  project_id: string;
  project_name: string;
  from_report: string | null;
  start: string;
  end: string;
  status: string;
  tasks: { title: string; owner: string; due: string; status: string }[];
  is_sample: boolean;
};

const TASK_TONE: Record<string, Tone> = { done: "green", now: "amber", next: "gray" };

/** A7: turn checked reports into work on the ground, and prove the result. */
export default function CampaignsPage() {
  const t = useTranslations("campaigns");
  const ctitle = useSeedText("campaignTitle");
  const fmt = useFmt();
  const { data, error, reload } = useApi<Campaign[]>("/api/admin/campaigns?region=da-nang");
  const [picked, setPicked] = useState<string | null>(null);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const c = data.find((x) => x.code === picked) ?? data[0];

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      {!c ? <Card>{t("none")}</Card> : null}
      {data.length > 1 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {data.map((x) => (
            <button
              key={x.code}
              type="button"
              onClick={() => setPicked(x.code)}
              className={cx("rounded-full px-3 py-1 text-small font-semibold", x.code === c?.code ? "bg-brand text-white" : "bg-moss")}
            >
              {x.code}
            </button>
          ))}
        </div>
      ) : null}
      {c ? (
        <>
          <section className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-card border border-leaf bg-brand-faint p-6">
            <div>
              <Badge tone={c.status === "active" ? "green" : "gray"}>{t(`status.${c.status}`)}</Badge>
              <h2 className="mt-2 text-h1 font-bold text-ink">{ctitle(c.title)}</h2>
              <p className="mt-1 text-small text-ink-2">
                {c.code}
                {c.from_report ? ` · ${t("fromReport", { code: c.from_report })}` : ""} · {fmt.date(c.start)}–{fmt.date(c.end)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-display font-bold text-brand">
                {c.tasks.filter((x) => x.status === "done").length} / {c.tasks.length}
              </p>
              <p className="text-caption text-ink-3">{t("tasksDone")}</p>
            </div>
          </section>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_380px]">
            <Card title={t("tasks")}>
              <ol className="flex flex-col gap-2.5">
                {c.tasks.map((x, i) => (
                  <li key={x.title} className="flex items-center gap-4 rounded-control bg-brand-faint px-4 py-3">
                    <span className="text-small font-semibold text-ink-2">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-small font-semibold text-ink">{t(`task.${x.title}`)}</span>
                      <span className="block text-caption text-ink-3">
                        {t(`owner.${x.owner}`)} · {fmt.date(x.due)}
                      </span>
                    </span>
                    <Badge tone={TASK_TONE[x.status] ?? "gray"}>{t(`taskStatus.${x.status}`)}</Badge>
                  </li>
                ))}
              </ol>
            </Card>
            <div className="flex flex-col gap-5">
              <Card title={t("about")}>
                <KV label={t("project")} value={c.project_name} />
                <KV
                  label={t("report")}
                  value={
                    c.from_report ? (
                      <Link href={`/admin/reports?code=${c.from_report}`} className="text-brand underline">
                        {c.from_report}
                      </Link>
                    ) : (
                      "—"
                    )
                  }
                />
                <KV label={t("period")} value={`${fmt.date(c.start)}–${fmt.date(c.end)}`} last />
              </Card>
              <Notice>{t("note")}</Notice>
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
