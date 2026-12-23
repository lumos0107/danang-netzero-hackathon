"use client";

import {
  AudioLines,
  Bell,
  Check,
  CircleCheck,
  FileWarning,
  Footprints,
  Lock,
  Mic,
  Merge,
  MessageSquareWarning,
  UserRound,
  X as XIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ApiError, postJson } from "@/lib/api";
import { useMe } from "@/lib/persona";
import { useFmt } from "@/lib/time";
import type { EventOut, HistoryItem } from "@/lib/types";
import { useCode } from "../domain";
import { Badge, Button, cx, ErrorBox, inputClass, Notice } from "../ui";

export const STEP_KEYS = ["record", "listen", "merge", "review", "alert", "field_check", "close"] as const;

type NodeState = "done" | "now" | "todo" | "skipped" | "rejected";

/** State of each of the 7 steps. A false alarm stops at step 4; the event is kept, never deleted. */
export function stepStates(ev: EventOut): NodeState[] {
  return STEP_KEYS.map((_, i) => {
    const n = i + 1;
    if (ev.status === "closed") return "done";
    if (ev.status === "false_alarm") return n <= 4 ? "done" : "skipped";
    if (n < ev.step) return "done";
    if (n === ev.step) return "now";
    return "todo";
  });
}

function last(history: HistoryItem[] | undefined, action: string) {
  return [...(history ?? [])].reverse().find((h) => h.action === action);
}

/** One-line detail per step, from the audit history. */
function useStepDetails(ev: EventOut) {
  const t = useTranslations("event");
  const label = useCode("label");
  const role = useCode("role");
  const fmt = useFmt();
  const h = ev.history;
  const reviewed = last(h, "event.confirm") ?? last(h, "event.false_alarm");
  const field = last(h, "event.field_result");
  const scoreText =
    ev.detector === "loudness_threshold"
      ? t("detail.loudness", { db: ev.score.toFixed(1) })
      : t("detail.score", { score: ev.score.toFixed(2) });
  return [
    `${ev.station} · ${fmt.timeSec(ev.start)}`,
    `${label(ev.label)} · ${scoreText}`,
    t("detail.windows", { n: ev.windows }),
    reviewed
      ? `${reviewed.actor_name ?? reviewed.actor} · ${fmt.time(reviewed.at)}`
      : ev.status === "open" && ev.step === 4
        ? t("detail.waiting", { who: role(ev.next_actor ?? "moderator") })
        : t("detail.person"),
    ev.public_after ? t("detail.publicAfter", { date: fmt.dateTime(ev.public_after) }) : t("detail.alertWho"),
    field ? t(`fieldResult.${String(field.data.result)}`) : t("detail.ranger"),
    ev.status === "open" ? t("detail.lockOnClose") : t("detail.locked"),
  ];
}

const ICONS = [Mic, AudioLines, Merge, UserRound, Bell, Footprints, Lock];

function Node({
  x,
  y,
  w = 142,
  state,
  icon,
  title,
  sub,
}: {
  x: number;
  y: number;
  w?: number;
  state: NodeState;
  icon: ReactNode;
  title: string;
  sub: string;
}) {
  const style = {
    done: "border-line-strong bg-surface",
    now: "border-amber bg-amber-soft ring-2 ring-amber/30",
    todo: "border-dashed border-line-strong bg-cream text-ink-3",
    skipped: "border-dashed border-line bg-page opacity-50",
    rejected: "border-red bg-red-soft",
  }[state];
  const iconStyle = {
    done: "bg-brand text-white",
    now: "bg-amber text-white",
    todo: "bg-moss text-ink-3",
    skipped: "bg-moss text-ink-3",
    rejected: "bg-red text-white",
  }[state];
  return (
    <div
      className={cx("absolute rounded-tile border px-3 py-2.5 shadow-card", style)}
      style={{ left: x, top: y, width: w, minHeight: 74 }}
    >
      <div className="flex items-center gap-2">
        <span className={cx("inline-flex size-6 shrink-0 items-center justify-center rounded-md", iconStyle)}>
          {icon}
        </span>
        <span className="text-small leading-tight font-semibold text-ink">{title}</span>
      </div>
      <p className="mt-1.5 line-clamp-2 text-caption text-ink-3">{sub}</p>
    </div>
  );
}

