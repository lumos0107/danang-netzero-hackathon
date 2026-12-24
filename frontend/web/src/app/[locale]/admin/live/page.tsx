"use client";

import { ArrowRight, AudioLines, GitBranch, Laptop, Mic, Plus, Smartphone, Square, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { DetectorNotice } from "@/components/events/Detector";
import { Badge, Button, ButtonLink, Card, cx, ErrorBox, KV, Notice, PageHeader, SimulatedBadge } from "@/components/ui";
import { ApiError, postJson } from "@/lib/api";
import { STATIC_DEMO } from "@/lib/demo";
import type { EventOut } from "@/lib/types";
import { encodeWav, peakDbfs } from "@/lib/wav";

type IngestResult = {
  detector: string;
  score: number;
  peak_dbfs: number;
  noise_db: number;
  detected: boolean;
  event: EventOut | null;
  merged: boolean;
};

const STATION = "MIC-LAPTOP";

// Copies every audio block to the page; the page cuts 1-second chunks.
const TAP = `class Tap extends AudioWorkletProcessor {
  process(inputs) { const ch = inputs[0] && inputs[0][0]; if (ch) this.port.postMessage(ch.slice(0)); return true; }
}
registerProcessor("ecolisten-tap", Tap);`;

export default function LiveDemoPage() {
  const t = useTranslations("live");
  const [recording, setRecording] = useState(false);
  const [err, setErr] = useState<string>();
  const [level, setLevel] = useState(-100);
  const [last, setLast] = useState<IngestResult | null>(null);
  const [latency, setLatency] = useState<number | null>(null);
  const [events, setEvents] = useState<EventOut[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [rate, setRate] = useState<number | null>(null);
  const [busySample, setBusySample] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stop = useRef<() => void>(() => {});

  useEffect(() => () => stop.current(), []);

  const send = async (samples: Float32Array, sampleRate: number) => {
    const fd = new FormData();
    fd.append("file", encodeWav(samples, sampleRate), "chunk.wav");
    fd.append("station_id", STATION);
    fd.append("region", "da-nang");
    const t0 = performance.now();
    const res = await fetch("/api/ingest/audio", { method: "POST", body: fd });
    if (!res.ok) throw new Error(`ingest_${res.status}`);
    const out = (await res.json()) as IngestResult;
    setLatency(Math.round(performance.now() - t0));
    setLast(out);
    if (out.event) {
      const ev = out.event;
      setEvents((list) => [ev, ...list.filter((e) => e.code !== ev.code)].slice(0, 6));
    }
  };

  const start = async () => {
    setErr(undefined);
    // no API behind the static GitHub Pages copy: say so before asking for the microphone (P0-48)
    if (STATIC_DEMO) {
      setErr("static_demo");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
    } catch {
      setErr("mic_denied");
      return;
    }
    const ctx = new AudioContext();
    setRate(ctx.sampleRate);
    const src = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    src.connect(analyser);
    const url = URL.createObjectURL(new Blob([TAP], { type: "application/javascript" }));
    await ctx.audioWorklet.addModule(url);
    URL.revokeObjectURL(url);
    const tap = new AudioWorkletNode(ctx, "ecolisten-tap");
    const mute = ctx.createGain();
    mute.gain.value = 0;
    src.connect(tap).connect(mute).connect(ctx.destination);

    let parts: Float32Array[] = [];
    let n = 0;
    tap.port.onmessage = (e: MessageEvent<Float32Array>) => {
      parts.push(e.data);
      n += e.data.length;
      if (n >= ctx.sampleRate) {
        const chunk = new Float32Array(n);
        let o = 0;
        for (const p of parts) {
          chunk.set(p, o);
          o += p.length;
        }
        parts = [];
        n = 0;
        setLevel(peakDbfs(chunk));
        send(chunk, ctx.sampleRate).catch(() => setErr("ingest_failed"));
      }
    };

    // live spectrogram: scroll left, draw the newest column on the right
    const bins = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const draw = () => {
      const c = canvas.current;
      const g = c?.getContext("2d");
      if (c && g) {
        analyser.getByteFrequencyData(bins);
        g.drawImage(c, -2, 0);
        const h = c.height;
        for (let y = 0; y < h; y++) {
          const v = bins[Math.floor(((h - y) / h) * bins.length * 0.6)] / 255;
          g.fillStyle = `rgba(${Math.round(120 + 100 * v)}, ${Math.round(160 + 80 * v)}, ${Math.round(110 + 40 * v)}, ${0.08 + v * 0.92})`;
          g.fillRect(c.width - 2, y, 2, 1);
        }
      }
      raf = requestAnimationFrame(draw);
    };
    const c = canvas.current;
    if (c) {
      const g = c.getContext("2d");
      if (g) {
        g.fillStyle = "#173D2A";
        g.fillRect(0, 0, c.width, c.height);
      }
    }
    draw();
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    setRecording(true);
    stop.current = () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
      tap.port.onmessage = null;
      stream.getTracks().forEach((tr) => tr.stop());
      ctx.close();
      setRecording(false);
    };
  };

  const sample = async () => {
    setBusySample(true);
    try {
      const ev = await postJson<EventOut>("/api/events/sample", { region: "da-nang", station_id: STATION });
      setEvents((list) => [ev, ...list].slice(0, 6));
    } catch (e) {
      setErr(e instanceof ApiError ? e.code : "generic");
    } finally {
      setBusySample(false);
    }
  };

  const current = events[0];
  const levelTone = level > -6 ? "red" : level > -45 ? "green" : "gray";
  const steps = [
    { icon: Smartphone, title: t("s1"), sub: t("s1Hint") },
    { icon: Laptop, title: t("s2"), sub: rate ? t("s2Hint", { khz: (rate / 1000).toFixed(1) }) : t("s2Idle") },
    { icon: AudioLines, title: t("s3"), sub: t("s3Hint") },
    { icon: UserRound, title: t("s4"), sub: t("s4Hint") },
  ];
  const active = recording ? (last?.detected ? 3 : 1) : 0;
  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            {recording ? <Badge tone="red">{t("recording")}</Badge> : null}
            {recording ? (
              <Button variant="danger" onClick={() => stop.current()}>
                <Square className="size-4" /> {t("stop")}
              </Button>
            ) : (
              <Button onClick={start}>
                <Mic className="size-4" /> {t("start")}
              </Button>
            )}
          </>
        }
      />
      <ol className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-4">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className={cx(
              "rounded-card border bg-surface p-5 shadow-card",
              i === active ? "border-brand ring-1 ring-brand" : "border-line",
            )}
          >
            <div className="flex items-start justify-between">
              <span
                className={cx(
                  "inline-flex size-10 items-center justify-center rounded-control",
                  i === active ? "bg-brand text-white" : "bg-brand-soft text-brand",
                )}
              >
                <s.icon className="size-5" />
              </span>
              <span className="text-small text-ink-3">{i + 1}</span>
            </div>
            <p className="mt-3 text-body font-semibold">{s.title}</p>
            <p className="text-small text-ink-3">{s.sub}</p>
          </li>
        ))}
      </ol>
      {err ? (
        <div className="mb-4">
          <ErrorBox code={err} />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_400px]">
        <Card
          title={t("liveSound")}
          subtitle={t("liveHint", { s: elapsed })}
          action={
            recording ? (
              <Badge tone={levelTone}>{levelTone === "red" ? t("tooLoud") : levelTone === "green" ? t("goodLevel") : t("quiet")}</Badge>
            ) : null
          }
        >
          <canvas
            ref={canvas}
            width={760}
            height={190}
            className="h-[190px] w-full rounded-tile bg-brand-dark"
            aria-label={t("spectrogram")}
          />
          <div className="mt-3 grid grid-cols-[110px_1fr_80px] items-center gap-3 text-small">
            <span className="text-ink-2">{t("level")}</span>
            <span className="h-2 overflow-hidden rounded-full bg-moss">
              <span
                className={cx("block h-full rounded-full", levelTone === "red" ? "bg-red" : "bg-brand")}
                style={{ width: `${Math.max(0, Math.min(100, ((level + 80) / 80) * 100))}%` }}
              />
            </span>
            <span className="text-right tabular-nums">{level > -100 ? `${level.toFixed(1)} dBFS` : "—"}</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={sample} busy={busySample}>
              <Plus className="size-4" /> {t("sample")}
            </Button>
          </div>
          <p className="mt-2 text-caption text-ink-3">{t("sampleHint")}</p>
        </Card>
        <div className="flex flex-col gap-5">
          <Card>
            <p className="text-small text-ink-2">{t("heardNow")}</p>
            <p className="mt-1 text-h1 font-bold">
              {last ? (last.detected ? t("loudSound") : t("nothing")) : current ? t("sampleCreated") : "—"}
            </p>
            {last ? (
              <p className="mt-1 text-display font-bold text-brand">
                {last.detector === "loudness_threshold" ? `${last.score.toFixed(1)} dB` : last.score.toFixed(2)}
                <span className="ml-2 text-small font-normal text-ink-3">
                  {last.detector === "loudness_threshold" ? t("impulsiveness") : t("modelScore")}
                </span>
              </p>
            ) : null}
            <div className="mt-2">
              <KV label={t("latency")} value={latency != null ? `${(latency / 1000).toFixed(1)} s` : "—"} />
              <KV label={t("noise")} value={last ? `${last.noise_db.toFixed(1)} dB` : "—"} />
              <KV label={t("event")} value={current ? `${current.code}${last?.merged ? ` · ${t("merged")}` : ""}` : "—"} last />
            </div>
            {current ? (
              <div className="mt-3 grid gap-2">
                <ButtonLink href={`/admin/alerts?code=${current.code}`}>
                  <ArrowRight className="size-4" /> {t("toReview")}
                </ButtonLink>
                <ButtonLink href={`/admin/events/${current.code}`} variant="secondary">
                  <GitBranch className="size-4" /> {t("toSteps")}
                </ButtonLink>
              </div>
            ) : null}
          </Card>
          <Notice tone="amber">{t("warning")}</Notice>
          <DetectorNotice />
          {events.length ? (
            <Card title={t("created")}>
              <ul className="divide-y divide-line">
                {events.map((e) => (
                  <li key={e.code} className="flex items-center justify-between gap-2 py-2 text-small">
                    <ButtonLink href={`/admin/events/${e.code}`} variant="ghost" size="sm">
                      {e.code}
                    </ButtonLink>
                    <span className="flex items-center gap-2">
                      <SimulatedBadge />
                      <Badge tone="amber">{t("waits")}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
      <p className="mt-6 text-caption text-ink-3">{t("footer")}</p>
    </>
  );
}
