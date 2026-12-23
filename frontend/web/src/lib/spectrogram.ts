/**
 * Spectrogram for the clip player: one Hann-windowed FFT per column, power in dB, scaled to 0..1
 * over the loudest 70 dB of the clip. Row r is r * hzPerRow (0 Hz at row 0).
 */
export type Spectrogram = { columns: Float32Array[]; hzPerRow: number; maxHz: number };

const RANGE_DB = 70;

export function spectrogram(
  samples: Float32Array,
  sampleRate: number,
  { columns = 480, fft = 512 }: { columns?: number; fft?: number } = {},
): Spectrogram {
  const rows = fft / 2;
  const hann = new Float64Array(fft);
  for (let i = 0; i < fft; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (fft - 1));
  const re = new Float64Array(fft);
  const im = new Float64Array(fft);
  const db: Float64Array[] = [];
  let top = -Infinity;
  for (let c = 0; c < columns; c++) {
    const centre = Math.round(((c + 0.5) * samples.length) / columns);
    const start = Math.max(0, Math.min(samples.length - fft, centre - fft / 2));
    for (let i = 0; i < fft; i++) {
      re[i] = (samples[start + i] ?? 0) * hann[i];
      im[i] = 0;
    }
    transform(re, im);
    const col = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      const p = re[r] * re[r] + im[r] * im[r];
      col[r] = p > 0 ? 10 * Math.log10(p) : -Infinity;
      if (col[r] > top) top = col[r];
    }
    db.push(col);
  }
  const floor = top - RANGE_DB;
  return {
    columns: db.map((col) => Float32Array.from(col, (x) => (x > floor ? Math.min(1, (x - floor) / RANGE_DB) : 0))),
    hzPerRow: sampleRate / fft,
    maxHz: sampleRate / 2,
  };
}

/** In-place iterative radix-2 FFT (length must be a power of two). */
function transform(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}
