"use client";

import { ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCode } from "@/components/domain";
import { useDetectorStatus } from "@/components/events/Detector";
import { Badge, Card, ErrorBox, Loading, Notice, PageHeader, SampleBadge, Stat, Table, Td } from "@/components/ui";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { Station } from "@/lib/types";

type Devices = {
  stations: Station[];
  models: { name: string; label: string; status: string; threshold: number }[];
};

const LOW = 20;

/** A8: recorders in the field and the model slot. Exact recorder positions are not shown, even here. */
export default function DevicesPage() {
  const t = useTranslations("devices");
  const place = useCode("place");
  const label = useCode("label");
  const fmt = useFmt();
  const { data, error, reload } = useApi<Devices>("/api/admin/devices", { refreshMs: 15_000 });
  const { data: det } = useDetectorStatus();

  if (error) return <ErrorBox code={error.code} onRetry={reload} />;
  if (!data) return <Loading />;
  const st = data.stations;
  const online = st.filter((s) => s.online);
  const low = st.filter((s) => s.online && s.battery_pct < LOW);
  const ready = data.models.filter((m) => m.status !== "missing").length;
  const modelName = (m?: string) =>
    !m ? "—" : m === "loudness_threshold" ? t("loudness") : t("modelMissing", { name: m });

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} badges={<SampleBadge />} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t("stats.online")}
          value={`${online.length} / ${st.length}`}
          tone="green"
          hint={t("stats.offline", { n: st.length - online.length })}
        />
        <Stat label={t("stats.low")} value={low.length} tone={low.length ? "amber" : "ink"} hint={t("stats.lowHint", { pct: LOW })} />
        <Stat
          label={t("stats.detector")}
          value={det?.active === "loudness_threshold" ? t("stats.loudness") : (det?.active ?? "—")}
          hint={det?.loudness ? t("stats.f1", { f1: det.loudness.f1_gunshot }) : undefined}
        />
        <Stat label={t("stats.models")} value={`${ready} / ${data.models.length}`} tone={ready ? "green" : "amber"} hint={t("stats.modelsHint")} />
      </div>

      <Card className="mt-5" pad={false} title={t("recorders")} subtitle={t("recordersHint")}>
        <div className="px-2 pb-2">
          <Table head={[t("col.recorder"), t("col.project"), t("col.battery"), t("col.upload"), t("col.model"), t("col.status")]}>
            {st.map((s) => (
              <tr key={s.id}>
                <Td>
                  <p className="font-semibold text-ink">{s.id}</p>
                  <p className="text-caption text-ink-3">{place(s.place)}</p>
                </Td>
                <Td>{s.project_name ?? "—"}</Td>
                <Td>{s.battery_pct}%</Td>
                <Td>{fmt.relative(s.last_upload)}</Td>
                <Td>{modelName(s.model)}</Td>
                <Td>
                  {!s.online ? (
                    <Badge tone="red">{t("offline")}</Badge>
                  ) : s.battery_pct < LOW ? (
                    <Badge tone="amber">{t("lowBattery")}</Badge>
                  ) : (
                    <Badge tone="green">{t("online")}</Badge>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>

      <Card className="mt-5" pad={false} title={t("models")} subtitle={t("modelsHint")}>
        <div className="px-2 pb-2">
          <Table head={[t("col.modelName"), t("col.sound"), t("col.threshold"), t("col.status")]}>
            {data.models.map((m) => (
              <tr key={m.name}>
                <Td>
                  <span className="font-mono text-small">{m.name}.onnx</span>
                </Td>
                <Td>{label(m.label)}</Td>
                <Td>{m.threshold}</Td>
                <Td>
                  <Badge tone={m.status === "missing" ? "gray" : "green"}>{t(`modelStatus.${m.status === "missing" ? "missing" : "ready"}`)}</Badge>
                </Td>
              </tr>
            ))}
          </Table>
        </div>
      </Card>
      <div className="mt-4 flex flex-col gap-3">
        <Notice tone="amber">{t("loudnessNote")}</Notice>
        <Notice icon={<ShieldCheck className="size-4" />}>{t("approvalNote")}</Notice>
      </div>
    </>
  );
}
