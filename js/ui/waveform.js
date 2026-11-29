// Waveform with a draggable selection (mouse and touch).

import { envelope } from '../audio/analyze.js';

export class Waveform {
  constructor(canvas, onChange) {
    this.canvas = canvas;
    this.onChange = onChange;
    this.buffer = null;
    this.env = null;
    this.sel = { start: 0, end: 0 };
    this.playhead = null;
    this.drag = null;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', () => this.up());
    window.addEventListener('resize', () => this.draw());
  }

  setBuffer(buffer, sel) {
    this.buffer = buffer;
    this.env = null;
    this.sel = { ...sel };
    this.draw();
  }

  timeAt(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = Math.min(Math.max(0, e.clientX - r.left), r.width);
    return (x / r.width) * this.buffer.duration;
  }

  down(e) {
    if (!this.buffer) return;
    this.canvas.setPointerCapture(e.pointerId);
    const t = this.timeAt(e);
    const r = this.canvas.getBoundingClientRect();
    const px = (s) => (s / this.buffer.duration) * r.width;
    const x = e.clientX - r.left;
    // Grab an edge if close to one, otherwise start a new selection.
    if (Math.abs(x - px(this.sel.start)) < 12) this.drag = { mode: 'start' };
    else if (Math.abs(x - px(this.sel.end)) < 12) this.drag = { mode: 'end' };
    else this.drag = { mode: 'new', anchor: t };
    this.move(e);
  }

  move(e) {
    if (!this.drag || !this.buffer) return;
    const t = this.timeAt(e);
    if (this.drag.mode === 'start') this.sel.start = Math.min(t, this.sel.end - 1);
    else if (this.drag.mode === 'end') this.sel.end = Math.max(t, this.sel.start + 1);
    else {
      this.sel.start = Math.min(this.drag.anchor, t);
      this.sel.end = Math.max(this.drag.anchor, t);
    }
    this.sel.start = Math.max(0, this.sel.start);
    this.sel.end = Math.min(this.buffer.duration, this.sel.end);
    this.draw();
  }

  up() {
    if (!this.drag) return;
    this.drag = null;
    if (this.sel.end - this.sel.start < 1) {
      this.sel.end = Math.min(this.buffer.duration, this.sel.start + 10);
    }
    this.draw();
    this.onChange && this.onChange({ ...this.sel });
  }

  setPlayhead(t) {
    this.playhead = t;
    this.draw();
  }

  draw() {
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(10, c.clientWidth);
    const h = Math.max(10, c.clientHeight);
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      this.env = null;
    }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!this.buffer) return;
    if (!this.env || this.env.length !== Math.round(w)) this.env = envelope(this.buffer, Math.round(w));
    const dur = this.buffer.duration;
    const sx = (this.sel.start / dur) * w;
    const ex = (this.sel.end / dur) * w;
    g.fillStyle = 'rgba(242,181,68,0.12)';
    g.fillRect(sx, 0, ex - sx, h);
    let max = 0.001;
    for (const v of this.env) max = Math.max(max, v);
    for (let x = 0; x < this.env.length; x++) {
      const a = (this.env[x] / max) * (h / 2 - 4);
      g.fillStyle = x >= sx && x <= ex ? '#f2b544' : '#57534a';
      g.fillRect(x, h / 2 - a, 1, a * 2 || 1);
    }
    g.fillStyle = '#f2b544';
    g.fillRect(sx - 1, 0, 2, h);
    g.fillRect(ex - 1, 0, 2, h);
    if (this.playhead != null) {
      g.fillStyle = '#ffffff';
      g.fillRect((this.playhead / dur) * w, 0, 1.5, h);
    }
  }
}
