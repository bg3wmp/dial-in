// Small, dependency-free radix-2 FFT plus helpers used by every analyzer.

const tables = new Map();

function getTables(n) {
  if (tables.has(n)) return tables.get(n);
  const bits = Math.log2(n);
  if (!Number.isInteger(bits)) throw new Error(`FFT size must be a power of 2, got ${n}`);
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    rev[i] = r;
  }
  const cos = new Float64Array(n / 2);
  const sin = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((-2 * Math.PI * i) / n);
    sin[i] = Math.sin((-2 * Math.PI * i) / n);
  }
  const hann = new Float32Array(n);
  for (let i = 0; i < n; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1));
  const t = { rev, cos, sin, hann };
  tables.set(n, t);
  return t;
}

export function hannWindow(n) {
  return getTables(n).hann;
}

/**
 * Power spectrum of a real frame (already windowed or not).
 * @param {Float32Array} frame length n (power of two)
 * @param {Float64Array} [out] length n/2 + 1
 * @returns {Float64Array} |X[k]|^2 for k = 0..n/2
 */
export function powerSpectrum(frame, out) {
  const n = frame.length;
  const { rev, cos, sin } = getTables(n);
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[rev[i]] = frame[i];
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let j = 0; j < half; j++) {
        const k = j * step;
        const a = start + j;
        const b = a + half;
        const tr = re[b] * cos[k] - im[b] * sin[k];
        const ti = re[b] * sin[k] + im[b] * cos[k];
        re[b] = re[a] - tr;
        im[b] = im[a] - ti;
        re[a] += tr;
        im[a] += ti;
      }
    }
  }
  const m = out || new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k++) m[k] = re[k] * re[k] + im[k] * im[k];
  return m;
}

export const dB = (p) => 10 * Math.log10(Math.max(p, 1e-20));
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a, b, t) => a + (b - a) * t;

export function percentile(values, p) {
  if (!values.length) return 0;
  const s = Float64Array.from(values).sort();
  const idx = clamp(p, 0, 1) * (s.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return s[lo] + (s[hi] - s[lo]) * (idx - lo);
}