function EdgeLabel({ x, y, tone = "green", children }: { x: number; y: number; tone?: string; children: ReactNode }) {
  const c = {
    green: "border-brand/40 text-brand",
    amber: "border-amber text-amber-ink",
    red: "border-red text-red-ink",
    blue: "border-blue text-blue-ink",
  }[tone];
  return (
    <span
      className={cx("absolute -translate-x-1/2 rounded-full border bg-surface px-2 py-0.5 text-caption font-semibold whitespace-nowrap", c)}
      style={{ left: x, top: y }}
    >
      {children}
    </span>
  );
}

/** The 7-step process graph (A3), with the reject branch, the repeat loops and linked reports. */
export function StepGraph({ ev }: { ev: EventOut }) {
  const t = useTranslations("event");
  const states = stepStates(ev);
  const details = useStepDetails(ev);
  const W = 1112;
  const X = (i: number) => 8 + i * 158;
  const Y = 140;
  const mid = Y + 37;
  const green = "#24704C";
  const grey = "#B9CABD";
  const col = (i: number) => (states[i] === "done" && states[i + 1] !== "todo" && states[i + 1] !== "skipped" ? green : grey);
  const falseAlarm = ev.status === "false_alarm";
  // the graph is drawn at 1112 x 360 and scaled down to fit narrower cards (scrolls below 65 %)
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setScale(Math.max(0.65, Math.min(1, e.contentRect.width / W))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={frame} className="overflow-x-auto">
      <div style={{ width: W * scale, height: 360 * scale }}>
      <div className="relative origin-top-left" style={{ width: W, height: 360, transform: `scale(${scale})` }}>
        <svg width={W} height={360} className="absolute inset-0" aria-hidden>
          <defs>
            {["g", "r", "a", "b", "x"].map((k) => (
              <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path
                  d="M0 0 L10 5 L0 10 z"
                  fill={{ g: green, r: "#D2574A", a: "#D08A3C", b: "#3E8FC2", x: grey }[k]}
                />
              </marker>
            ))}
          </defs>
          {STEP_KEYS.slice(0, -1).map((_, i) => (
            <line
              key={i}
              x1={X(i) + 142}
              y1={mid}
              x2={X(i + 1) - 2}
              y2={mid}
              stroke={col(i)}
              strokeWidth={2}
              markerEnd={`url(#arrow-${col(i) === green ? "g" : "x"})`}
            />
          ))}
          {/* resident reports joined while merging (blue) */}
          <path
            d={`M ${X(2) + 71} ${Y} V 70 H ${X(2) + 120} M ${X(2) + 280} 44 C ${X(3) + 120} 44, ${X(3) + 110} 80, ${X(3) + 100} ${Y - 2}`}
            fill="none"
            stroke={ev.linked_reports.length ? "#3E8FC2" : grey}
            strokeWidth={2}
            markerEnd={`url(#arrow-${ev.linked_reports.length ? "b" : "x"})`}
          />
          {/* more evidence: stays at step 4 */}
          <path
            d={`M ${X(3) + 30} ${Y + 76} C ${X(3) + 10} ${Y + 130}, ${X(2) + 60} ${Y + 130}, ${X(2) + 90} ${Y + 78}`}
            fill="none"
            stroke="#D08A3C"
            strokeWidth={2}
            strokeDasharray="5 5"
            markerEnd="url(#arrow-a)"
          />
          {/* unclear field check returns to step 4 */}
          <path
            d={`M ${X(5) + 50} ${Y} C ${X(5) + 30} ${Y - 70}, ${X(3) + 120} ${Y - 70}, ${X(3) + 110} ${Y - 2}`}
            fill="none"
            stroke="#D08A3C"
            strokeWidth={2}
            strokeDasharray="5 5"
            markerEnd="url(#arrow-a)"
          />
          {/* not a threat: closed as false alarm, kept for training */}
          <path
            d={`M ${X(3) + 110} ${Y + 76} V ${Y + 167} H ${X(4) - 2}`}
            fill="none"
            stroke={falseAlarm ? "#D2574A" : "#E8B4AC"}
            strokeWidth={2}
            markerEnd="url(#arrow-r)"
          />
        </svg>
        <Node
          x={X(2) + 120}
          y={12}
          w={160}
          state={ev.linked_reports.length ? "done" : "todo"}
          icon={<MessageSquareWarning className="size-3.5" />}
          title={t("graph.reports")}
          sub={ev.linked_reports.length ? ev.linked_reports.join(", ") : t("graph.noReports")}
        />
        {STEP_KEYS.map((k, i) => {
          const Icon = ICONS[i];
          return (
            <Node
              key={k}
              x={X(i)}
              y={Y}
              state={states[i]}
              icon={<Icon className="size-3.5" />}
              title={`${i + 1}. ${t(`steps.${k}`)}`}
              sub={details[i]}
            />
          );
        })}
        <Node
          x={X(4)}
          y={Y + 132}
          w={190}
          state={falseAlarm ? "rejected" : "todo"}
          icon={<XIcon className="size-3.5" />}
          title={t("graph.falseAlarm")}
          sub={t("graph.keptForTraining")}
        />
        <EdgeLabel x={X(1) - 8} y={Y - 30}>{t("graph.e1")}</EdgeLabel>
        <EdgeLabel x={X(2) - 8} y={Y + 84}>{t("graph.e2")}</EdgeLabel>
        <EdgeLabel x={X(3) - 8} y={Y - 30}>{t("graph.e3")}</EdgeLabel>
        <EdgeLabel x={X(4) - 8} y={Y - 30}>{t("graph.e4")}</EdgeLabel>
        <EdgeLabel x={X(5) - 8} y={Y + 84}>{t("graph.e5")}</EdgeLabel>
        <EdgeLabel x={X(6) - 8} y={Y - 30}>{t("graph.e6")}</EdgeLabel>
        <EdgeLabel x={X(4) + 70} y={Y - 74} tone="amber">
          {t("graph.unclear")}
        </EdgeLabel>
        <EdgeLabel x={X(3) - 10} y={Y + 112} tone="amber">
          {t("graph.moreEvidence")}
        </EdgeLabel>
        <EdgeLabel x={X(3) + 112} y={Y + 140} tone="red">
          {t("graph.notThreat")}
        </EdgeLabel>
        <EdgeLabel x={X(2) - 100} y={56} tone="blue">
          {t("graph.sameTime")}
        </EdgeLabel>
      </div>
      </div>
    </div>
  );
}

