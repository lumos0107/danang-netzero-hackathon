"use client";

import { Download, ExternalLink, FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFmt } from "@/lib/time";
import type { Doc } from "@/lib/types";
import { Empty } from "./ui";

export function DocList({ docs, empty }: { docs: Doc[]; empty: string }) {
  const t = useTranslations("docs");
  const title = useDocTitle();
  const fmt = useFmt();
  if (!docs.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="flex flex-col gap-2.5">
      {docs.map((d) => (
        <li key={d.id} className="flex items-center gap-3 rounded-tile border border-line px-4 py-3">
          <FileText className="size-5 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-small font-semibold">{title(d)}</span>
            <span className="block text-caption text-ink-3">
              {d.fmt}
              {d.size_mb ? ` · ${fmt.number(d.size_mb, 1)} MB` : ""}
              {d.pages ? ` · ${t("pages", { n: d.pages })}` : ""} · {t("updated", { date: fmt.date(d.updated) })}
              {d.is_sample ? ` · ${t("sample")}` : ""}
            </span>
          </span>
          {d.url ? (
            <a href={d.url} target="_blank" rel="noreferrer" aria-label={t("open")} className="rounded-control p-1.5 hover:bg-moss">
              <ExternalLink className="size-4" />
            </a>
          ) : (
            <span title={t("sampleNoFile")} className="p-1.5 text-ink-3">
              <Download className="size-4" aria-hidden />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Sample document titles are stored in English; the UI shows them in the reader's language. */
export function useDocTitle() {
  const t = useTranslations("docTitle");
  return (d: Doc) => (t.has(d.id) ? t(d.id) : d.title);
}
