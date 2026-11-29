// App controller: wires the views together.

import { searchSongs, fetchPreview } from './sources/itunes.js';
import { captureSupport, getTabAudioStream, getMicStream, recordStream } from './sources/capture.js';
import { decodeAudio, analyzeSection, suggestSection } from './audio/analyze.js';
import { recommend } from './engine/recommend.js';
import { SONGS, TUNINGS, findSong } from './data/songs.js';
import { RIG_QUESTIONS, loadRigCheck, saveRigCheck } from './data/rig.js';
import { Waveform } from './ui/waveform.js';
import { renderSettings, esc, FEEDBACK_FIX } from './ui/render.js';
import { LiveCompare } from './listen.js';
import { Tuner } from './tuner.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const state = {
  rig: loadRigCheck(),
  buffer: null,
  meta: null, // {title, artist, artwork, source}
  song: null, // library entry
  selection: null,
  analysis: null,
  rec: null,
  historyId: null,
};

/* ---------------- navigation ---------------- */
function go(view) {
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${view}`));
  $$('nav.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.go === view));
  if (view !== 'listen' && live.running) stopListen();
  if (view !== 'tuner' && tunerRunning) stopTuner();
  if (view === 'listen') prepareListen();
  if (view === 'about') renderHistory();
  window.scrollTo(0, 0);
  history.replaceState(null, '', `#${view}`);
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-go]');
  if (t) {
    e.preventDefault();
    go(t.dataset.go);
  }
});

/* ---------------- rig check ---------------- */
function renderRigForm() {
  $('#rigForm').innerHTML = RIG_QUESTIONS.map(
    (q) => `<div class="q"><b>${esc(q.title)}</b><div class="muted" style="font-size:.88rem">${esc(q.help)}</div>
      <div class="opts">${q.options
        .map((o) => `<label><input type="radio" name="${q.id}" value="${o.value}" ${state.rig[q.id] === o.value ? 'checked' : ''}/> <span>${esc(o.label)}</span></label>`)
        .join('')}</div></div>`
  ).join('');
  updateRigStatus();
}
function updateRigStatus() {
  const unknown = RIG_QUESTIONS.filter((q) => ['unknown'].includes(state.rig[q.id])).length;
  $('#rigCheckStatus').textContent = unknown ? `${unknown} to confirm` : 'Done';
  $('#rigCheckStatus').className = `badge ${unknown ? 'medium' : 'high'}`;
  $('#rigPill').textContent = `Glarry GST HSS + GA-20${unknown ? ' · rig check' : ' ✓'}`;
}
$('#rigSave').addEventListener('click', (e) => {
  e.preventDefault();
  const fd = new FormData($('#rigForm'));
  for (const q of RIG_QUESTIONS) if (fd.get(q.id)) state.rig[q.id] = fd.get(q.id);
  saveRigCheck(state.rig);
  updateRigStatus();
  $('#rigSaved').textContent = 'Saved. Settings updated.';
  setTimeout(() => ($('#rigSaved').textContent = ''), 2500);
  if (state.analysis || state.song) showSettings();
});

/* ---------------- source chooser ---------------- */
const support = captureSupport();
if (!support.tab) {
  $('#tabSourceBtn').setAttribute('aria-disabled', 'true');
  $('#tabUnsupported').style.display = 'block';
}
$$('#sourceChooser .source').forEach((btn) =>
  btn.addEventListener('click', () => {
    $$('#sourceChooser .source').forEach((b) => b.classList.toggle('active', b === btn));
    ['search', 'file', 'tab', 'mic', 'library'].forEach((s) => $(`#panel-${s}`).classList.toggle('hidden', s !== btn.dataset.source));
    $(`#panel-${btn.dataset.source}`).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  })
);

function setSongError(msg) {
  $('#songError').textContent = msg || '';
}

