import { describe, expect, it } from "vitest";
import { spectrogram } from "../src/lib/spectrogram";
import { decodeWav, encodeWav } from "../src/lib/wav";

/** P0-24: the clip player reads the API's WAV and draws its spectrogram. */
const SR = 16000;

function sine(hz: number, seconds: number, amp = 0.5): Float32Array {
  const out = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < out.length; i++) out[i] = amp * Math.sin((2 * Math.PI * hz * i) / SR);
  return out;
}

describe("decodeWav", () => {
  it("reads back what encodeWav wrote", async () => {
    const x = sine(440, 0.25);
    const { samples, sampleRate } = decodeWav(await encodeWav(x, SR).arrayBuffer());
    expect(sampleRate).toBe(SR);
    expect(samples.length).toBe(x.length);
    let err = 0;
    for (let i = 0; i < x.length; i++) err = Math.max(err, Math.abs(samples[i] - x[i]));
    expect(err).toBeLessThan(1e-4);
  });

  it("skips chunks before the data chunk", () => {
    const pcm = new Int16Array([0, 16384, -16384]);
    const chunks: [string, ArrayBuffer][] = [
      ["fmt ", fmt(SR)],
      ["LIST", new Uint8Array([1, 2, 3, 4]).buffer],
      ["data", pcm.buffer],
    ];
    const { samples } = decodeWav(riff(chunks));
    expect(Array.from(samples)).toEqual([0, 0.5, -0.5]);
  });

  it("rejects a file that is not 16-bit PCM WAV", () => {
    expect(() => decodeWav(new TextEncoder().encode("not audio at all, really").buffer)).toThrow("not_wav");
  });
});

describe("spectrogram", () => {
  it("puts a 1 kHz tone in the 1 kHz row", () => {
    const s = spectrogram(sine(1000, 1), SR, { columns: 50 });
    expect(s.columns.length).toBe(50);
    expect(s.maxHz).toBe(SR / 2);
    const col = s.columns[25];
    const peak = col.indexOf(Math.max(...col));
    expect(peak * s.hzPerRow).toBeGreaterThan(950);
    expect(peak * s.hzPerRow).toBeLessThan(1050);
  });

  it("scales values to 0..1 and keeps silence at the bottom", () => {
    const quiet = new Float32Array(SR);
    const loud = sine(3000, 1);
    const both = new Float32Array(2 * SR);
    both.set(quiet, 0);
    both.set(loud, SR);
    const s = spectrogram(both, SR, { columns: 20 });
    const all = s.columns.flatMap((c) => Array.from(c));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThanOrEqual(1);
    expect(Math.max(...s.columns[2])).toBeLessThan(0.05);
    expect(Math.max(...s.columns[17])).toBeGreaterThan(0.9);
  });
});

function fmt(rate: number): ArrayBuffer {
  const v = new DataView(new ArrayBuffer(16));
  v.setUint16(0, 1, true);
  v.setUint16(2, 1, true);
  v.setUint32(4, rate, true);
  v.setUint32(8, rate * 2, true);
  v.setUint16(12, 2, true);
  v.setUint16(14, 16, true);
  return v.buffer;
}

function riff(chunks: [string, ArrayBuffer][]): ArrayBuffer {
  const size = 12 + chunks.reduce((n, [, b]) => n + 8 + b.byteLength, 0);
  const out = new Uint8Array(size);
  const v = new DataView(out.buffer);
  const str = (o: number, s: string) => [...s].forEach((ch, i) => (out[o + i] = ch.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, size - 8, true);
  str(8, "WAVE");
  let o = 12;
  for (const [id, body] of chunks) {
    str(o, id);
    v.setUint32(o + 4, body.byteLength, true);
    out.set(new Uint8Array(body), o + 8);
    o += 8 + body.byteLength;
  }
  return out.buffer;
}
