// Chromatic tuner with alternate-tuning presets and a reference offset (for
// recordings that sit a little off A=440).

import { getMicStream } from './sources/capture.js';
import { detectPitch, NOTE_NAMES } from './audio/pitch.js';

const NAME_TO_PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

export function noteToMidi(note) {
  const m = /^([A-G][#b]?)(\d)$/.exec(note);
  return 12 * (Number(m[2]) + 1) + NAME_TO_PC[m[1]];
}

export class Tuner {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.strings = [];
    this.offset = 0;
  }

  setTuning(notes) {
    this.strings = notes.map((n) => ({ note: n, midi: noteToMidi(n) }));
  }

  setOffset(cents) {
    this.offset = Number(cents) || 0;
  }

  async start() {
    const { stream } = await getMicStream();
    this.stream = stream;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const src = this.ctx.createMediaStreamSource(stream);
    this.an = this.ctx.createAnalyser();
    this.an.fftSize = 4096;
    src.connect(this.an);
    this.buf = new Float32Array(this.an.fftSize);
    this.smooth = null;
    this.timer = setInterval(() => this.tick(), 60);
  }

  stop() {
    clearInterval(this.timer);
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    if (this.ctx) this.ctx.close();
  }

  tick() {
    this.an.getFloatTimeDomainData(this.buf);
    const f = detectPitch(this.buf, this.ctx.sampleRate);
    if (!f) {
      this.onUpdate({ freq: 0 });
      return;
    }
    // Shift by the reference offset: tuning "+20 cents" means targets are 20 cents sharp.
    const midiF = 69 + 12 * Math.log2(f / 440) - this.offset / 100;
    this.smooth = this.smooth == null || Math.abs(this.smooth - midiF) > 0.5 ? midiF : this.smooth * 0.7 + midiF * 0.3;
    const m = this.smooth;
    // Nearest string in the chosen tuning (within a 4th), else nearest chromatic note.
    let best = null;
    for (const s of this.strings) {
      const d = m - s.midi;
      if (Math.abs(d) < 5 && (!best || Math.abs(d) < Math.abs(best.d))) best = { ...s, d };
    }
    const nearest = Math.round(m);
    const name = NOTE_NAMES[((nearest % 12) + 12) % 12];
    this.onUpdate({
      freq: f,
      note: `${name}${Math.floor(nearest / 12) - 1}`,
      cents: (m - nearest) * 100,
      string: best ? best.note : null,
      stringCents: best ? best.d * 100 : null,
    });
  }
}