/* search */
$('#searchForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const term = $('#searchInput').value.trim();
  if (!term) return;
  setSongError('');
  $('#searchResults').innerHTML = '<li class="muted">Searching…</li>';
  try {
    const results = await searchSongs(term);
    if (!results.length) {
      $('#searchResults').innerHTML = '<li class="muted">No songs with previews found. Try the artist name too.</li>';
      return;
    }
    $('#searchResults').innerHTML = results
      .map((r, i) => {
        const lib = findSong(r.title, r.artist);
        return `<li><button data-i="${i}"><img src="${esc(r.artwork)}" alt="" loading="lazy"/><span class="meta"><b>${esc(r.title)}</b><span>${esc(r.artist)}${r.year ? ` · ${r.year}` : ''}${r.genre ? ` · ${esc(r.genre)}` : ''}</span></span>${lib ? '<span class="badge free lib">In library</span>' : ''}</button></li>`;
      })
      .join('');
    $$('#searchResults button').forEach((b) =>
      b.addEventListener('click', async () => {
        const r = results[Number(b.dataset.i)];
        b.disabled = true;
        b.querySelector('.meta span').textContent = 'Loading preview…';
        try {
          const buf = await decodeAudio(await fetchPreview(r.previewUrl));
          loadAudio(buf, { title: r.title, artist: r.artist, artwork: r.artwork, source: 'Apple preview (30s)', storeUrl: r.storeUrl });
        } catch (err) {
          setSongError(`Couldn't load that preview: ${err.message}`);
        } finally {
          b.disabled = false;
        }
      })
    );
  } catch (err) {
    $('#searchResults').innerHTML = '';
    setSongError(`Search failed: ${err.message}. Check your internet connection.`);
  }
});

/* file */
$('#fileInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  setSongError('');
  try {
    const buf = await decodeAudio(await file.arrayBuffer());
    const typed = $('#fileTitle').value.trim();
    const name = typed || file.name.replace(/\.[^.]+$/, '');
    loadAudio(buf, { title: name, artist: '', source: 'Your file' });
  } catch (err) {
    setSongError(`Couldn't open "${file.name}". If it came from a streaming app it is probably copy-protected. (${err.message})`);
  } finally {
    e.target.value = '';
  }
});

/* tab + mic recording */
function wireRecorder({ startBtn, stopBtn, meter, time, getStream, titleInput, source }) {
  let rec = null;
  let raf = 0;
  const finish = (buf) => {
    cancelAnimationFrame(raf);
    $(startBtn).classList.remove('hidden');
    $(stopBtn).classList.add('hidden');
    $(meter).style.width = '0';
    rec = null;
    if (!buf || buf.duration < 3) {
      setSongError('That recording was too short. Record at least 5 seconds of the song.');
      return;
    }
    const typed = $(titleInput).value.trim();
    loadAudio(buf, { title: typed || `${source} recording`, artist: '', source });
  };
  $(startBtn).addEventListener('click', async () => {
    setSongError('');
    try {
      const stream = await getStream();
      rec = await recordStream(stream, { maxSeconds: 45, onAutoStop: finish });
      $(startBtn).classList.add('hidden');
      $(stopBtn).classList.remove('hidden');
      const loop = () => {
        if (!rec) return;
        $(meter).style.width = `${Math.min(100, rec.level() * 140)}%`;
        $(time).textContent = `${Math.floor(rec.elapsed())}s / 45s`;
        raf = requestAnimationFrame(loop);
      };
      loop();
    } catch (err) {
      setSongError(err.name === 'NotAllowedError' ? 'Permission was not granted. Allow access and try again.' : err.message);
    }
  });
  $(stopBtn).addEventListener('click', async () => {
    if (rec) finish(await rec.stop());
  });
}
wireRecorder({ startBtn: '#tabStart', stopBtn: '#tabStop', meter: '#tabMeter', time: '#tabTime', getStream: getTabAudioStream, titleInput: '#tabTitle', source: 'Tab' });
wireRecorder({ startBtn: '#micStart', stopBtn: '#micStop', meter: '#micMeter', time: '#micTime', getStream: async () => (await getMicStream()).stream, titleInput: '#micTitle', source: 'Mic' });