export function GraphLegend() {
  const t = useTranslations("event.legend");
  const items = [
    ["#24704C", t("main")],
    ["#3E8FC2", t("sameTime")],
    ["#D08A3C", t("repeat")],
    ["#D2574A", t("rejected")],
  ];
  return (
    <ul className="flex flex-wrap items-center gap-4 text-small text-ink-2">
      {items.map(([c, l]) => (
        <li key={l} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: c }} />
          {l}
        </li>
      ))}
    </ul>
  );
}

/** "Steps so far": every logged step in time order, then what comes next. */
export function StepList({ ev }: { ev: EventOut }) {
  const t = useTranslations("event");
  const action = useCode("auditAction");
  const label = useCode("label");
  const role = useCode("role");
  const fmt = useFmt();
  const describe = (h: HistoryItem): string => {
    const d = h.data;
    switch (h.action) {
      case "event.recorded":
        return t("list.recorded", { station: String(d.station ?? ev.station) });
      case "event.listened":
        return t("list.listened", {
          label: label(String(d.label ?? ev.label)),
          detector: t(`detector.${d.detector === "loudness_threshold" ? "loudness" : d.detector === "simulated_sample" ? "simulated" : "model"}`),
        });
      case "event.merged":
        return t("list.merged", { n: Number(d.windows ?? 1) });
      case "event.field_result":
        return t(`fieldResult.${String(d.result)}`);
      default:
        return d.reason ? String(d.reason) : h.actor === "system" ? t("list.system") : "";
    }
  };
  const states = stepStates(ev);
  const upcoming = STEP_KEYS.map((k, i) => ({ k, i, s: states[i] })).filter((x) => x.s === "now" || x.s === "todo");
  return (
    <ol className="divide-y divide-line">
      {(ev.history ?? []).map((h) => (
        <li key={h.seq} className="grid grid-cols-[88px_1fr_auto] items-center gap-4 py-3">
          <span className="text-small font-semibold text-ink tabular-nums">{fmt.timeSec(h.at)}</span>
          <span className="min-w-0">
            <span className="block text-small font-semibold text-ink">{action(h.action)}</span>
            <span className="block truncate text-caption text-ink-3">
              {[describe(h), h.actor !== "system" ? (h.actor_name ?? h.actor) : ""].filter(Boolean).join(" · ")}
            </span>
          </span>
          <Badge tone={h.action === "event.false_alarm" ? "red" : "green"}>{t("list.done")}</Badge>
        </li>
      ))}
      {upcoming.map(({ k, i, s }) => (
        <li key={k} className="grid grid-cols-[88px_1fr_auto] items-center gap-4 py-3">
          <span className="text-small text-ink-3">—</span>
          <span>
            <span className="block text-small font-semibold text-ink">
              {i + 1}. {t(`steps.${k}`)}
            </span>
            <span className="block text-caption text-ink-3">
              {s === "now" && ev.next_actor ? t("list.waitingFor", { who: role(ev.next_actor) }) : t(`stepHelp.${k}`)}
            </span>
          </span>
          <Badge tone={s === "now" ? "amber" : "gray"}>{s === "now" ? t("list.now") : t("list.later")}</Badge>
        </li>
      ))}
    </ol>
  );
}

