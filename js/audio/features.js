// Shared tone-feature definitions. Used both for analyzing a song section
// and for live "listen and compare" mode, so the two are measured the same way.

import { dB, clamp } from './fft.js';

// Broad bands the settings engine reasons about. Frequencies in Hz.
export const BANDS = [
  { id: 'low', lo: 60, hi: 150, label: 'Low end', knob: 'bass' },
  { id: 'lowmid', lo: 150, hi: 400, label: 'Low mids (weight / mud)', knob: 'bass' },
  { id: 'mid', lo: 400, hi: 1200, label: 'Mids (body / honk)', knob: 'middle' },
  { id: 'uppermid', lo: 1200, hi: 3000, label: 'Upper mids (bite)', knob: 'treble' },
  { id: 'presence', lo: 3000, hi: 6000, label: 'Presence (edge / fizz)', knob: 'treble' },
  { id: 'air', lo: 6000, hi: 12000, label: 'Air (cymbals / sparkle)', knob: null },
];

// The guitar "focus" range: most guitar energy in a mix lives here, so
// brightness and EQ shape are measured inside it to reduce bass/cymbal bias.
export const FOCUS_LO = 150;
export const FOCUS_HI = 6000;

// 1/3-octave curve used for charts and live comparison.
export const CURVE_FREQS = (() => {
  const f = [];
  for (let x = 63; x <= 12000; x *= Math.pow(2, 1 / 3)) f.push(Math.round(x));
  return f;
})();

export function binRange(lo, hi, sampleRate, n) {
  const hz = sampleRate / n;
  return [Math.max(1, Math.ceil(lo / hz)), Math.min(n / 2, Math.floor(hi / hz))];
}

/** Sum of power between lo and hi Hz. */
export function bandPower(power, lo, hi, sampleRate, n) {
  const [a, b] = binRange(lo, hi, sampleRate, n);
  let s = 0;
  for (let k = a; k <= b; k++) s += power[k];
  return s;
}

/** Spectral centroid (Hz) inside [lo, hi]. */
export function centroid(power, lo, hi, sampleRate, n) {
  const [a, b] = binRange(lo, hi, sampleRate, n);
  const hz = sampleRate / n;
  let num = 0;
  let den = 0;
  for (let k = a; k <= b; k++) {
    num += k * hz * power[k];
    den += power[k];
  }
  return den > 0 ? num / den : 0;
}

/** Spectral flatness (geometric mean / arithmetic mean of power) in [lo, hi]. 0 = tonal, 1 = noise. */
export function flatness(power, lo, hi, sampleRate, n) {
  const [a, b] = binRange(lo, hi, sampleRate, n);
  let logSum = 0;
  let sum = 0;
  const count = b - a + 1;
  for (let k = a; k <= b; k++) {
    const p = power[k] + 1e-20;
    logSum += Math.log(p);
    sum += p;
  }
  if (sum <= 0) return 0;
  return Math.exp(logSum / count) / (sum / count);
}

/**
 * Share of band power carried by the strongest 5% of bins. High = energy sits on
 * a few clear harmonics (clean); low = energy smeared across the band (distortion,
 * dense mixes).
 */
export function peakiness(power, lo, hi, sampleRate, n) {
  const [a, b] = binRange(lo, hi, sampleRate, n);
  const vals = Array.from(power.subarray(a, b + 1));
  const total = vals.reduce((s, v) => s + v, 0);
  if (total <= 0) return 0;
  vals.sort((x, y) => y - x);
  const top = Math.max(1, Math.floor(vals.length * 0.05));
  let s = 0;
  for (let i = 0; i < top; i++) s += vals[i];
  return s / total;
}

/** Relative band levels (dB) against the total power in the focus range. */
export function relativeBands(power, sampleRate, n) {
  const ref = bandPower(power, FOCUS_LO, FOCUS_HI, sampleRate, n);
  const out = {};
  for (const b of BANDS) out[b.id] = dB(bandPower(power, b.lo, b.hi, sampleRate, n)) - dB(ref);
  return out;
}

/** 1/3-octave curve (dB relative to focus-range total). */
export function thirdOctaveCurve(power, sampleRate, n) {
  const ref = bandPower(power, FOCUS_LO, FOCUS_HI, sampleRate, n);
  return CURVE_FREQS.map((f) => {
    const lo = f / Math.pow(2, 1 / 6);
    const hi = f * Math.pow(2, 1 / 6);
    return { f, db: dB(bandPower(power, lo, hi, sampleRate, n)) - dB(ref) };
  });
}

/**
 * Map a centroid in Hz to 0..1 brightness on a log scale. Range from the
 * calibration set (full mixes, 150-6000 Hz focus): ~580 Hz darkest, ~1570 Hz brightest.
 */
export const BRIGHT_LO_HZ = 600;
export const BRIGHT_HI_HZ = 1600;
export function brightnessFromCentroid(hz, lo = BRIGHT_LO_HZ, hi = BRIGHT_HI_HZ) {
  if (!hz) return 0.5;
  return clamp(Math.log(hz / lo) / Math.log(hi / lo));
}

/** Linear-regression slope of the power spectrum in dB per octave between lo and hi. */
export function tiltDbPerOctave(power, lo, hi, sampleRate, n) {
  // Use 1/3 octave points so every octave weighs the same.
  const xs = [];
  const ys = [];
  for (let f = lo; f <= hi; f *= Math.pow(2, 1 / 3)) {
    const p = bandPower(power, f / Math.pow(2, 1 / 6), f * Math.pow(2, 1 / 6), sampleRate, n);
    const width = f * (Math.pow(2, 1 / 6) - Math.pow(2, -1 / 6));
    xs.push(Math.log2(f));
    ys.push(dB(p / width)); // power density so wider bands aren't favoured
  }
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
  const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den ? num / den : 0;
}
