/** Encode mono float samples (-1..1) as a 16-bit PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const bytes = 44 + samples.length * 2;
  const buf = new ArrayBuffer(bytes);
  const v = new DataView(buf);
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, bytes - 8, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true); // PCM chunk size
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  let o = 44;
  for (let i = 0; i < samples.length; i++, o += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Peak level of a block in dBFS (silence clamps to -100). */
export function peakDbfs(samples: Float32Array): number {
  let p = 0;
  for (let i = 0; i < samples.length; i++) p = Math.max(p, Math.abs(samples[i]));
  return p > 0 ? 20 * Math.log10(p) : -100;
}

/** Read a mono 16-bit PCM WAV (what the API serves) into float samples. Throws "not_wav" otherwise. */
export function decodeWav(buf: ArrayBuffer): { samples: Float32Array; sampleRate: number } {
  const v = new DataView(buf);
  const id = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (buf.byteLength < 12 || id(0) !== "RIFF" || id(8) !== "WAVE") throw new Error("not_wav");
  let sampleRate = 0;
  let o = 12;
  while (o + 8 <= buf.byteLength) {
    const size = v.getUint32(o + 4, true);
    if (id(o) === "fmt ") {
      if (v.getUint16(o + 8, true) !== 1 || v.getUint16(o + 10, true) !== 1 || v.getUint16(o + 22, true) !== 16) {
        throw new Error("not_wav");
      }
      sampleRate = v.getUint32(o + 12, true);
    } else if (id(o) === "data") {
      if (!sampleRate) throw new Error("not_wav");
      const n = Math.floor(Math.min(size, buf.byteLength - o - 8) / 2);
      const samples = new Float32Array(n);
      for (let i = 0; i < n; i++) samples[i] = v.getInt16(o + 8 + i * 2, true) / 0x8000;
      return { samples, sampleRate };
    }
    o += 8 + size + (size % 2); // chunks are padded to an even length
  }
  throw new Error("not_wav");
}