/* library */
function renderLibrary() {
  $('#libraryList').innerHTML = SONGS.map(
    (s, i) => `<li><button data-lib="${i}"><span class="meta"><b>${esc(s.title)}</b><span>${esc(s.artist)} · ${esc(TUNINGS[s.tuning]?.name || s.tuning)}</span></span><span class="badge lib ${s.verified === 'sourced' ? 'high' : s.verified === 'partial' ? 'medium' : 'low'}">${esc(s.verified)}</span></button></li>`
  ).join('');
  $$('#libraryList button').forEach((b) =>
    b.addEventListener('click', async () => {
      const s = SONGS[Number(b.dataset.lib)];
      setSongError('');
      b.disabled = true;
      b.querySelector('.meta span').textContent = 'Finding the preview to analyze…';
      try {
        const [r] = await searchSongs(`${s.title} ${s.artist.split(' / ')[0]}`, 3);
        if (!r) throw new Error('no preview');
        const buf = await decodeAudio(await fetchPreview(r.previewUrl));
        loadAudio(buf, { title: r.title, artist: r.artist, artwork: r.artwork, source: 'Apple preview (30s)' }, s);
      } catch {
        // Offline or no preview: give library-only settings.
        state.buffer = null;
        state.analysis = null;
        state.song = s;
        state.meta = { title: s.title, artist: s.artist, source: 'Song library (no audio)' };
        showSettings();
        go('settings');
      } finally {
        b.disabled = false;
        renderLibrary();
      }
    })
  );
}

