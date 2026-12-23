"use client";

import {
  AudioLines,
  Check,
  Droplet,
  Leaf,
  MessageSquare,
  Paperclip,
  Send,
  TriangleAlert,
  X,
  Zap,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { type FormEvent, Suspense, useState } from "react";
import { PinPicker, type Point } from "@/components/map/PinPicker";
import { ResidentPage } from "@/components/shell/ResidentShell";
import { Button, ButtonLink, Card, cx, ErrorBox, Field, inputClass, Notice, PageHeader } from "@/components/ui";
import { ApiError, postJson, useApi } from "@/lib/api";
import { rememberReport } from "@/lib/myReports";
import type { Project, Region, Report } from "@/lib/types";
import { useWide } from "@/lib/useWide";

const CATEGORIES = [
  { key: "noise", icon: AudioLines },
  { key: "water", icon: Droplet },
  { key: "power_line", icon: Zap },
  { key: "forest", icon: Leaf },
  { key: "landslide", icon: TriangleAlert },
  { key: "other", icon: MessageSquare },
] as const;

export default function ReportPage() {
  return (
    <Suspense>
      <ReportForm />
    </Suspense>
  );
}

function ReportForm() {
  const t = useTranslations("report");
  const locale = useLocale();
  const search = useSearchParams();
  const { data: projects } = useApi<Project[]>("/api/projects");
  const { data: regions } = useApi<Region[]>("/api/regions");
  const wide = useWide();
  const [category, setCategory] = useState(search.get("category") ?? "noise");
  const [projectId, setProjectId] = useState(search.get("project") ?? "");
  const [place, setPlace] = useState("");
  const [pin, setPin] = useState<Point | null>(null);
  const [when, setWhen] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<string | null>(null);
  const [keepPrivate, setKeepPrivate] = useState(true);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const [done, setDone] = useState<Report | null>(null);
  const project = projects?.find((p) => p.id === projectId);
  const regionCode = project?.region ?? "da-nang";
  const region = regions?.find((r) => r.code === regionCode);
  const chooseProject = (id: string) => {
    const next = projects?.find((p) => p.id === id);
    if ((next?.region ?? "da-nang") !== regionCode) setPin(null); // a pin only makes sense on its own region's map
    setProjectId(id);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(undefined);
    try {
      const r = await postJson<Report>("/api/reports", {
        region: regionCode,
        project_id: projectId || null,
        category,
        title: title || t(`categories.${category}`),
        text,
        language: locale,
        place: place || project?.name || "—",
        lon: pin ? Number(pin.lon.toFixed(5)) : null,
        lat: pin ? Number(pin.lat.toFixed(5)) : null,
        happened_at: when ? new Date(when).toISOString() : null,
        reporter_name: name || null,
        reporter_contact: contact || null,
        keep_private: keepPrivate,
        attachment: file,
      });
      rememberReport(r.code);
      setDone(r);
    } catch (e2) {
      setErr(e2 instanceof ApiError ? e2.code : "generic");
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <ResidentPage>
        <div className="mx-auto max-w-[560px]">
          <Card>
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Check className="size-6" />
              </span>
              <h1 className="text-h1 font-bold">{t("done.title")}</h1>
              <p className="text-body text-ink-2">{t("done.code")}</p>
              <p className="rounded-control bg-brand-faint px-5 py-2 font-mono text-h1 font-bold tracking-wider text-brand">
                {done.code}
              </p>
              <p className="text-small text-ink-3">{t("done.keep")}</p>
              <ButtonLink href={`/my-reports?code=${done.code}`} className="mt-2">
                {t("done.follow")}
              </ButtonLink>
            </div>
          </Card>
        </div>
      </ResidentPage>
    );
  }

  const steps = [t("steps.what"), t("steps.where"), t("steps.evidence"), t("steps.send")];
  const filled = [true, !!(place || projectId || pin), !!text, false];
  const pinBlock = region ? (
    <>
      <h2 className="text-body font-semibold">{t("pin.title")}</h2>
      <p className="mt-0.5 mb-3 text-caption text-ink-3">{t("pin.subtitle")}</p>
      <PinPicker key={region.code} value={pin} onChange={setPin} center={region.center} zoom={region.zoom} project={project} />
    </>
  ) : null;
  return (
    <ResidentPage>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submit} className="rounded-card border border-line bg-surface p-6 shadow-card md:p-7">
          <ol className="mb-6 flex flex-wrap gap-6">
            {steps.map((s, i) => (
              <li key={s} className="flex items-center gap-2 text-small font-semibold">
                <span
                  className={cx(
                    "inline-flex size-7 items-center justify-center rounded-full text-caption",
                    filled[i] ? "bg-brand text-white" : "bg-moss text-ink-3",
                  )}
                >
                  {i + 1}
                </span>
                <span className={filled[i] ? "text-ink" : "text-ink-3"}>{s}</span>
              </li>
            ))}
          </ol>
          <fieldset>
            <legend className="mb-3 text-body font-semibold">{t("kind")}</legend>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {CATEGORIES.map(({ key, icon: Icon }) => (
                <label
                  key={key}
                  className={cx(
                    "flex cursor-pointer flex-col gap-3 rounded-tile border p-4 transition-colors",
                    category === key ? "border-2 border-brand bg-brand-faint" : "border-line-strong hover:bg-brand-faint/50",
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={key}
                    checked={category === key}
                    onChange={() => setCategory(key)}
                    className="sr-only"
                  />
                  <Icon className={cx("size-5", category === key ? "text-brand" : "text-ink-2")} aria-hidden />
                  <span className="text-small font-semibold">{t(`categories.${key}`)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Field label={t("project")}>
              <select value={projectId} onChange={(e) => chooseProject(e.target.value)} className={inputClass}>
                <option value="">{t("noProject")}</option>
                {(projects ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("place")}>
              <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder={t("placeHint")} className={inputClass} maxLength={120} />
            </Field>
            <Field label={t("when")}>
              <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputClass} />
            </Field>
            <Field label={t("shortTitle")}>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("shortTitleHint")} className={inputClass} maxLength={120} />
            </Field>
          </div>
          {!wide && pinBlock ? <div className="mt-5 rounded-tile bg-page p-4">{pinBlock}</div> : null}
          <div className="mt-4">
            <Field label={t("what")}>
              <textarea
                required
                minLength={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                placeholder={t("whatHint")}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="mt-4">
            <p className="mb-1.5 text-small font-semibold">{t("evidence")}</p>
            {file ? (
              <div className="flex items-center gap-3 rounded-tile bg-brand-faint px-4 py-3">
                <Paperclip className="size-4 text-brand" aria-hidden />
                <span className="flex-1 text-small font-semibold">{file}</span>
                <button type="button" onClick={() => setFile(null)} aria-label={t("removeFile")}>
                  <X className="size-4" />
                </button>
              </div>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-control border border-line-strong px-4 py-2.5 text-small font-semibold hover:bg-brand-faint">
                <Paperclip className="size-4" aria-hidden /> {t("addFile")}
                <input
                  type="file"
                  accept="audio/*,image/*,video/*"
                  className="sr-only"
                  onChange={(e) => setFile(e.target.files?.[0]?.name.slice(0, 120) ?? null)}
                />
              </label>
            )}
            <p className="mt-1 text-caption text-ink-3">{t("fileNote")}</p>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label={t("name")} hint={t("optional")}>
              <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} maxLength={80} autoComplete="name" />
            </Field>
            <Field label={t("contact")} hint={t("optional")}>
              <input value={contact} onChange={(e) => setContact(e.target.value)} className={inputClass} maxLength={80} autoComplete="tel" />
            </Field>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-tile bg-page p-4">
            <input
              type="checkbox"
              checked={keepPrivate}
              onChange={(e) => setKeepPrivate(e.target.checked)}
              className="mt-1 size-4 accent-brand"
            />
            <span>
              <span className="block text-small font-semibold">{t("private")}</span>
              <span className="block text-caption text-ink-3">{t("privateHint")}</span>
            </span>
          </label>
          {err ? (
            <div className="mt-4">
              <ErrorBox code={err} />
            </div>
          ) : null}
          <div className="mt-6 flex justify-end">
            <Button type="submit" size="lg" busy={busy}>
              <Send className="size-4" /> {t("send")}
            </Button>
          </div>
        </form>
        <div className="flex flex-col gap-5">
          {wide && pinBlock ? <Card>{pinBlock}</Card> : null}
          <Card title={t("next.title")}>
            <ol className="flex flex-col gap-4">
              {(["code", "person", "answer"] as const).map((k, i) => (
                <li key={k} className="flex gap-3">
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-caption font-semibold text-brand">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-small font-semibold">{t(`next.${k}`)}</span>
                    <span className="block text-caption text-ink-3">{t(`next.${k}Hint`)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Card>
          <Notice tone="blue">{t("exactPoint")}</Notice>
          <Notice tone="red">{t("danger")}</Notice>
        </div>
      </div>
    </ResidentPage>
  );
}
