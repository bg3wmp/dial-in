// Analyzes a section of a song (an AudioBuffer) entirely in the browser.
// Nothing is uploaded anywhere: the audio stays on your device and only the
// resulting numbers are kept.

import { powerSpectrum, hannWindow, dB, clamp, percentile } from './fft.js';
import {
  BANDS,
  FOCUS_LO,
  FOCUS_HI,
  bandPower,
  centroid,
  flatness,
  peakiness,
  relativeBands,
  thirdOctaveCurve,
  brightnessFromCentroid,
  tiltDbPerOctave,
} from './features.js';
import { framePeaks, tuningAndChroma, estimateKey } from './pitch.js';
import { gainFromMetrics } from '../engine/calibration.js';

const N = 8192;
const HOP = 4096;
const MAX_SECONDS = 90; // longer selections are sampled evenly to stay fast

export async function decodeAudio(arrayBuffer) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    ctx.close();
  }
}

/** Mono envelope for drawing a waveform: max |sample| per pixel column. */
export function envelope(buffer, columns) {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const per = Math.max(1, Math.floor(ch0.length / columns));
  const out = new Float32Array(columns);
  for (let c = 0; c < columns; c++) {
    let m = 0;
    const start = c * per;
    const end = Math.min(ch0.length, start + per);
    for (let i = start; i < end; i += 4) {
      const v = Math.abs(ch0[i] + ch1[i]) * 0.5;
      if (v > m) m = v;
    }
    out[c] = m;
  }
  return out;
}

/**
 * Suggests the most guitar-heavy window: the stretch with the most upper-mid
 * energy (where rhythm and lead guitars usually dominate a mix).
 */
export function suggestSection(buffer, seconds = 20) {
  if (buffer.duration <= seconds + 2) return { start: 0, end: buffer.duration };
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const n = 2048;
  const win = hannWindow(n);
  const frame = new Float32Array(n);
  const step = Math.floor(sr * 0.5);
  const scores = [];
  for (let s = 0; s + n < ch0.length; s += step) {
    for (let i = 0; i < n; i++) frame[i] = 0.5 * (ch0[s + i] + ch1[s + i]) * win[i];
    const p = powerSpectrum(frame);
    scores.push(bandPower(p, 1200, 3000, sr, n));
  }
  const w = Math.round(seconds / 0.5);
  let best = 0;
  let bestSum = -1;
  let sum = 0;
  for (let i = 0; i < scores.length; i++) {
    sum += scores[i];
    if (i >= w) sum -= scores[i - w];
    if (i >= w - 1 && sum > bestSum) {
      bestSum = sum;
      best = i - w + 1;
    }
  }
  const start = best * 0.5;
  return { start, end: Math.min(buffer.duration, start + seconds) };
}

const yieldToUI = () => new Promise((r) => setTimeout(r, 0));

/**
 * Full analysis of buffer[start, end) seconds.
 * @returns {Promise<object>} feature summary (numbers only, no audio)
 */