/* ---------------- loaded audio + selection ---------------- */
const wave = new Waveform($('#wave'), (sel) => {
  state.selection = sel;
  updateSelLabel();
});
function fmt(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function updateSelLabel() {
  const s = state.selection;
  $('#selLabel').textContent = `Selection: ${fmt(s.start)} – ${fmt(s.end)} (${(s.end - s.start).toFixed(0)}s)`;
}

function loadAudio(buffer, meta, songOverride = null) {
  stopPlayback();
  state.buffer = buffer;
  state.meta = meta;
  state.song = songOverride || findSong(meta.title, meta.artist);
  state.analysis = null;
  state.selection = buffer.duration <= 32 ? { start: 0, end: buffer.duration } : suggestSection(buffer, 20);
  $('#loadedCard').classList.remove('hidden');
  $('#loadedName').textContent = `${meta.title}${meta.artist ? ` · ${meta.artist}` : ''}`;
  $('#loadedLib').textContent = state.song ? `In song library (${state.song.verified})` : meta.source;
  $('#loadedLib').className = `badge ${state.song ? 'free' : ''}`;
  $('#durLabel').textContent = `${meta.source} · ${fmt(buffer.duration)}`;
  $('#anaError').textContent = '';
  wave.setBuffer(buffer, state.selection);
  updateSelLabel();
  $('#loadedCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

let player = null;
function stopPlayback() {
  if (player) {
    try {
      player.src.stop();
    } catch {}
    player.ctx.close();
    cancelAnimationFrame(player.raf);
    player = null;
    wave.setPlayhead(null);
    $('#playSel').textContent = '▶ Play selection';
  }
}
$('#playSel').addEventListener('click', () => {
  if (player) return stopPlayback();
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const src = ctx.createBufferSource();
  src.buffer = state.buffer;
  src.connect(ctx.destination);
  const { start, end } = state.selection;
  src.start(0, start, end - start);
  const t0 = ctx.currentTime;
  player = { ctx, src, raf: 0 };
  $('#playSel').textContent = '■ Stop';
  src.onended = () => stopPlayback();
  const tick = () => {
    if (!player) return;
    wave.setPlayhead(start + (ctx.currentTime - t0));
    player.raf = requestAnimationFrame(tick);
  };
  tick();
});

$('#analyzeBtn').addEventListener('click', async () => {
  if (!state.buffer) return;
  stopPlayback();
  const btn = $('#analyzeBtn');
  btn.disabled = true;
  $('#anaError').textContent = '';
  const prog = $('#anaProgress');
  prog.classList.remove('hidden');
  try {
    const { start, end } = state.selection;
    state.analysis = await analyzeSection(state.buffer, start, end, (p) => (prog.firstElementChild.style.width = `${Math.round(p * 100)}%`));
    state.historyId = saveHistory();
    showSettings();
    go('settings');
  } catch (err) {
    $('#anaError').textContent = err.message;
  } finally {
    btn.disabled = false;
    setTimeout(() => prog.classList.add('hidden'), 400);
  }
});

/* ---------------- settings ---------------- */
function showSettings() {
  state.rec = recommend({ analysis: state.analysis, song: state.song, rig: state.rig });
  $('#settingsEmpty').classList.add('hidden');
  $('#settingsOut').innerHTML = renderSettings(state.rec, { meta: state.meta || {}, analysis: state.analysis });
}
$('#settingsOut').addEventListener('click', (e) => {
  const tb = e.target.closest('[data-tuner]');
  if (tb) {
    $('#tuningSelect').value = tb.dataset.tuner in TUNINGS ? tb.dataset.tuner : 'standard';
    const off = state.analysis && Math.abs(state.analysis.tuning.offsetCents) >= 15 ? Math.round(state.analysis.tuning.offsetCents) : 0;
    $('#tuneOffset').value = off;
    applyTuning();
    go('tuner');
    return;
  }
  const fb = e.target.closest('[data-feedback]');
  if (fb) {
    saveFeedback(fb.dataset.feedback);
    $('#feedbackMsg').textContent = FEEDBACK_FIX[fb.dataset.feedback];
  }
});

/* ---------------- history + feedback (numbers only) ---------------- */
const HKEY = 'dialin.history.v1';
const loadHist = () => {
  try {
    return JSON.parse(localStorage.getItem(HKEY) || '[]');
  } catch {
    return [];
  }
};
function saveHistory() {
  const h = loadHist();
  const id = `${Date.now()}`;
  h.unshift({ id, at: new Date().toISOString(), meta: { ...state.meta }, songId: state.song?.id || null, analysis: state.analysis, feedback: null });
  localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 30)));
  return id;
}
function saveFeedback(value) {
  const h = loadHist();
  const item = h.find((x) => x.id === state.historyId);
  if (item) {
    item.feedback = value;
    item.rigAtFeedback = { ...state.rig };
    localStorage.setItem(HKEY, JSON.stringify(h));
  }
}
function renderHistory() {
  const h = loadHist();
  $('#historyList').innerHTML = h.length
    ? h
        .map(
          (x) => `<li><div class="grow"><b>${esc(x.meta.title)}</b>${x.meta.artist ? ` · ${esc(x.meta.artist)}` : ''}<br><small>${new Date(x.at).toLocaleString()} · ${esc(x.analysis?.gain?.label || '')}${x.feedback ? ` · you said: ${esc(x.feedback)}` : ''}</small></div><button class="btn secondary small" data-hist="${x.id}">Open</button></li>`
        )
        .join('')
    : '<li class="muted">Nothing yet.</li>';
}
$('#historyList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hist]');
  if (!b) return;
  const x = loadHist().find((i) => i.id === b.dataset.hist);
  if (!x) return;
  state.meta = x.meta;
  state.analysis = x.analysis;
  state.song = x.songId ? SONGS.find((s) => s.id === x.songId) : null;
  state.historyId = x.id;
  showSettings();
  go('settings');
});
$('#clearData').addEventListener('click', () => {
  if (!confirm('Clear your rig check, history and feedback from this device?')) return;
  localStorage.removeItem(HKEY);
  localStorage.removeItem('dialin.rigcheck.v1');
  state.rig = loadRigCheck();
  renderRigForm();
  renderHistory();
});

