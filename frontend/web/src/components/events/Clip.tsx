"use client";

import { ExternalLink, Lock, Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button, Loading, Notice } from "@/components/ui";
import { clipNote } from "@/lib/clipNote";
import { STATIC_DEMO } from "@/lib/demo";
import { type Spectrogram, spectrogram } from "@/lib/spectrogram";
import type { EventOut } from "@/lib/types";
import { decodeWav } from "@/lib/wav";

type Loaded = { url: string; spec: Spectrogram; seconds: number };
type Problem = "denied" | "none" | "failed" | "demo";

// dark teal (design "Spectrogram" fill) -> brand green -> pale leaf
const STOPS: [number, [number, number, number]][] = [
  [0, [20, 46, 43]],
  [0.45, [36, 112, 76]],
  [0.75, [150, 196, 120]],
  [1, [244, 242, 196]],
];

function colour(v: number): [number, number, number] {
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i];
    if (v <= b) {
      const [a, ca] = STOPS[i - 1];
      const f = (v - a) / (b - a);
      return [0, 1, 2].map((k) => Math.round(ca[k] + (cb[k] - ca[k]) * f)) as [number, number, number];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/**
 * Plays the sound kept for an event and draws its spectrogram, so the reviewer listens before
 * deciding (step 4). The API serves it to moderators and rangers only.
 */
export function ClipPlayer({ ev }: { ev: EventOut }) {
  const t = useTranslations("clip");
  const has = ev.clip !== null;
  const key = `${ev.code}#${ev.clip?.seconds ?? 0}`;
  const [state, setState] = useState<{ key: string; clip?: Loaded; problem?: Problem }>({ key: "" });
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!has) return;
    let alive = true;
    let url = "";
    // recordings are not published with the static GitHub Pages copy (P0-48)
    if (STATIC_DEMO) {
      queueMicrotask(() => alive && setState({ key, problem: "demo" }));
      return () => {
        alive = false;
      };
    }
    fetch(`/api/events/${ev.code}/clip`, { credentials: "same-origin", cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401 || res.status === 403) throw new Error("denied");
        if (res.status === 404) throw new Error("none");
        if (!res.ok) throw new Error("failed");
        const buf = await res.arrayBuffer();
        const { samples, sampleRate } = decodeWav(buf);
        if (!alive) return;
        url = URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
        setState({ key, clip: { url, spec: spectrogram(samples, sampleRate), seconds: samples.length / sampleRate } });
      })
      .catch((e: Error) => {
        if (alive) setState({ key, problem: e.message === "denied" || e.message === "none" ? e.message : "failed" });
      });
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ev.code, key, has]);

  const clip = state.key === key ? state.clip : undefined;
  const problem = state.key === key ? state.problem : undefined;

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext("2d");
    if (!clip || !c || !g) return;
    const { columns } = clip.spec;
    const rows = columns[0]?.length ?? 0;
    c.width = columns.length;
    c.height = rows;
    const img = g.createImageData(columns.length, rows);
    columns.forEach((col, x) => {
      for (let r = 0; r < rows; r++) {
        const [cr, cg, cb] = colour(col[r]);
        const o = ((rows - 1 - r) * columns.length + x) * 4; // 0 Hz at the bottom
        img.data[o] = cr;
        img.data[o + 1] = cg;
        img.data[o + 2] = cb;
        img.data[o + 3] = 255;
      }
    });
    g.putImageData(img, 0, 0);
  }, [clip]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      if (audio.current) setTime(audio.current.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  if (!has || problem === "none") return <p className="text-small text-ink-3">{t("none")}</p>;
  if (problem === "denied")
    return (
      <Notice tone="blue" icon={<Lock className="size-4" />}>
        {t("denied")}
      </Notice>
    );
  if (problem === "demo") return <Notice tone="amber">{t("demo")}</Notice>;
  if (problem) return <Notice tone="red">{t("failed")}</Notice>;
  if (!clip) return <Loading />;

  const seek = (s: number) => {
    const a = audio.current;
    if (!a) return;
    a.currentTime = Math.max(0, Math.min(clip.seconds, s));
    setTime(a.currentTime);
  };
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  };
  const pct = clip.seconds ? (time / clip.seconds) * 100 : 0;
  const khz = Math.round(clip.spec.maxHz / 1000);
  const n = clipNote(ev.clip, ev);
  const note =
    n.kind === "dataset" ? (
      <>
        {t("dataset", { place: t(`places.${n.source.place}`), year: n.source.year })}{" "}
        {t("credit", { citation: n.source.citation, licence: n.source.licence })}{" "}
        {n.link ? (
          <a href={n.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline">
            {t("datasetLink")}
            <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : null}
      </>
    ) : n.kind === "recorder" ? (
      t("recorder", { station: n.station })
    ) : (
      t(n.kind)
    );

  return (
    <div className="flex flex-col gap-3">
      <div
        className="relative h-36 cursor-pointer overflow-hidden rounded-tile bg-[#142e2b]"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          seek(((e.clientX - r.left) / r.width) * clip.seconds);
        }}
      >
        <canvas ref={canvas} role="img" aria-label={t("spectrogram", { khz })} className="block h-full w-full" />
        <span className="pointer-events-none absolute top-1.5 left-2 text-caption text-white/70">
          {t("khz", { khz })}
        </span>
        <span className="pointer-events-none absolute bottom-1.5 left-2 text-caption text-white/70">0</span>
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" onClick={toggle} aria-pressed={playing}>
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
          {playing ? t("pause") : t("play", { s: Math.max(1, Math.round(clip.seconds)) })}
        </Button>
        <input
          type="range"
          min={0}
          max={clip.seconds}
          step={0.01}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label={t("position")}
          className="min-w-32 flex-1 accent-brand"
        />
        <span className="text-small text-ink-2 tabular-nums">
          {mmss(time)} / {mmss(clip.seconds)}
        </span>
      </div>
      <audio
        ref={audio}
        src={clip.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setTime(clip.seconds);
        }}
      />
      <Notice tone={n.kind === "synthetic" || n.kind === "dataset" ? "amber" : "blue"}>{note}</Notice>
      <p className="text-caption text-ink-3">{t("who")}</p>
    </div>
  );
}
