"use client";

import { MessageSquareWarning, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { KindDot, KindIcon, PrecisionBadge, StageBadge, useCode } from "@/components/domain";
import { type BaseMap, MapView, type Pin, type Zone } from "@/components/map/MapView";
import { Badge, ButtonLink, cx, ErrorBox, KV, Loading } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { useApi } from "@/lib/api";
import { useFmt } from "@/lib/time";
import type { MapData, Project, Region } from "@/lib/types";

const STAGE_ORDER = ["building", "planned", "candidate", "on_hold", "operating"];
type Layer = "hydropower" | "wind" | "solar" | "reports" | "species";

export default function ResidentMapPage() {
  const t = useTranslations("residentMap");
  const kind = useCode("kind");
  const fmt = useFmt();
  const [region, setRegion] = useState("da-nang");
  const [baseMap, setBaseMap] = useState<BaseMap>("vietmap");
  const { data: regions } = useApi<Region[]>("/api/regions");
  const { data, error, reload } = useApi<MapData>(`/api/map?region=${region}`);
  const [q, setQ] = useState("");
  const [layers, setLayers] = useState<Set<Layer>>(new Set(["hydropower", "wind", "solar", "reports", "species"]));
  const [selected, setSelected] = useState<string | null>(null);
  const reg = regions?.find((r) => r.code === region);

  const communeName = useMemo(() => new Map((data?.communes ?? []).map((c) => [c.pcode, c])), [data]);
  const projects = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.projects ?? [])
      .filter((p) => layers.has(p.kind as Layer))
      .filter(
        (p) =>
          !term ||
          p.name.toLowerCase().includes(term) ||
          p.communes.some((c) => communeName.get(c)?.name.toLowerCase().includes(term)),
      )
      .sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) || a.name.localeCompare(b.name));
  }, [data, layers, q, communeName]);
  const sel = data?.projects.find((p) => p.id === selected) ?? null;

  const pins: Pin[] = useMemo(() => {
    const out: Pin[] = projects.map((p) => ({
      id: p.id,
      lon: p.lon,
      lat: p.lat,
      kind: p.kind,
      precision: p.location_precision,
      title: `${p.name} · ${kind(p.kind)}`,
      selected: p.id === selected,
      onClick: () => setSelected(p.id),
    }));
    if (layers.has("reports")) {
      for (const r of data?.reports ?? []) {
        out.push({
          id: r.code,
          lon: r.lon,
          lat: r.lat,
          kind: "report",
          precision: "commune",
          title: `${r.code} · ${t("residentReport")}`,
          onClick: () => setSelected(r.project_id),
        });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, data, layers, selected]);

  const zones: Zone[] = useMemo(
    () =>
      layers.has("species")
        ? (data?.species_areas ?? []).map((s) => ({
            id: s.code,
            lon: s.cell.lon,
            lat: s.cell.lat,
            cellDeg: s.cell.size_deg,
            tone: "green" as const,
          }))
        : [],
    [data, layers],
  );

  const counts = (k: string) => (data?.projects ?? []).filter((p) => p.kind === k).length;
  const toggle = (l: Layer) =>
    setLayers((s) => {
      const n = new Set(s);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      return n;
    });

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[400px_minmax(0,1fr)]">
      <aside className="flex flex-col gap-4 border-r border-line bg-surface p-6 lg:max-h-[calc(100vh-72px)] lg:overflow-y-auto">
        <div>
          <h1 className="text-h1 font-bold">{t("title")}</h1>
          <p className="mt-2 text-body text-ink-3">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("region")}>
          {(regions ?? []).map((r) => (
            <button
              key={r.code}
              onClick={() => {
                setRegion(r.code);
                setSelected(null);
              }}
              aria-pressed={region === r.code}
              className={cx(
                "rounded-full border px-3 py-1 text-small font-semibold",
                region === r.code ? "border-brand bg-brand-soft text-brand" : "border-line-strong text-ink-2",
              )}
            >
              {t(`regions.${r.code}`)}
              {r.is_sample ? ` · ${t("sample")}` : ""}
            </button>
          ))}
        </div>
        <label className="relative block">
          <span className="sr-only">{t("search")}</span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("search")}
            className="w-full rounded-control border border-line-strong px-4 py-3 text-body placeholder:text-ink-3 focus:border-brand focus:outline-none"
          />
          <Search className="absolute top-3.5 right-3.5 size-4 text-ink-3" aria-hidden />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("layers")}>
          {(["hydropower", "wind", "solar"] as const).map((k) => (
            <Chip key={k} on={layers.has(k)} onClick={() => toggle(k)} icon={<KindIcon kind={k} />}>
              {kind(k)} · {counts(k)}
            </Chip>
          ))}
          <Chip on={layers.has("reports")} onClick={() => toggle("reports")} icon={<KindIcon kind="report" />}>
            {t("reports")}
          </Chip>
          <Chip on={layers.has("species")} onClick={() => toggle("species")} icon={<KindIcon kind="gibbon" />}>
            {t("species")}
          </Chip>
        </div>
        {error ? <ErrorBox code={error.code} onRetry={reload} /> : null}
        {!data && !error ? <Loading /> : null}
        <p className="text-caption text-ink-3">{t("count", { n: projects.length })}</p>
        <ul className="flex flex-col gap-3">
          {projects.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setSelected(p.id)}
                aria-pressed={selected === p.id}
                className={cx(
                  "flex w-full items-center gap-3 rounded-card border px-4 py-3 text-left transition-colors",
                  selected === p.id ? "border-brand bg-brand-faint" : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <KindDot kind={p.kind} precision={p.location_precision} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">{p.name}</span>
                  <span className="block truncate text-small text-ink-3">
                    {kind(p.kind)}
                    {p.capacity_mw != null ? ` · ${fmt.number(p.capacity_mw, p.capacity_mw % 1 ? 1 : 0)} MW` : ""}
                  </span>
                </span>
                <StageBadge stage={p.stage} />
              </button>
            </li>
          ))}
        </ul>
        <ButtonLink href="/report" size="lg" className="sticky bottom-0 mt-2 w-full">
          <MessageSquareWarning className="size-4" /> {t("reportIssue")}
        </ButtonLink>
      </aside>
      <section className="relative min-h-[560px]">
        {reg ? (
          <MapView
            key={region}
            region={region}
            className="absolute inset-0"
            center={reg.center}
            zoom={reg.zoom}
            pins={pins}
            zones={zones}
            communes={data?.communes}
            onBaseMap={setBaseMap}
          />
        ) : null}
        {sel ? <ProjectCard p={sel} onClose={() => setSelected(null)} communes={communeName} /> : null}
        <Legend pending={data?.pending_publication ?? 0} baseMap={baseMap} />
      </section>
    </div>
  );
}

