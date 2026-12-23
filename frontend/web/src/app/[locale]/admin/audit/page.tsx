"use client";

import { ChevronDown, Download, Search, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useCode } from "@/components/domain";
import { Badge, Button, Card, cx, ErrorBox, inputClass, Loading, Notice, PageHeader, Table, Td } from "@/components/ui";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";

type Entry = {
  seq: number;
  at: string;
  actor: string;
  action: string;
  object_type: string;
  object_id: string;
  data: Record<string, unknown>;
  public: boolean;
  hash: string;
};

const GROUPS = ["all", "event", "report", "document", "decision"] as const;

/** A10: every action with a name and a time; hash-chained, nobody can edit it. */
export default function AuditPage() {
  const t = useTranslations("audit");
  const action = useCode("auditAction");
  const role = useCode("role");
  const fmt = useFmt();
  const { data, error, reload } = useApi<{ entries: Entry[]; chain_broken_at: number | null }>("/api/admin/audit?limit=500");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<(typeof GROUPS)[number]>("all");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.entries ?? []).filter(
      (e) =>
        (group === "all" || e.action.startsWith(`${group}.`)) &&
        (!needle || [e.actor, e.action, e.object_id, action(e.action)].some((s) => s.toLowerCase().includes(needle))),
    );
  }, [data, q, group, action]);

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const who = (actor: string) => (actor === "system" || actor === "resident" ? role(actor) : actor);
  const exportCsv = () => {
    const head = ["seq", "time", "person", "action", "object", "public", "hash"];
    const lines = rows.map((e) =>
      [e.seq, e.at, e.actor, e.action, `${e.object_type}:${e.object_id}`, e.public, e.hash]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const blob = new Blob(["\ufeff" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ecolisten-audit-log.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Button variant="secondary" onClick={exportCsv}>
            <Download className="size-4" aria-hidden />
            {t("export")}
          </Button>
        }
      />
      <div className="mb-4">
        {data.chain_broken_at == null ? (
          <Notice tone="green" icon={<ShieldCheck className="size-4" />}>
            {t("chainOk", { n: data.entries.length })}
          </Notice>
        ) : (
          <Notice tone="red">{t("chainBroken", { seq: data.chain_broken_at })}</Notice>
        )}
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="relative min-w-[260px] flex-1">
          <span className="sr-only">{t("search")}</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} className={inputClass} />
          <Search className="pointer-events-none absolute top-3 right-3 size-4 text-ink-3" aria-hidden />
        </label>
        <label className="relative">
          <span className="sr-only">{t("group")}</span>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value as (typeof GROUPS)[number])}
            className={cx(inputClass, "appearance-none pr-9 font-semibold")}
          >
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {t(`groups.${g}`)}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-ink-2" aria-hidden />
        </label>
      </div>
      <Card pad={false}>
        <div className="p-2">
          <Table head={["#", t("col.time"), t("col.person"), t("col.action"), t("col.object"), t("col.public"), t("col.hash")]}>
            {rows.map((e) => (
              <tr key={e.seq}>
                <Td className="text-ink-3">{e.seq}</Td>
                <Td>{fmt.dateTime(e.at)}</Td>
                <Td>{who(e.actor)}</Td>
                <Td>
                  <span className="font-semibold text-ink">{action(e.action)}</span>
                </Td>
                <Td>{e.object_id}</Td>
                <Td>{e.public ? <Badge tone="green">{t("yes")}</Badge> : <Badge>{t("no")}</Badge>}</Td>
                <Td>
                  <span className="font-mono text-caption text-ink-3" title={e.hash}>
                    {e.hash.slice(0, 10)}…
                  </span>
                </Td>
              </tr>
            ))}
          </Table>
          {rows.length === 0 ? <p className="p-6 text-center text-small text-ink-3">{t("none")}</p> : null}
        </div>
      </Card>
      <div className="mt-4">
        <Notice icon={<ShieldCheck className="size-4" />}>{t("privacy")}</Notice>
      </div>
    </>
  );
}