export async function analyzeSection(buffer, start = 0, end = buffer.duration, onProgress = () => {}) {
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const isStereo = buffer.numberOfChannels > 1;
  const s0 = Math.max(0, Math.floor(start * sr));
  const s1 = Math.min(ch0.length, Math.floor(end * sr));
  if (s1 - s0 < N) throw new Error('Section is too short. Pick at least 1 second of audio.');

  // Choose frame start positions (evenly sampled if the section is long).
  let positions = [];
  for (let s = s0; s + N <= s1; s += HOP) positions.push(s);
  const maxFrames = Math.ceil((MAX_SECONDS * sr) / HOP);
  if (positions.length > maxFrames) {
    const stride = positions.length / maxFrames;
    positions = Array.from({ length: maxFrames }, (_, i) => positions[Math.floor(i * stride)]);
  }

  const win = hannWindow(N);
  const mid = new Float32Array(N);
  const side = new Float32Array(N);
  const ltas = new Float64Array(N / 2 + 1);
  const pMid = new Float64Array(N / 2 + 1);
  const pSide = new Float64Array(N / 2 + 1);
  let sideFocus = 0;
  let midFocus = 0;

  const frameRms = [];
  const frameFlat = [];
  const framePeak = [];
  const frameUpper = [];
  const allPeaks = [];
  let used = 0;

  for (let fi = 0; fi < positions.length; fi++) {
    const s = positions[fi];
    let e = 0;
    for (let i = 0; i < N; i++) {
      const l = ch0[s + i];
      const r = ch1[s + i];
      mid[i] = 0.5 * (l + r) * win[i];
      side[i] = 0.5 * (l - r) * win[i];
      e += (0.5 * (l + r)) ** 2;
    }
    const rms = Math.sqrt(e / N);
    if (dB(rms * rms) < -55) continue; // skip near-silence
    powerSpectrum(mid, pMid);
    if (isStereo) {
      powerSpectrum(side, pSide);
      sideFocus += bandPower(pSide, 1000, 5000, sr, N);
    }
    midFocus += bandPower(pMid, 1000, 5000, sr, N);
    for (let k = 0; k < ltas.length; k++) ltas[k] += pMid[k];

    frameRms.push(dB(rms * rms));
    frameFlat.push(flatness(pMid, 1000, 4000, sr, N));
    framePeak.push(peakiness(pMid, 300, 4000, sr, N));
    frameUpper.push(dB(bandPower(pMid, 1200, 3000, sr, N)));
    if (fi % 2 === 0) allPeaks.push(...framePeaks(pMid, sr, N));
    used++;

    if (fi % 40 === 0) {
      onProgress(fi / positions.length);
      await yieldToUI();
    }
  }
  if (used < 3) throw new Error('This section is almost silent. Pick a part where the guitar is playing.');
  for (let k = 0; k < ltas.length; k++) ltas[k] /= used;
  onProgress(1);

  const centroidHz = centroid(ltas, FOCUS_LO, FOCUS_HI, sr, N);
  const bands = relativeBands(ltas, sr, N);
  const curve = thirdOctaveCurve(ltas, sr, N);
  const tilt = tiltDbPerOctave(ltas, 200, 5000, sr, N);

  // Sustain: how often the upper-mid band stays near its loud level.
  // Distorted rhythm guitar sustains; clean picking rises and decays.
  const upperP90 = percentile(frameUpper, 0.9);
  const sustain = frameUpper.filter((v) => v > upperP90 - 6).length / frameUpper.length;

  const metrics = {
    flatness: percentile(frameFlat, 0.5),
    peakiness: percentile(framePeak, 0.5),
    sustain,
    fizz: bands.presence - bands.mid, // distortion adds upper harmonics
    dynamicsDb: percentile(frameRms, 0.95) - percentile(frameRms, 0.1),
    tilt,
  };
  const gain = gainFromMetrics(metrics);

  const { offsetCents, strength, chroma } = tuningAndChroma(allPeaks);
  const key = estimateKey(chroma);

  const stereoWidthDb = isStereo && midFocus > 0 ? dB(sideFocus) - dB(midFocus) : -60;

  return {
    version: 1,
    analyzedAt: new Date().toISOString(),
    section: { start, end, seconds: end - start },
    sampleRate: sr,
    framesUsed: used,
    centroidHz,
    brightness: brightnessFromCentroid(centroidHz),
    bands,
    curve,
    gain, // { score 0..1, label, confidence }
    metrics,
    stereo: {
      isStereo,
      widthDb: stereoWidthDb,
      label: !isStereo ? 'mono' : stereoWidthDb > -6 ? 'very wide' : stereoWidthDb > -12 ? 'wide' : stereoWidthDb > -20 ? 'some width' : 'narrow / dry',
    },
    key,
    tuning: {
      offsetCents,
      strength,
      confidence: strength > 0.35 ? 'high' : strength > 0.2 ? 'medium' : 'low',
    },
    bandOrder: BANDS.map((b) => b.id),
  };
}

export { clamp };