function Chip({
  on,
  onClick,
  icon,
  children,
}: {
  on: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-small font-semibold transition-colors",
        on ? "bg-brand text-white" : "border border-line-strong bg-surface text-ink-2",
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function ProjectCard({
  p,
  onClose,
  communes,
}: {
  p: Project;
  onClose: () => void;
  communes: Map<string, { name: string; tree_cover_pct: number; reserve: string | null }>;
}) {
  const t = useTranslations("residentMap.card");
  const kind = useCode("kind");
  const fmt = useFmt();
  const cs = p.communes.map((c) => communes.get(c)).filter(Boolean) as {
    name: string;
    tree_cover_pct: number;
    reserve: string | null;
  }[];
  const reserve = cs.find((c) => c.reserve)?.reserve;
  const tree = cs.length ? Math.max(...cs.map((c) => c.tree_cover_pct)) : null;
  const days = fmt.daysLeft(p.comments_close);
  return (
    <div className="absolute top-4 right-4 left-4 z-10 max-h-[calc(100%-2rem)] overflow-y-auto rounded-card border border-line bg-surface p-5 shadow-float sm:left-auto sm:w-[340px]">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          <StageBadge stage={p.stage} />
          {p.is_sample ? <Badge tone="amber">{t("sample")}</Badge> : null}
        </div>
        <button onClick={onClose} aria-label={t("close")} className="rounded-control p-1 hover:bg-moss">
          <X className="size-4" />
        </button>
      </div>
      <h2 className="mt-3 text-h2 font-bold">{p.name}</h2>
      <p className="mt-1 text-small text-ink-2">
        {kind(p.kind)} · {cs.map((c) => c.name).join(", ")}
      </p>
      <div className="mt-3">
        <KV label={t("capacity")} value={p.capacity_mw != null ? `${fmt.number(p.capacity_mw, 1)} MW` : "—"} />
        {p.stage === "operating" && p.commissioned ? <KV label={t("commissioned")} value={p.commissioned} /> : null}
        {p.expected_finish ? <KV label={t("expectedFinish")} value={p.expected_finish} /> : null}
        {tree != null ? <KV label={t("treeCover")} value={`${fmt.number(tree, 1)}%`} /> : null}
        <KV
          label={t("reserve")}
          value={reserve ? <Badge tone="red">{t("yes")}</Badge> : <span className="text-ink-3">{t("no")}</span>}
        />
        {days != null && days >= 0 ? <KV label={t("comments")} value={t("daysLeft", { n: days })} /> : null}
        <KV label={t("location")} value={<PrecisionBadge precision={p.location_precision} />} last />
      </div>
      <p className="mt-2 text-caption text-ink-3">
        {t("source")}: {p.location_source}
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <ButtonLink href={`/projects/${p.id}`}>{t("details")}</ButtonLink>
        <ButtonLink href={`/documents?project=${p.id}`} variant="secondary">
          {t("documents")}
        </ButtonLink>
      </div>
      <Link href={`/report?project=${p.id}`} className="mt-3 block text-center text-small font-semibold text-brand underline">
        {t("reportHere")}
      </Link>
    </div>
  );
}

function Legend({ pending, baseMap }: { pending: number; baseMap: BaseMap }) {
  const t = useTranslations("residentMap.legend");
  const kind = useCode("kind");
  return (
    <div className="absolute right-4 bottom-4 left-4 z-10 max-w-[560px] rounded-card sm:right-auto border border-line bg-surface/95 px-4 py-3 shadow-card">
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-ink-2">
        {["hydropower", "wind", "solar", "report"].map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <KindDot kind={k} size={20} />
            {k === "report" ? t("report") : kind(k)}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm border border-dashed border-brand bg-brand/15" />
          {t("species")}
        </li>
      </ul>
      <p className="mt-2 text-caption text-ink-3">{t("precision")}</p>
      <p className="mt-1 text-caption text-ink-3">{t("animals", { pending })}</p>
      <p className="mt-1 text-caption text-ink-3">{t(`basemap.${baseMap}`)}</p>
      <p className="mt-1 text-caption text-ink-3">{t("sources")}</p>
    </div>
  );
}
