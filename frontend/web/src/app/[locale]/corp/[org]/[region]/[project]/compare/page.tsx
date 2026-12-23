"use client";

import { Plus, Scale, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { AdviceBadge, RangeBar, useCorpApi } from "@/components/corp";
import { useCode } from "@/components/domain";
import { useCorpParams } from "@/components/shell/CorpShell";
import { Badge, ButtonLink, Card, cx, ErrorBox, inputClass, Loading, Notice, PageHeader } from "@/components/ui";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useFmt } from "@/lib/time";
import type { Candidate, Decisions } from "@/lib/types";

/** A spread of advice when nothing is chosen yet: two "avoid first" and two "survey more" sites. */
function defaultIds(cs: Candidate[]): string[] {
  const avoid = cs.filter((c) => c.advice === "avoid_first");
  const survey = cs.filter((c) => c.advice === "survey_more");
  const pick = [avoid[0], avoid[avoid.length - 1], survey[0], survey[survey.length - 1]];
  return [...new Set(pick.filter(Boolean).map((c) => c.project_id))];
}

/** D5: same data and same rules for every site; ranges show how sure the score is. */
export default function ComparePage() {
  const t = useTranslations("corp.compare");
  const missing = useCode("corp.missing");
  const fmt = useFmt();
  const { base } = useCorpParams();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { data, error, reload } = useCorpApi<Decisions>("decisions");

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const asked = params.get("ids")?.split(",").filter(Boolean) ?? [];
  const ids = asked.length ? asked : defaultIds(data.candidates);
  const cols = ids.map((id) => data.candidates.find((c) => c.project_id === id)).filter(Boolean) as Candidate[];
  const setIds = (next: string[]) => router.replace(`${pathname}?ids=${next.join(",")}`);
  const others = data.candidates.filter((c) => !ids.includes(c.project_id));
  const sure = cols.filter((c) => c.p_top6 >= 0.9);

  const rows: { label: string; hint: string; cell: (c: Candidate) => ReactNode }[] = [
    { label: t("row.sensitivity"), hint: t("row.sensitivityHint"), cell: (c) => <RangeBar c={c} /> },
    {
      label: t("row.top6"),
      hint: t("row.top6Hint"),
      cell: (c) => `${Math.round(c.p_top6 * 100)}%`,
    },
    { label: t("row.capacity"), hint: t("row.capacityHint"), cell: (c) => `${c.capacity_mw} MW` },
    {
      label: t("row.co2"),
      hint: t("row.co2Hint", { pct: Math.round(c0(cols).avoided_co2_assumption.capacity_factor * 100) }),
      cell: (c) => t("tonnes", { n: fmt.number(c.avoided_kt_co2 * 1000) }),
    },
    {
      label: t("row.reserve"),
      hint: t("row.reserveHint"),
      cell: (c) =>
        c.components.commune_has_reserve ? <Badge tone="red">{t("yes")}</Badge> : <Badge tone="green">{t("no")}</Badge>,
    },
    { label: t("row.forest"), hint: t("row.forestHint"), cell: (c) => `${Math.round(c.components.tree_cover_pct)}%` },
    { label: t("row.cumulative"), hint: t("row.cumulativeHint"), cell: (c) => `${c.components.cumulative_mw} MW` },
    {
      label: t("row.sound"),
      hint: t("row.soundHint", { n: c0(cols).min_onsite_audio_days }),
      cell: (c) =>
        c.onsite_audio_days ? t("days", { n: c.onsite_audio_days }) : <Badge>{t("noRecordings")}</Badge>,
    },
    {
      label: t("row.missing"),
      hint: t("row.missingHint"),
      cell: (c) => <span className="text-small text-ink-2">{c.missing.map((m) => missing(m)).join(", ")}</span>,
    },
    { label: t("row.advice"), hint: t("row.adviceHint"), cell: (c) => <AdviceBadge advice={c.advice} /> },
  ];

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <label className="relative">
              <span className="sr-only">{t("add")}</span>
              <Plus className="pointer-events-none absolute top-3.5 left-3 size-4 text-ink-2" aria-hidden />
              <select
                value=""
                disabled={cols.length >= 4 || others.length === 0}
                onChange={(e) => e.target.value && setIds([...ids, e.target.value])}
                className={cx(inputClass, "h-11 appearance-none pl-9 font-semibold")}
              >
                <option value="">{t("add")}</option>
                {others.map((c) => (
                  <option key={c.project_id} value={c.project_id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {cols[0] ? (
              <ButtonLink href={`${base}/decision?id=${cols[0].project_id}`}>
                <Scale className="size-4" aria-hidden />
                {t("decide")}
              </ButtonLink>
            ) : null}
          </>
        }
      />

      <Card pad={false}>
        <div className="overflow-x-auto p-2">
          <table className="w-full min-w-[760px] border-collapse text-left text-small">
            <thead>
              <tr className="bg-brand-faint text-caption font-semibold text-ink-2">
                <th className="w-[230px] rounded-l-control px-4 py-3">{t("what")}</th>
                {cols.map((c) => (
                  <th key={c.project_id} className="px-4 py-3 last:rounded-r-control">
                    <span className="flex items-center gap-1.5">
                      {c.name}
                      {cols.length > 2 ? (
                        <button
                          type="button"
                          aria-label={t("remove", { name: c.name })}
                          onClick={() => setIds(ids.filter((x) => x !== c.project_id))}
                          className="rounded p-0.5 text-ink-3 hover:bg-moss hover:text-ink"
                        >
                          <X className="size-3.5" />
                        </button>
                      ) : null}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr key={r.label}>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-ink">{r.label}</p>
                    <p className="text-caption text-ink-3">{r.hint}</p>
                  </td>
                  {cols.map((c) => (
                    <td key={c.project_id} className="px-4 py-3.5 text-ink">
                      {r.cell(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="mt-4 flex flex-col gap-3">
        <Notice icon={<Scale className="size-4" />}>
          {sure.length
            ? t("stable", { names: sure.map((c) => c.name).join(", "), runs: fmt.number(20000) })
            : t("unstable", { runs: fmt.number(20000) })}
        </Notice>
        <Notice tone="amber">{t("note", { version: c0(cols).ruleset_version, date: c0(cols).data_snapshot })}</Notice>
      </div>
    </>
  );
}

function c0(cols: Candidate[]): Candidate {
  return cols[0] ?? ({ avoided_co2_assumption: { capacity_factor: 0.4 }, min_onsite_audio_days: 14 } as Candidate);
}
