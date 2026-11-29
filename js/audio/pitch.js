// Pitch-based analysis: overall tuning offset, key, and a monophonic pitch
// detector for the built-in tuner.

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export { NOTE_NAMES };

// Krumhansl-Kessler key profiles.
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/**
 * Collects spectral peaks from one power-spectrum frame.
 * Returns [{freq, weight}] for the strongest peaks between lo and hi Hz.
 */
export function framePeaks(power, sampleRate, n, lo = 180, hi = 2000, maxPeaks = 24) {
  const hz = sampleRate / n;
  const a = Math.max(2, Math.ceil(lo / hz));
  const b = Math.min(n / 2 - 2, Math.floor(hi / hz));
  let maxP = 0;
  for (let k = a; k <= b; k++) if (power[k] > maxP) maxP = power[k];
  if (maxP <= 0) return [];
  const floor = maxP * 1e-4; // 40 dB below the frame's strongest peak
  const peaks = [];
  for (let k = a; k <= b; k++) {
    const p = power[k];
    if (p < floor || p <= power[k - 1] || p < power[k + 1]) continue;
    if (p <= power[k - 2] || p < power[k + 2]) continue;
    // Parabolic interpolation on log power for sub-bin accuracy.
    const l = Math.log(power[k - 1] + 1e-20);
    const c = Math.log(p + 1e-20);
    const r = Math.log(power[k + 1] + 1e-20);
    const denom = l - 2 * c + r;
    const shift = denom !== 0 ? (0.5 * (l - r)) / denom : 0;
    peaks.push({ freq: (k + shift) * hz, weight: Math.sqrt(p) });
  }
  peaks.sort((x, y) => y.weight - x.weight);
  return peaks.slice(0, maxPeaks);
}

/**
 * Estimates (1) how far the recording sits from A=440 standard pitch, in cents,
 * and (2) the 12-bin chroma after correcting for that offset.
 */
export function tuningAndChroma(peaks) {
  let sx = 0;
  let sy = 0;
  let wsum = 0;
  for (const { freq, weight } of peaks) {
    const cents = 1200 * Math.log2(freq / 440);
    const dev = cents - 100 * Math.round(cents / 100); // -50..50
    const ang = (2 * Math.PI * dev) / 100;
    sx += weight * Math.cos(ang);
    sy += weight * Math.sin(ang);
    wsum += weight;
  }
  const offset = wsum ? (Math.atan2(sy, sx) * 100) / (2 * Math.PI) : 0;
  const strength = wsum ? Math.hypot(sx, sy) / wsum : 0; // 0..1, 1 = all peaks agree
  const chroma = new Float64Array(12);
  for (const { freq, weight } of peaks) {
    const semis = Math.round((1200 * Math.log2(freq / 440) - offset) / 100);
    const pc = (((semis + 9) % 12) + 12) % 12; // A=9 in C-based indexing
    chroma[pc] += weight;
  }
  return { offsetCents: offset, strength, chroma: Array.from(chroma) };
}

function correlate(a, b) {
  const ma = a.reduce((s, v) => s + v, 0) / a.length;
  const mb = b.reduce((s, v) => s + v, 0) / b.length;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Krumhansl-Schmuckler key estimate from a 12-bin chroma. */
export function estimateKey(chroma) {
  const results = [];
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = chroma.map((_, i) => chroma[(i + tonic) % 12]);
    results.push({ tonic, mode: 'major', r: correlate(rotated, MAJOR) });
    results.push({ tonic, mode: 'minor', r: correlate(rotated, MINOR) });
  }
  results.sort((x, y) => y.r - x.r);
  const best = results[0];
  const margin = best.r - results[1].r;
  return {
    name: `${NOTE_NAMES[best.tonic]} ${best.mode}`,
    tonic: best.tonic,
    mode: best.mode,
    correlation: best.r,
    confidence: best.r > 0.75 && margin > 0.05 ? 'high' : best.r > 0.55 ? 'medium' : 'low',
    runnerUp: `${NOTE_NAMES[results[1].tonic]} ${results[1].mode}`,
  };
}

/**
 * Monophonic pitch detector for the tuner (normalized autocorrelation with
 * parabolic refinement). Returns frequency in Hz or 0 when no clear pitch.
 */
export function detectPitch(buf, sampleRate, minHz = 60, maxHz = 1100) {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / n);
  if (rms < 0.008) return 0;
  const minLag = Math.floor(sampleRate / maxHz);
  const maxLag = Math.min(Math.floor(sampleRate / minHz), n - 1);
  const nsdf = new Float64Array(maxLag + 2);
  for (let lag = minLag; lag <= maxLag + 1; lag++) {
    let acf = 0;
    let m = 0;
    for (let i = 0; i < n - lag; i++) {
      acf += buf[i] * buf[i + lag];
      m += buf[i] * buf[i] + buf[i + lag] * buf[i + lag];
    }
    nsdf[lag] = m > 0 ? (2 * acf) / m : 0;
  }
  // Pick the first peak that is close to the global maximum (avoids octave errors).
  let globalMax = 0;
  for (let lag = minLag; lag <= maxLag; lag++) if (nsdf[lag] > globalMax) globalMax = nsdf[lag];
  if (globalMax < 0.6) return 0;
  for (let lag = minLag + 1; lag <= maxLag; lag++) {
    if (nsdf[lag] > 0.9 * globalMax && nsdf[lag] >= nsdf[lag - 1] && nsdf[lag] >= nsdf[lag + 1]) {
      const l = nsdf[lag - 1];
      const c = nsdf[lag];
      const r = nsdf[lag + 1];
      const denom = l - 2 * c + r;
      const shift = denom !== 0 ? (0.5 * (l - r)) / denom : 0;
      return sampleRate / (lag + shift);
    }
  }
  return 0;
}

export function freqToNote(freq) {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const nearest = Math.round(midi);
  return {
    midi: nearest,
    name: NOTE_NAMES[((nearest % 12) + 12) % 12],
    octave: Math.floor(nearest / 12) - 1,
    cents: (midi - nearest) * 100,
  };
}

export function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
