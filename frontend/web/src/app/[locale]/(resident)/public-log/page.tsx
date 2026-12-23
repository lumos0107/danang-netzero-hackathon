"use client";

import { Download, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCode } from "@/components/domain";
import { ResidentPage } from "@/components/shell/ResidentShell";
import { Badge, Button, Card, ErrorBox, Loading, PageHeader, Stat, Table, Td, type Tone } from "@/components/ui";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";

type Entry = {
  seq: number;
  at: string;
  action: string;
  object_type: string;
  object_id: string | null;
  data: Record<string, unknown>;
  decided_by: string;
  hash: string;
};

const RESULT_TONE: Record<string, Tone> = {
  "event.send_alert": "red",
  "event.close": "green",
  "event.false_alarm": "gray",
  "report.close": "green",
  "report.reopen": "amber",
  "report.reply_developer": "blue",
  "document.approve": "blue",
  "decision.sent_for_approval": "amber",
};

export default function PublicLogPage() {
  const t = useTranslations("publicLog");
  const action = useCode("auditAction");
  const result = useCode("auditResult");
  const role = useCode("role");
  const fmt = useFmt();
  const { data, error } = useApi<Entry[]>("/api/public/log");
  const count = (a: string) => (data ?? []).filter((e) => e.action === a).length;
  const csv = () => {
    const rows = [["seq", "time_utc", "action", "object", "decided_by", "hash"]].concat(
      (data ?? []).map((e) => [String(e.seq), e.at, e.action, e.object_id ?? "", e.decided_by, e.hash]),
    );
    const blob = new Blob([rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n")], {
      type: "text/csv",
    });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "ecolisten-public-log.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <ResidentPage>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Button variant="secondary" onClick={csv} disabled={!data}>
            <Download className="size-4" /> {t("csv")}
          </Button>
        }
      />
      {error ? <ErrorBox code={error.code} /> : null}
      {!data && !error ? <Loading /> : null}
      {data ? (
        <>
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={t("stats.closed")} value={count("report.close")} hint={t("stats.closedHint")} />
            <Stat label={t("stats.alerts")} value={count("event.send_alert")} hint={t("stats.alertsHint")} />
            <Stat label={t("stats.falseAlarms")} value={count("event.false_alarm")} hint={t("stats.falseHint")} />
            <Stat label={t("stats.decisions")} value={count("decision.sent_for_approval")} hint={t("stats.decisionsHint")} />
          </div>
          <Card pad={false} className="p-4">
            <Table head={[t("time"), t("what"), t("object"), t("decidedBy"), t("result"), t("hash")]}>
              {data.map((e) => (
                <tr key={e.seq}>
                  <Td className="whitespace-nowrap">{fmt.dateTime(e.at)}</Td>
                  <Td>
                    <span className="font-semibold">{action(e.action)}</span>
                  </Td>
                  <Td>{e.object_id ?? <span className="text-ink-3">{t("hidden")}</span>}</Td>
                  <Td>{role(e.decided_by)}</Td>
                  <Td>
                    <Badge tone={RESULT_TONE[e.action] ?? "gray"}>{result(e.action.replace(".", "_"))}</Badge>
                  </Td>
                  <Td>
                    <code className="inline-flex items-center gap-1 text-caption text-ink-3" title={e.hash}>
                      <Link2 className="size-3" aria-hidden />
                      {e.hash.slice(0, 10)}…
                    </code>
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
          <p className="mt-4 text-caption text-ink-3">{t("chainNote")}</p>
          <p className="mt-1 text-caption text-ink-3">{t("sampleNote")}</p>
        </>
      ) : null}
    </ResidentPage>
  );
}
