// Live "listen and compare": measures your guitar through the microphone with
// the same features used on the song, and suggests ONE change at a time.

import { getMicStream } from './sources/capture.js';
import { relativeBands, thirdOctaveCurve, centroid, brightnessFromCentroid, peakiness, flatness, bandPower, FOCUS_LO, FOCUS_HI } from './audio/features.js';
import { gainFromMetrics } from './engine/calibration.js';
import { percentile, dB } from './audio/fft.js';

const N = 8192;

export class LiveCompare {
  constructor({ canvas, onUpdate }) {
    this.canvas = canvas;
    this.onUpdate = onUpdate;
    this.running = false;
  }

  async start(target, rig) {
    this.target = target;
    this.rig = rig;
    const { stream, processingOn } = await getMicStream();
    this.stream = stream;
    this.processingOn = processingOn;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.src = this.ctx.createMediaStreamSource(stream);
    this.an = this.ctx.createAnalyser();
    this.an.fftSize = N;
    this.an.smoothingTimeConstant = 0;
    this.src.connect(this.an);
    this.db = new Float32Array(N / 2);
    this.avg = null;
    this.frames = [];
    this.shown = null;
    this.candidate = null;
    this.running = true;
    this.timer = setInterval(() => this.tick(), 100);
  }

  stop() {
    this.running = false;
    clearInterval(this.timer);
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    if (this.ctx) this.ctx.close();
  }

  tick() {
    if (!this.running) return;
    const sr = this.ctx.sampleRate;
    this.an.getFloatFrequencyData(this.db);
    const p = new Float64Array(N / 2 + 1);
    for (let k = 0; k < N / 2; k++) p[k] = Math.pow(10, this.db[k] / 10);
    const level = dB(bandPower(p, FOCUS_LO, FOCUS_HI, sr, N));
    const playing = level > (this.noiseFloor ?? -200) + 12 && level > -75;
    // Track a slow noise floor so "playing" works in quiet and loud rooms.
    this.noiseFloor = this.noiseFloor == null ? level : Math.min(level, this.noiseFloor * 0.995 + level * 0.005);
    if (playing) {
      if (!this.avg) this.avg = Float64Array.from(p);
      else for (let k = 0; k < p.length; k++) this.avg[k] = this.avg[k] * 0.95 + p[k] * 0.05; // ~2 s memory
      this.frames.push({ peak: peakiness(p, 300, 4000, sr, N), flat: flatness(p, 1000, 4000, sr, N), upper: dB(bandPower(p, 1200, 3000, sr, N)) });
      if (this.frames.length > 50) this.frames.shift();
    }
    const you = this.avg && this.frames.length >= 10 ? this.features(sr) : null;
    const suggestion = you ? this.suggest(you, playing) : { text: playing ? 'Keep playing…' : 'Play the part you analyzed…', why: '' };
    this.draw(you);
    this.onUpdate && this.onUpdate({ you, target: this.target, suggestion, playing, processingOn: this.processingOn });
  }

  features(sr) {
    const bands = relativeBands(this.avg, sr, N);
    const c = centroid(this.avg, FOCUS_LO, FOCUS_HI, sr, N);
    const ups = this.frames.map((f) => f.upper);
    const p90 = percentile(ups, 0.9);
    const gain = gainFromMetrics({
      peakiness: percentile(this.frames.map((f) => f.peak), 0.5),
      flatness: percentile(this.frames.map((f) => f.flat), 0.5),
      sustain: ups.filter((v) => v > p90 - 6).length / ups.length,
    });
    return { bands, brightness: brightnessFromCentroid(c), centroidHz: c, gain, curve: thirdOctaveCurve(this.avg, sr, N), scoop: bands.mid - (bands.lowmid + bands.uppermid) / 2 };
  }

  suggest(you, playing) {
    const t = this.target;
    const tScoop = t.bands.mid - (t.bands.lowmid + t.bands.uppermid) / 2;
    const hasMid = this.rig.hasMiddle !== 'no';
    const checks = [
      () => {
        const d = you.gain.score - t.gain.score;
        if (d < -0.15) return { text: t.gain.score > 0.2 ? 'More gain: Gain +1 (is Drive on?)' : 'A little more grit: Gain +1', why: `You sound ${you.gain.label}; the song is ${t.gain.label}.` };
        if (d > 0.15) return { text: 'Less gain: Gain -1 (or guitar Volume to 7)', why: `You sound ${you.gain.label}; the song is ${t.gain.label}.` };
      },
      () => {
        const d = you.brightness - t.brightness;
        if (d > 0.18) return { text: 'Too bright: guitar Tone to 7, then Treble -1', why: 'Your sound has more high end than the song.' };
        if (d < -0.18) return { text: 'Too dark: guitar Tone to 10, then Treble +1', why: 'Your sound has less high end than the song.' };
      },
      () => {
        const d = you.scoop - tScoop;
        if (d > 3.5) return { text: hasMid ? 'Mids too strong: Middle -1' : 'Mids too strong: Bass +1 and Treble +1', why: 'Your midrange stands out more than the song\'s.' };
        if (d < -3.5) return { text: hasMid ? 'Needs more mids: Middle +1' : 'Needs more mids: Bass -1 and Treble -1, Volume up a touch', why: 'Your midrange is more scooped than the song\'s.' };
      },
      () => {
        const d = you.bands.lowmid - t.bands.lowmid;
        if (d > 4) return { text: 'Too boomy: Bass -1', why: 'More low-mid weight than the song.' };
        if (d < -5) return { text: 'Too thin: Bass +1', why: 'Less low-mid weight than the song (small speakers are naturally thin, so don\'t chase this too far).' };
      },
    ];
    let s = null;
    for (const c of checks) {
      s = c();
      if (s) break;
    }
    if (!s) s = { text: 'Close match 👍', why: 'Fine-tune by ear: play along with the record.' };
    // Only change what's on screen once a new suggestion has held for 1.5 s,
    // so it doesn't flicker between knobs while you play.
    const now = performance.now();
    if (!this.shown) this.shown = s;
    if (s.text === this.shown.text) {
      this.candidate = null;
      this.shown = s;
    } else if (!this.candidate || this.candidate.s.text !== s.text) {
      this.candidate = { s, since: now };
    } else if (now - this.candidate.since >= 1500) {
      this.shown = s;
      this.candidate = null;
    }
    return this.shown;
  }

  draw(you) {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth;
    const h = c.clientHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const tc = this.target.curve;
    const n = tc.length;
    const bw = w / n;
    const y = (db) => h - 18 - ((Math.max(-40, Math.min(0, db)) + 40) / 40) * (h - 28);
    g.font = '10px system-ui';
    g.fillStyle = '#6b665b';
    tc.forEach((pt, i) => {
      if (i % 3 === 0) g.fillText(pt.f >= 1000 ? `${(pt.f / 1000).toFixed(pt.f >= 10000 ? 0 : 1)}k` : `${pt.f}`, i * bw + 2, h - 4);
    });
    tc.forEach((pt, i) => {
      g.fillStyle = 'rgba(242,181,68,0.75)';
      g.fillRect(i * bw + 1, y(pt.db), bw / 2 - 1, h - 18 - y(pt.db));
      if (you) {
        const u = you.curve[i].db;
        g.fillStyle = 'rgba(111,182,232,0.85)';
        g.fillRect(i * bw + bw / 2, y(u), bw / 2 - 1, h - 18 - y(u));
      }
    });
  }
}