/* ---------------- listen & compare ---------------- */
const live = new LiveCompare({
  canvas: $('#bars'),
  onUpdate: ({ you, target, suggestion, processingOn }) => {
    $('#suggestion').textContent = suggestion.text;
    $('#suggestionWhy').textContent = processingOn ? `${suggestion.why} (Your browser kept voice processing on, which can skew results.)` : suggestion.why;
    const tScoop = target.bands.mid - (target.bands.lowmid + target.bands.uppermid) / 2;
    const rows = [
      ['Gain', target.gain.label, you ? you.gain.label : '-'],
      ['Brightness', pct(target.brightness), you ? pct(you.brightness) : '-'],
      ['Mid shape (dB)', tScoop.toFixed(1), you ? you.scoop.toFixed(1) : '-'],
      ['Low mids (dB)', target.bands.lowmid.toFixed(1), you ? you.bands.lowmid.toFixed(1) : '-'],
    ];
    $('#compareTable').innerHTML = rows.map((r) => `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  },
});
const pct = (v) => `${Math.round(v * 100)}%`;
function prepareListen() {
  const has = !!state.analysis;
  $('#listenNoTarget').classList.toggle('hidden', has);
  $('#listenCard').classList.toggle('hidden', !has);
  if (has) $('#listenTarget').textContent = `Target: ${state.meta?.title || 'song'} (${state.analysis.gain.label})`;
}
$('#listenStart').addEventListener('click', async () => {
  try {
    await live.start(state.analysis, state.rig);
    $('#listenStart').classList.add('hidden');
    $('#listenStop').classList.remove('hidden');
  } catch (err) {
    $('#suggestion').textContent = err.name === 'NotAllowedError' ? 'Microphone permission was not granted.' : err.message;
  }
});
function stopListen() {
  live.stop();
  $('#listenStart').classList.remove('hidden');
  $('#listenStop').classList.add('hidden');
}
$('#listenStop').addEventListener('click', stopListen);

/* ---------------- tuner ---------------- */
let tunerRunning = false;
const tuner = new Tuner((u) => {
  if (!u.freq) return;
  $('#tunerNote').textContent = u.string || u.note;
  const c = u.string ? u.stringCents : u.cents;
  $('#tunerCents').textContent = Math.abs(c) < 4 ? 'In tune ✓' : `${c > 0 ? '+' : ''}${c.toFixed(0)} cents ${c > 0 ? '(too high, loosen)' : '(too low, tighten)'}`;
  $('#tunerNeedle').style.left = `calc(${50 + Math.max(-50, Math.min(50, c))}% - 5px)`;
  $$('#tunerStrings div').forEach((d) => {
    d.classList.toggle('on', d.dataset.note === u.string);
    if (d.dataset.note === u.string && Math.abs(c) < 4) d.classList.add('ok');
  });
});
function renderTuningSelect() {
  $('#tuningSelect').innerHTML = Object.entries(TUNINGS)
    .filter(([id]) => id !== 'unsure-standard-or-eb')
    .map(([id, t]) => `<option value="${id}">${esc(t.name)}</option>`)
    .join('');
}
function applyTuning() {
  const t = TUNINGS[$('#tuningSelect').value] || TUNINGS.standard;
  tuner.setTuning(t.notes);
  tuner.setOffset($('#tuneOffset').value);
  $('#tunerStrings').innerHTML = t.notes.map((n) => `<div data-note="${n}">${n.replace(/\d/, '')}</div>`).join('');
}
$('#tuningSelect').addEventListener('change', applyTuning);
$('#tuneOffset').addEventListener('input', applyTuning);
$('#tunerStart').addEventListener('click', async () => {
  try {
    await tuner.start();
    tunerRunning = true;
    $('#tunerStart').classList.add('hidden');
    $('#tunerStop').classList.remove('hidden');
  } catch (err) {
    $('#tunerCents').textContent = err.name === 'NotAllowedError' ? 'Microphone permission was not granted.' : err.message;
  }
});
function stopTuner() {
  tuner.stop();
  tunerRunning = false;
  $('#tunerStart').classList.remove('hidden');
  $('#tunerStop').classList.add('hidden');
}
$('#tunerStop').addEventListener('click', stopTuner);

/* ---------------- boot ---------------- */
renderRigForm();
renderLibrary();
renderTuningSelect();
applyTuning();
const startView = location.hash.slice(1);
if (['song', 'settings', 'listen', 'tuner', 'rig', 'about'].includes(startView)) go(startView);
window.__dialin = state; // handy for debugging in the console