/** Buttons for the person at steps 4-7. Nothing advances past step 4 without a person. */
export function ReviewActions({ ev, onDone }: { ev: EventOut; onDone: (ev: EventOut) => void }) {
  const t = useTranslations("event.actions");
  const role = useCode("role");
  const { data: me } = useMe();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | undefined>();
  const run = async (action: string, result?: string) => {
    setBusy(action + (result ?? ""));
    setErr(undefined);
    try {
      const out = await postJson<EventOut>(`/api/events/${ev.code}/actions`, { action, reason, result });
      setReason("");
      onDone(out);
    } catch (e) {
      setErr(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusy(null);
    }
  };
  if (ev.status !== "open") {
    return (
      <Notice tone={ev.status === "false_alarm" ? "amber" : "green"} icon={<CircleCheck className="size-4" />}>
        {ev.status === "false_alarm" ? t("closedFalse") : t("closedDone")}
      </Notice>
    );
  }
  const can = (a: string) => ev.allowed_actions.includes(a);
  const allowedRoles = ev.step === 6 ? ["ranger", "moderator"] : ["moderator"];
  const mayAct = me && allowedRoles.includes(me.role);
  return (
    <div className="space-y-3">
      {!mayAct ? (
        <Notice tone="amber">{t("notYou", { who: role(ev.next_actor ?? "moderator") })}</Notice>
      ) : null}
      {can("confirm") ? (
        <Button className="w-full" busy={busy === "confirm"} disabled={!mayAct} onClick={() => run("confirm")}>
          <Check className="size-4" /> {t("confirm")}
        </Button>
      ) : null}
      {can("more_evidence") ? (
        <Button variant="secondary" className="w-full" busy={busy === "more_evidence"} disabled={!mayAct} onClick={() => run("more_evidence")}>
          <FileWarning className="size-4" /> {t("more_evidence")}
        </Button>
      ) : null}
      {can("false_alarm") ? (
        <Button variant="danger" className="w-full" busy={busy === "false_alarm"} disabled={!mayAct} onClick={() => run("false_alarm")}>
          <XIcon className="size-4" /> {t("false_alarm")}
        </Button>
      ) : null}
      {can("send_alert") ? (
        <Button className="w-full" busy={busy === "send_alert"} disabled={!mayAct} onClick={() => run("send_alert")}>
          <Bell className="size-4" /> {t("send_alert")}
        </Button>
      ) : null}
      {can("field_result") ? (
        <div className="grid gap-2">
          <p className="text-small font-semibold">{t("fieldTitle")}</p>
          {(["confirmed", "not_found", "unclear"] as const).map((r) => (
            <Button
              key={r}
              variant={r === "confirmed" ? "primary" : r === "unclear" ? "soft" : "secondary"}
              busy={busy === "field_result" + r}
              disabled={!mayAct}
              onClick={() => run("field_result", r)}
            >
              {t(`field.${r}`)}
            </Button>
          ))}
        </div>
      ) : null}
      {can("close") ? (
        <Button className="w-full" busy={busy === "close"} disabled={!mayAct} onClick={() => run("close")}>
          <Lock className="size-4" /> {t("close")}
        </Button>
      ) : null}
      <label className="block pt-1">
        <span className="mb-1.5 block text-small font-semibold">{t("note")}</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          placeholder={t("optional")}
          className={inputClass}
        />
        <span className="mt-1 block text-caption text-ink-3">{t("saved")}</span>
      </label>
      {err ? <ErrorBox code={err} /> : null}
    </div>
  );
}
