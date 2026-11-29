// Turns raw audio metrics into a 0..1 "how much gain/distortion" score.
//
// Calibrated 2026-11-28 on 30-second iTunes previews of 18 reference songs with
// documented tones (tests/calibrate.html). Findings that shaped the weights:
//  - "peakiness" (energy on clear harmonics vs smeared) separated clean from
//    distorted best: clean refs 0.73-0.86, crunch/high-gain 0.37-0.66.
//  - "sustain" (upper mids held near full level) was second best: clean
//    0.26-0.57, distorted mostly 0.64-0.89.
//  - spectral flatness helped a little; vocals and cymbals add noise to it.
//  - "fizz" (presence vs mids) was dominated by vocals in full mixes, so it is
//    reported but not used.
// Results with these weights: Wonderwall 0.12, Little Wing 0.13, Get Lucky 0.15
// (clean); Johnny B. Goode 0.41, Sweet Child 0.55 (crunch); Back in Black 0.77
// (heavy crunch); Master of Puppets 0.90, Teen Spirit 0.99 (high gain).
// Misses: the Enter Sandman preview is its clean intro (scored clean, which is
// correct for that section); Seven Nation Army's fuzz scored 0.52.
// So this is a broad class, never an exact knob value.

import { clamp } from '../audio/fft.js';

export const GAIN_CALIBRATION = {
  peak: { lo: 0.82, hi: 0.45 }, // peakiness 300-4000 Hz (lower = more distortion)
  sustain: { lo: 0.35, hi: 0.85 },
  flat: { lo: 0.1, hi: 0.38 }, // spectral flatness 1-4 kHz (median)
  weights: { peak: 0.5, sustain: 0.3, flat: 0.2 },
};

const norm = (v, { lo, hi }) => clamp((v - lo) / (hi - lo));

export function gainFromMetrics(m, cal = GAIN_CALIBRATION) {
  const parts = {
    peak: norm(m.peakiness, cal.peak),
    sustain: norm(m.sustain, cal.sustain),
    flat: norm(m.flatness, cal.flat),
  };
  let score = 0;
  for (const [k, w] of Object.entries(cal.weights)) score += w * parts[k];
  const vals = Object.values(parts);
  const mean = vals.reduce((s, v) => s + v, 0) / vals.length;
  const spread = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / vals.length);
  return {
    score,
    label: gainLabel(score),
    // Never "high": a full mix (vocals, drums, bass) is noisy evidence.
    confidence: spread < 0.25 ? 'medium' : 'low',
    parts,
  };
}

export const GAIN_CLASSES = [
  { max: 0.2, id: 'clean', label: 'clean' },
  { max: 0.4, id: 'edge', label: 'edge of breakup' },
  { max: 0.65, id: 'crunch', label: 'crunch' },
  { max: 0.82, id: 'heavy', label: 'heavy crunch' },
  { max: Infinity, id: 'high', label: 'high gain' },
];

export function gainClass(score) {
  return GAIN_CLASSES.find((c) => score < c.max);
}

export function gainLabel(score) {
  return gainClass(score).label;
}
