// Renders a recommendation (from engine/recommend.js) as HTML.

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** SVG knob: 0 at 7 o'clock, 10 at 5 o'clock (300 degree sweep). */
export function knobSVG(value) {
  const ang = ((-150 + value * 30) * Math.PI) / 180;
  const cx = 36;
  const cy = 36;
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const a = ((-150 + i * 30) * Math.PI) / 180;
    const r1 = 31;
    const r2 = i % 5 === 0 ? 26 : 28;
    return `<line x1="${cx + r1 * Math.sin(a)}" y1="${cy - r1 * Math.cos(a)}" x2="${cx + r2 * Math.sin(a)}" y2="${cy - r2 * Math.cos(a)}" stroke="${i <= value ? '#f2b544' : '#4a473f'}" stroke-width="2" stroke-linecap="round"/>`;
  }).join('');
  return `<svg viewBox="0 0 72 72" aria-hidden="true">
    ${ticks}
    <circle cx="${cx}" cy="${cy}" r="22" fill="#2b2924" stroke="#4a473f" stroke-width="2"/>
    <line x1="${cx}" y1="${cy}" x2="${cx + 18 * Math.sin(ang)}" y2="${cy - 18 * Math.cos(ang)}" stroke="#f1ede4" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}

function knobBlock({ label, value, clock, showClock, range }) {
  return `<div class="knob" role="img" aria-label="${esc(label)} ${value}">
    ${knobSVG(value)}
    <div class="v">${range ? esc(range) : value}</div>
    <div class="l">${esc(label)}</div>
    ${showClock ? `<div class="c">${esc(clock)}</div>` : ''}
  </div>`;
}

const confBadge = (c) => (c ? `<span class="badge ${esc(c)}">${esc(c)} confidence</span>` : '');

export function renderSettings(rec, ctx) {
  const { meta = {}, analysis } = ctx;
  const g = rec.guitar;
  const a = rec.amp;
  const m = rec.measured;
  const posLabels = ['Bridge', 'Br + Mid', 'Middle', 'Mid + Neck', 'Neck'];

  const chips = [];
  if (m) {
    chips.push(`Gain: ${m.gainLabel}`);
    chips.push(m.brightnessLabel);
    chips.push(m.midLabel);
    chips.push(`Stereo: ${m.stereoLabel}`);
    if (m.key) chips.push(`Key: ${m.key.name}${m.key.confidence === 'high' ? '' : ' (estimate)'}`);
    if (m.tuning && Math.abs(m.tuning.offsetCents) >= 15) chips.push(`Pitch: ${Math.round(m.tuning.offsetCents)}¢ off A440`);
  }
  if (rec.song) chips.push(`Library: ${rec.song.verified}`);

  const whyList = (items) => `<details class="why"><summary>Why these numbers?</summary><ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul></details>`;

  const toneLine = g.tone.knob
    ? `<b>${esc(g.tone.knob)}</b> on <b>${g.tone.value}</b> <span class="muted">(${esc(g.tone.covers)})</span>`
    : `<b>No tone knob</b> <span class="muted">(${esc(g.tone.covers)})</span>`;

  const sectionNotes = g.sectionNotes
    ? `<div class="notice info"><b>Song sections</b><ul class="clean">${Object.entries(g.sectionNotes)
        .map(([k, v]) => `<li><b>${esc(k[0].toUpperCase() + k.slice(1))}:</b> ${esc(v)}</li>`)
        .join('')}</ul></div>`
    : '';

  const tuningCard = `
    <div class="card">
      <div class="card-head"><h3>🎯 Tuning</h3>${confBadge(rec.tuning.confidence)}</div>
      <p style="font-size:1.15rem"><b>${esc(rec.tuning.name)}</b> <span class="muted">${esc(rec.tuning.notes.join(' '))}</span></p>
      <p class="muted">${esc(rec.tuning.why)}</p>
      ${rec.tuning.hints.map((h) => `<div class="notice info">${esc(h)}</div>`).join('')}
      ${rec.tuning.steps.length ? `<ol class="steps">${rec.tuning.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}
      <button class="btn secondary small" data-tuner="${esc(rec.tuning.id)}">Open tuner in this tuning</button>
    </div>`;

  const effects = rec.effects.length
    ? `<div class="card">
        <div class="card-head"><h3>🚫 What your rig can't do for this song</h3></div>
        ${rec.effects
          .map(
            (e) => `<div class="effect">
            <b>${esc(e.name)}</b> <span class="badge ${e.role === 'essential' ? 'no' : e.role === 'contributes' ? 'paid' : ''}">${esc(roleLabel(e.role))}</span>
            <p>${esc(e.note)}</p>
            ${e.workaround ? `<p><b>Closest you can get:</b> ${esc(e.workaround)}</p>` : ''}
            ${e.fix ? `<p class="muted"><b>Cheapest fix:</b> ${esc(e.fix)}</p>` : ''}
          </div>`
          )
          .join('')}
      </div>`
    : `<div class="card"><h3>✅ No missing effects found</h3><p class="muted">Nothing in the library or the audio suggests this tone needs an effect your rig lacks.</p></div>`;

  const setup = `
    <div class="card">
      <div class="card-head"><h3>🔧 Strings &amp; setup</h3></div>
      <ul class="clean">${rec.strings.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      ${rec.setup
        .map(
          (s) => `<details class="why" ${s.level === 'beginner' && s.title.startsWith('Quick') ? '' : ''}>
          <summary><b>${esc(s.title)}</b> <span class="badge ${esc(s.level)}">${esc(levelLabel(s.level))}</span></summary>
          <p class="muted">${esc(s.why)}</p>
          ${s.level === 'tech' ? `<ul>${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : `<ol class="steps">${s.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>`}
        </details>`
        )
        .join('')}
    </div>`;

  const songCard = rec.song
    ? `<div class="card">
        <div class="card-head"><h3>📖 How the original was made</h3><span class="badge">${esc(rec.song.verified)}</span></div>
        <p>${esc(rec.song.originalGear)}</p>
        <p><b>On your rig:</b> ${esc(rec.song.achievable)}</p>
        ${rec.song.sources.length ? `<ul class="clean">${rec.song.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul>` : '<p class="muted">No published source collected yet; treat as a hint.</p>'}
      </div>`
    : '';

  return `
    <div class="card">
      <div class="hero">
        ${meta.artwork ? `<img src="${esc(meta.artwork)}" alt="" />` : ''}
        <div>
          <div class="muted">${esc(meta.title || 'Your song')}${meta.artist ? ` · ${esc(meta.artist)}` : ''}${analysis ? ` · ${analysis.section.seconds.toFixed(0)}s analyzed` : ''}</div>
          <div class="arch">${esc(rec.archetype.name)}</div>
          <div>${esc(rec.archetype.feel)}</div>
        </div>
      </div>
      <div class="chips">${chips.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
      <p class="muted" style="font-size:.88rem;margin-top:10px">${esc(rec.archetype.reason)}</p>
      ${rec.notes.map((n) => `<div class="notice">${esc(n)}</div>`).join('')}
      ${m && m.gainConfidence === 'low' ? '<div class="notice">The audio gave mixed signals about how distorted the guitar is. Use the Listen tab and your ears to fine-tune Gain.</div>' : ''}
    </div>

    <div class="card">
      <div class="card-head"><h3>🎸 On your guitar</h3></div>
      <div class="switch-ends"><span>◀ bridge</span><span>5-way switch</span><span>neck ▶</span></div>
      <div class="switch5">${[1, 2, 3, 4, 5].map((p) => `<div class="${p === g.pickup.position ? 'on' : ''}"><b>${p}</b>${posLabels[p - 1]}</div>`).join('')}</div>
      <p><b>Position ${g.pickup.position}: ${esc(g.pickup.name)}.</b> ${esc(g.pickup.why)}</p>
      <div class="knobs" style="margin-top:8px">
        ${knobBlock({ label: 'Volume', value: g.volume.value })}
        ${knobBlock({ label: g.tone.knob && !g.tone.unknown ? g.tone.knob : 'Tone', value: g.tone.value })}
      </div>
      <p><b>Volume ${g.volume.value}.</b> ${esc(g.volume.why)}</p>
      <p><b>Tone:</b> ${toneLine}. ${esc(g.tone.why)} ${esc(g.otherTone)}</p>
      ${g.tone.unknown ? '<div class="notice info">Run the <a href="#" data-go="rig">Rig check</a> to find out which tone knob controls which pickup. It takes 2 minutes.</div>' : ''}
      ${g.coilSplit ? `<p><b>Coil split:</b> ${esc(g.coilSplit)}</p>` : ''}
      ${sectionNotes}
    </div>

    <div class="card">
      <div class="card-head"><h3>🔊 On your amp</h3></div>
      <div class="drive ${a.drive.on ? 'on' : ''}"><span class="led"></span>Drive ${a.drive.on ? 'ON' : 'OFF'}</div>
      <p class="muted" style="margin-top:6px">${esc(a.drive.why)}</p>
      <div class="knobs" style="margin-top:8px">${a.knobs.map(knobBlock).join('')}</div>
      ${a.middleWorkaround ? `<div class="notice info">${esc(a.middleWorkaround)}</div>` : ''}
      ${whyList(a.knobs.map((k) => `<b>${esc(k.label)} ${k.range || k.value}:</b> ${esc(k.why)}`))}
    </div>

    ${tuningCard}
    ${effects}
    ${setup}

    <div class="card">
      <div class="card-head"><h3>🤘 Playing it</h3></div>
      <ul class="clean">${rec.playing.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <p class="muted">${esc(rec.oneAtATime)}</p>
      <div class="btn-row"><button class="btn" data-go="listen">Listen &amp; compare my tone</button></div>
    </div>

    ${songCard}

    <div class="card">
      <h3>Did this get you close?</h3>
      <div class="feedback">
        <button class="btn secondary small" data-feedback="spot-on">Spot on</button>
        <button class="btn secondary small" data-feedback="close">Close</button>
        <button class="btn secondary small" data-feedback="too-clean">Too clean</button>
        <button class="btn secondary small" data-feedback="too-dirty">Too dirty</button>
        <button class="btn secondary small" data-feedback="too-bright">Too bright</button>
        <button class="btn secondary small" data-feedback="too-dark">Too dark</button>
      </div>
      <p class="muted" id="feedbackMsg" style="font-size:.85rem"></p>
    </div>`;
}

function roleLabel(r) {
  return { essential: 'essential to the sound', contributes: 'part of the sound', optional: 'optional', maybe: 'possible' }[r] || r;
}
function levelLabel(l) {
  return { beginner: 'beginner-safe', intermediate: 'intermediate', tech: 'see a tech' }[l] || l;
}

// Quick fixes for each "Did this get you close?" answer (one change at a time).
export const FEEDBACK_FIX = {
  'spot-on': 'Saved. Enjoy!',
  close: 'Saved. Use the Listen tab to find the last knob to nudge.',
  'too-clean': 'Try Gain +1 first. Still too clean? Move the switch to position 1 (bridge humbucker) and pick harder.',
  'too-dirty': 'Try Gain -2 first. Then roll the guitar Volume to about 7.',
  'too-bright': 'Roll the guitar Tone to 7 first. Then Treble -1 on the amp.',
  'too-dark': 'Turn the guitar Tone to 10 first. Then Treble +1, or move the switch one step toward the bridge.',
};
