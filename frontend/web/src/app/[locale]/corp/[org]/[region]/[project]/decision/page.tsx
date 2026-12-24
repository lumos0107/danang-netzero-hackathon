"use client";

import { Check, Clock, Leaf, Mountain, ShieldAlert, Trees } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { useCorpApi } from "@/components/corp";
import { useCode } from "@/components/domain";
import { useCorpParams } from "@/components/shell/CorpShell";
import { Badge, Button, Card, cx, ErrorBox, Field, inputClass, Loading, Notice, PageHeader, type Tone } from "@/components/ui";
import { ApiError, postJson } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Candidate, Decisions } from "@/lib/types";

type Choice = "hold" | "build_with_conditions" | "do_not_build";
const CHOICES: Choice[] = ["hold", "build_with_conditions", "do_not_build"];
const RECOMMENDED: Record<Candidate["advice"], Choice> = {
  avoid_first: "do_not_build",
  survey_more: "hold",
  may_proceed: "build_with_conditions",
};
const SUGGESTION_BOX: Record<Candidate["advice"], string> = {
  avoid_first: "border-red/50 bg-red-soft",
  survey_more: "border-amber/50 bg-amber-soft",
  may_proceed: "border-leaf bg-brand-soft",
};

/** D6: the system suggests and explains with fixed rules; a person decides and signs. */
export default function DecisionPage() {
  const t = useTranslations("corp.decision");
  const ta = useTranslations("corp.advice");
  const missing = useCode("corp.missing");
  const fmt = useFmt();
  const { project, apiBase } = useCorpParams();
  const params = useSearchParams();
  const { data, error, reload } = useCorpApi<Decisions>("decisions");
  const [picked, setPicked] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const find = (id: string | null) => data.candidates.find((c) => c.project_id === id);
  const c = find(picked) ?? find(params.get("id")) ?? find(project) ?? data.candidates[0];
  if (!c) return <ErrorBox code="not_found" />;
  const current = choice ?? RECOMMENDED[c.advice];
  const reserve = c.components.commune_has_reserve;
  const enoughAudio = c.onsite_audio_days >= c.min_onsite_audio_days;
  const tonnes = fmt.number(c.avoided_kt_co2 * 1000);

  const why: { icon: ReactNode; title: string; hint: string; tone: Tone; verdict: string }[] = [
    {
      icon: <Clock className="size-5" />,
      title: enoughAudio ? t("why.audioOk") : t("why.audio"),
      hint: t("why.audioHint", { n: c.onsite_audio_days, min: c.min_onsite_audio_days }),
      tone: enoughAudio ? "green" : "red",
      verdict: enoughAudio ? t("verdict.for") : t("verdict.blocks"),
    },
    {
      icon: <ShieldAlert className="size-5" />,
      title: reserve ? t("why.reserve") : t("why.noReserve"),
      hint: t("why.reserveHint"),
      tone: reserve ? "red" : "green",
      verdict: reserve ? t("verdict.blocks") : t("verdict.for"),
    },
    {
      icon: <Trees className="size-5" />,
      title: t("why.forest", { pct: Math.round(c.components.tree_cover_pct) }),
      hint: t("why.inScore"),
      tone: "gray",
      verdict: t("verdict.score"),
    },
    {
      icon: <Mountain className="size-5" />,
      title: t("why.cumulative", { mw: c.components.cumulative_mw }),
      hint: t("why.inScore"),
      tone: "gray",
      verdict: t("verdict.score"),
    },
    {
      icon: <Leaf className="size-5" />,
      title: t("why.co2", { t: tonnes }),
      hint: t("why.co2Hint", { mw: c.capacity_mw, pct: Math.round(c.avoided_co2_assumption.capacity_factor * 100) }),
      tone: "green",
      verdict: t("verdict.for"),
    },
  ];

  const send = async () => {
    setBusy(true);
    setFailed(null);
    try {
      await postJson(`${apiBase}/decisions`, { project_id: c.project_id, decision: current, reason });
      setSent(current);
    } catch (e) {
      setFailed(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("title", { name: c.name })}
        subtitle={t("subtitle")}
        actions={
          <>
            <label className="sr-only" htmlFor="site">
              {t("site")}
            </label>
            <select
              id="site"
              value={c.project_id}
              onChange={(e) => {
                setPicked(e.target.value);
                setChoice(null);
                setSent(null);
              }}
              className={cx(inputClass, "h-11 w-auto font-semibold")}
            >
              {data.candidates.map((x) => (
                <option key={x.project_id} value={x.project_id}>
                  {x.name}
                </option>
              ))}
            </select>
            <Badge tone={sent ? "blue" : "amber"}>{sent ? t("waitingBoard") : t("waiting")}</Badge>
          </>
        }
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={cx("rounded-card border p-6", SUGGESTION_BOX[c.advice])}>
            <p className="text-small font-semibold text-ink-2">{t("suggestion")}</p>
            <h2 className="mt-1 text-h1 font-bold text-ink">{ta(`${c.advice}.title`)}</h2>
            <p className="mt-2 text-body text-ink-2">
              {[
                reserve ? t("explain.reserve") : null,
                !enoughAudio ? t("explain.audio", { n: c.onsite_audio_days, min: c.min_onsite_audio_days }) : null,
                t("explain.score", { lo: c.score_range[0].toFixed(2), hi: c.score_range[1].toFixed(2) }),
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Badge tone="gray">{t("ruleset", { v: c.ruleset_version })}</Badge>
              <Badge tone="gray">{t("snapshot", { date: c.data_snapshot })}</Badge>
              {c.is_demo ? <Badge tone="amber">{t("demo")}</Badge> : null}
            </div>
          </section>

          <Card title={t("why.title")} subtitle={t("why.subtitle")}>
            <ul className="divide-y divide-line">
              {why.map((w) => (
                <li key={w.title} className="flex items-center gap-4 py-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-brand-faint text-ink-2">
                    {w.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{w.title}</span>
                    <span className="block text-small text-ink-3">{w.hint}</span>
                  </span>
                  <Badge tone={w.tone}>{w.verdict}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card title={t("change.title")}>
            <p className="text-body text-ink-2">
              {[
                !enoughAudio ? t("change.audio", { min: c.min_onsite_audio_days }) : null,
                reserve ? t("change.reserve") : null,
                t("change.always"),
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
            <p className="mt-3 text-small font-semibold text-ink">{t("change.missing")}</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {c.missing.map((m) => (
                <li key={m}>
                  <Badge tone="gray">{missing(m)}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <Card title={t("yours.title")}>
            <fieldset className="flex flex-col gap-2.5" disabled={!!sent}>
              <legend className="sr-only">{t("yours.title")}</legend>
              {CHOICES.map((k) => (
                <label
                  key={k}
                  className={cx(
                    "flex cursor-pointer items-start gap-3 rounded-control border px-4 py-3.5",
                    current === k ? "border-2 border-brand bg-brand-faint" : "border-line-strong hover:border-brand",
                  )}
                >
                  <input
                    type="radio"
                    name="decision"
                    value={k}
                    checked={current === k}
                    onChange={() => setChoice(k)}
                    className="mt-1 size-4 accent-brand"
                  />
                  <span>
                    <span className="block font-semibold text-ink">{t(`yours.${k}`)}</span>
                    <span className="block text-caption text-ink-3">
                      {RECOMMENDED[c.advice] === k ? t("yours.recommended") : t(`yours.${k}Hint`)}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="mt-4">
              <Field label={t("yours.reason")}>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  disabled={!!sent}
                  placeholder={t("yours.reasonHint")}
                  className={inputClass}
                />
              </Field>
            </div>
            {failed ? (
              <div className="mt-3">
                <ErrorBox code={failed} />
              </div>
            ) : null}
            {sent ? (
              <Notice tone="green" className="mt-4" icon={<Check className="size-4" />}>
                {t("yours.sent")}
              </Notice>
            ) : (
              <Button className="mt-4 w-full" busy={busy} disabled={reason.trim().length < 3} onClick={send}>
                <Check className="size-4" aria-hidden />
                {t("yours.sign")}
              </Button>
            )}
            <p className="mt-3 text-caption text-ink-3">{t("yours.board")}</p>
          </Card>
          <Notice>{t("notScore")}</Notice>
        </div>
      </div>
    </>
  );
}
