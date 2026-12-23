"use client";

import { useTranslations } from "next-intl";
import { useCode } from "@/components/domain";
import { Badge, Card, ErrorBox, Loading, PageHeader, Progress, SimulatedBadge, Table, Td } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { EventOut } from "@/lib/types";

export default function EventsPage() {
  const t = useTranslations("events");
  const label = useCode("label");
  const fmt = useFmt();
  const { data, error } = useApi<EventOut[]>("/api/events?limit=60", { refreshMs: 5000 });
  if (error) return <ErrorBox code={error.code} />;
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <Card pad={false} className="p-4">
        <Table head={[t("code"), t("sound"), t("station"), t("time"), t("step"), t("progress")]}>
          {data.map((e) => (
            <tr key={e.code} className="hover:bg-brand-faint/50">
              <Td>
                <Link href={`/admin/events/${e.code}`} className="font-semibold text-brand underline">
                  {e.code}
                </Link>
              </Td>
              <Td>
                <span className="flex flex-wrap items-center gap-2">
                  {label(e.label)} {e.is_demo ? <SimulatedBadge /> : null}
                </span>
              </Td>
              <Td>{e.station}</Td>
              <Td className="whitespace-nowrap">{fmt.dateTime(e.start)}</Td>
              <Td>
                <Badge tone={e.status === "false_alarm" ? "red" : e.status === "closed" ? "green" : e.step === 4 ? "amber" : "blue"}>
                  {e.status === "open" ? t("stepN", { n: e.step }) : t(e.status)}
                </Badge>
              </Td>
              <Td className="w-[160px]">
                <Progress value={e.progress} />
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
