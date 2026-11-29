// The settings engine. Code decides every number; nothing here is generated
// by an AI model, so it cannot invent a knob your rig doesn't have.
//
// Inputs:  analysis (from analyze.js, may be null), song library entry (may be
//          null), rig-check answers.
// Output:  a plain object the UI renders: guitar settings, amp settings,
//          tuning, strings, setup steps, effects you can't make, and why.

import { ARCHETYPES, archetypeFromAnalysis, REFERENCE_BANDS } from './archetypes.js';
import { gainClass, GAIN_CLASSES } from './calibration.js';
import { GLARRY_RIG, toneKnobFor } from '../data/rig.js';
import { TUNINGS } from '../data/songs.js';
import { clamp } from '../audio/fft.js';
import { NOTE_NAMES } from '../audio/pitch.js';

const CLASS_ORDER = GAIN_CLASSES.map((c) => c.id);
const ARCHETYPE_CLASS = {
  'sparkly-clean': 'clean',
  'warm-clean': 'clean',
  'funk-clean': 'clean',
  'acoustic-ish': 'clean',
  'blues-edge': 'edge',
  'classic-rock': 'crunch',
  'hard-rock': 'heavy',
  grunge: 'heavy',
  'high-gain': 'high',
  fuzz: 'high',
};

const knob = (v) => Math.round(clamp(v, 0, 10));
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);

/** 0-10 knob value as a clock position (7 o'clock = 0, 12 = 5, 5 o'clock = 10). */
export function clockFor(v) {
  const hour = ((Math.round(v) + 6) % 12) + 1;
  return `${hour} o'clock`;
}

function zscore(v, ref) {
  return (v - ref.mean) / ref.sd;
}

export function recommend({ analysis = null, song = null, rig = {} } = {}) {
  const notes = [];
  const measured = analysis ? describeMeasurements(analysis) : null;

  // 1) Archetype: documented song facts first, measured section second.
  let archetypeId;
  let archetypeReason;
  const measuredClass = analysis ? gainClass(analysis.gain.score) : null;
  const measuredArch = analysis ? archetypeFromAnalysis(measuredClass.id, analysis.brightness, analysis.bands) : null;
  if (song && song.archetype) {
    const songClass = ARCHETYPE_CLASS[song.archetype];
    const gap = measuredClass ? Math.abs(CLASS_ORDER.indexOf(songClass) - CLASS_ORDER.indexOf(measuredClass.id)) : 0;
    if (analysis && gap >= 2) {
      archetypeId = measuredArch;
      archetypeReason = `The section you picked sounds ${measuredClass.label}, but this song's main guitar tone is "${ARCHETYPES[song.archetype].name}". You may have picked an intro or quiet part, so these settings match your section. Pick a louder part for the main tone.`;
      notes.push(archetypeReason);
    } else {
      archetypeId = song.archetype;
      archetypeReason = `From the song library (${song.verified === 'sourced' ? 'documented gear' : song.verified === 'partial' ? 'partly documented gear' : 'general knowledge, unverified'})${analysis ? `, cross-checked with the audio (measured: ${measuredClass.label})` : ''}.`;
    }
  } else if (analysis) {
    archetypeId = measuredArch;
    archetypeReason = `Measured from the audio: ${measuredClass.label}, ${measured.brightnessLabel.toLowerCase()}.`;
  } else {
    archetypeId = 'classic-rock';
    archetypeReason = 'No audio or library match yet, so this is a general rock starting point.';
  }
  const arch = ARCHETYPES[archetypeId];
  const usingSongArch = song && archetypeId === song.archetype;

  // 2) Amp gain + drive.
  let gain = arch.amp.gain;
  let gainWhy = `Starting point for ${arch.name.toLowerCase()} on a small practice amp.`;
  if (analysis && arch.drive) {
    const cls = gainClass(analysis.gain.score);
    const idx = CLASS_ORDER.indexOf(cls.id);
    const lo = idx === 0 ? 0 : GAIN_CLASSES[idx - 1].max;
    const hi = Math.min(1, cls.max);
    const t = clamp((analysis.gain.score - lo) / Math.max(0.05, hi - lo));
    const step = CLASS_ORDER.indexOf(cls.id) - CLASS_ORDER.indexOf(ARCHETYPE_CLASS[archetypeId]);
    if (step === 0) {
      const nudge = Math.round((t - 0.5) * 2);
      if (nudge !== 0) {
        gain += nudge;
        gainWhy += ` The recording sits on the ${nudge > 0 ? 'dirtier' : 'cleaner'} side of ${cls.label}, so ${signed(nudge)}.`;
      }
    } else if (Math.abs(step) === 1) {
      gain += step;
      gainWhy += ` The audio measured ${cls.label}, a little ${step > 0 ? 'dirtier' : 'cleaner'} than usual for this style, so ${signed(step)}.`;
    }
  }
  // Automatic nudges never push past 8: the GA-20's drive gets fizzy above that.
  gain = knob(Math.min(gain, Math.max(arch.amp.gain, 8)));
  if (gain >= 8) gainWhy += ' Above 8 the GA-20 drive tends to get fizzy and loose. If it does, back off 1.';

  // 3) EQ from the measured band shape.
  let bass = arch.amp.bass;
  let middle = arch.amp.middle;
  let treble = arch.amp.treble;
  const eqWhy = { bass: [], middle: [], treble: [] };
  if (analysis) {
    const b = analysis.bands;
    const zLow = clamp(zscore(b.lowmid, REFERENCE_BANDS.lowmid), -2, 2);
    const scoop = b.mid - (b.lowmid + b.uppermid) / 2;
    const zMid = clamp(zscore(scoop, REFERENCE_BANDS.scoop), -2, 2);
    const dBass = Math.round(zLow * 0.75);
    const dMid = Math.round(zMid);
    const dTreble = Math.round((analysis.brightness - 0.5) * 3);
    if (dBass) {
      bass += dBass;
      eqWhy.bass.push(`The recording has ${dBass > 0 ? 'more' : 'less'} low-mid weight than most rock records (${signed(dBass)}).`);
    }
    if (dMid) {
      middle += dMid;
      eqWhy.middle.push(dMid > 0 ? `The mids stand out in this recording (${signed(dMid)}).` : `The mids are scooped in this recording (${signed(dMid)}).`);
    }
    if (dTreble) {
      treble += dTreble;
      eqWhy.treble.push(`The guitar range sounds ${dTreble > 0 ? 'brighter' : 'darker'} than average (${signed(dTreble)}).`);
    }
  }
  if (!eqWhy.bass.length) eqWhy.bass.push(`Starting point for ${arch.name.toLowerCase()}.`);
  if (!eqWhy.middle.length) eqWhy.middle.push(`Starting point for ${arch.name.toLowerCase()}.`);
  if (!eqWhy.treble.length) eqWhy.treble.push(`Starting point for ${arch.name.toLowerCase()}.`);

  // 4) Pickup + guitar knobs.
  const pickup = usingSongArch && song.pickup ? song.pickup : arch.pickup;
  const pos = GLARRY_RIG.guitar.switchPositions[pickup];
  let pickupWhy = usingSongArch && song.pickup ? 'From the song library.' : `Usual choice for ${arch.name.toLowerCase()}.`;
  pickupWhy += ` ${pos.character}`;
  let toneValue = arch.guitar.tone;
  if (analysis && analysis.brightness < 0.25 && !arch.drive) toneValue -= 2;
  if (analysis && analysis.brightness > 0.8) toneValue = 10;
  toneValue = knob(toneValue);
  const toneKnob = toneKnobFor(pickup, rig.toneMap);
  let toneWhy = toneValue >= 9 ? 'Full brightness.' : toneValue >= 7 ? 'Slightly rolled back to take off harsh highs.' : 'Rolled back for a warmer, rounder sound.';
  if (!toneKnob.knob && toneValue < 10) {
    // Bridge has no tone control on this wiring: move the darkening to the amp.
    treble -= 1;
    toneWhy = 'Your bridge pickup has no tone control, so the amp Treble is lowered 1 instead.';
  }

  // 5) No middle knob? Fake it with bass/treble.
  let middleWorkaround = null;
  const midTarget = knob(middle);
  if (rig.hasMiddle !== 'yes') {
    if (midTarget >= 6) {
      middleWorkaround = 'No Middle knob? Fake "more mids": lower Bass and Treble 1 each and raise Gain or Volume a touch. The bridge humbucker (position 1) also adds mids.';
      if (rig.hasMiddle === 'no') {
        bass -= 1;
        treble -= 1;
      }
    } else if (midTarget <= 4) {
      middleWorkaround = 'No Middle knob? Fake a "scooped" sound: raise Bass and Treble 1 each.';
      if (rig.hasMiddle === 'no') {
        bass += 1;
        treble += 1;
      }
    }
  }

  const ampNumbered = rig.ampNumbered !== 'no';
  const amp = {
    drive: {
      on: arch.drive,
      why: arch.drive ? 'This tone has grit, so press Drive in. (Power the amp on first, then press Drive, to reduce noise.)' : 'This is a clean tone, so leave Drive off.',
    },
    knobs: [
      { id: 'gain', label: 'Gain', value: gain, why: arch.drive ? gainWhy : 'With Drive off, Gain mostly sets how hard the clean sound is pushed. Keep it low so it stays clean.' },
      { id: 'bass', label: 'Bass', value: knob(bass), why: eqWhy.bass.join(' ') },
      rig.hasMiddle === 'no'
        ? null
        : { id: 'middle', label: rig.hasMiddle === 'yes' ? 'Middle' : 'Middle (if your amp has one)', value: midTarget, why: eqWhy.middle.join(' ') },
      { id: 'treble', label: 'Treble', value: knob(treble), why: eqWhy.treble.join(' ') },
      { id: 'volume', label: 'Volume', value: 4, range: '3-5', why: 'Comfortable bedroom level. Small amps sound thin when very quiet, so if you must play quietly add 1 Bass.' },
    ]
      .filter(Boolean)
      .map((k) => ({ ...k, clock: clockFor(k.value), showClock: !ampNumbered || rig.ampNumbered === 'unknown' })),
    middleWorkaround,
  };

  const guitar = {
    pickup: { position: pickup, name: pos.name, why: pickupWhy },
    volume: {
      value: arch.guitar.volume,
      why: arch.guitar.volume < 10 ? 'Set the guitar volume a bit below full so the drive cleans up; push it to 10 for solos.' : 'Full volume: the guitar drives the amp hardest here.',
    },
    tone: { value: toneValue, knob: toneKnob.knob, covers: toneKnob.covers, unknown: !!toneKnob.unknown, why: toneWhy },
    otherTone: 'Leave the other tone knob on 10.',
    coilSplit: rig.coilSplit === 'yes' ? coilSplitAdvice(archetypeId, pickup) : null,
    sectionNotes: song && song.sectionNotes ? song.sectionNotes : null,
  };

  const tuning = tuningAdvice({ song, analysis, rig, archetypeId });
  const strings = stringAdvice({ archetypeId, tuningId: tuning.id, rig });
  const setup = setupSteps({ archetypeId, tuningId: tuning.id, rig, pickup });
  const effects = effectsAdvice({ song, analysis, archetypeId });

  return {
    archetype: { id: archetypeId, ...arch, reason: archetypeReason },
    measured,
    guitar,
    amp,
    tuning,
    strings,
    setup,
    effects,
    playing: [...(song && song.tips ? song.tips : []), ...playingTips(archetypeId)],
    song: song
      ? { title: song.title, artist: song.artist, verified: song.verified, originalGear: song.originalGear, achievable: song.achievable, sources: song.sources }
      : null,
    notes,
    oneAtATime: 'Change one thing at a time and listen again. Start with the guitar (pickup, tone, volume), then the amp.',
  };
}

function describeMeasurements(a) {
  const b = a.brightness;
  const brightnessLabel = b < 0.2 ? 'Dark' : b < 0.4 ? 'Warm' : b < 0.6 ? 'Balanced' : b < 0.8 ? 'Bright' : 'Very bright';
  const scoop = a.bands.mid - (a.bands.lowmid + a.bands.uppermid) / 2;
  const z = (scoop - REFERENCE_BANDS.scoop.mean) / REFERENCE_BANDS.scoop.sd;
  const midLabel = z < -1 ? 'Scooped mids' : z > 1 ? 'Mid-forward' : 'Even mids';
  return {
    gainLabel: a.gain.label,
    gainScore: a.gain.score,
    gainConfidence: a.gain.confidence,
    brightnessLabel,
    brightness: b,
    midLabel,
    stereoLabel: a.stereo.label,
    key: a.key,
    tuning: a.tuning,
  };
}

function coilSplitAdvice(archetypeId, pickup) {
  const clean = ARCHETYPE_CLASS[archetypeId] === 'clean' || archetypeId === 'blues-edge';
  if (pickup === 1 && clean) return 'Pull the push-pull knob up to split the bridge humbucker into a single coil: brighter and thinner, closer to a classic Strat bridge sound.';
  return 'Leave the push-pull knob down (full humbucker) for this tone.';
}

const FLAT_KEYS = new Set([1, 3, 6, 8, 10]); // Db, Eb, Gb, Ab, Bb

function tuningAdvice({ song, analysis, rig, archetypeId }) {
  const floating = rig.tremolo !== 'decked';
  let id = 'standard';
  let why = 'Most songs use standard tuning.';
  let confidence = 'low';
  const hints = [];
  if (song && song.tuning) {
    id = song.tuning;
    why = `From the song library (${song.verified === 'sourced' ? 'documented' : song.verified === 'partial' ? 'partly documented' : 'unverified'}).`;
    confidence = song.verified === 'sourced' ? 'high' : 'medium';
    if (analysis && id === 'eb' && FLAT_KEYS.has(analysis.key.tonic)) {
      hints.push(`The audio agrees: the song sits in ${analysis.key.name.replace('C#', 'C#/Db').replace('F#', 'F#/Gb')}, which is what standard-tuning shapes sound like when tuned down a half step.`);
    }
  } else if (analysis) {
    const k = analysis.key;
    if (FLAT_KEYS.has(k.tonic)) {
      hints.push(`The song seems to be in ${k.name}. Guitar songs in Eb, Ab, Db or Bb keys are often played tuned down a half step (Eb tuning), so the open strings ring in that key. Try Eb tuning and see whether the main riff falls under your fingers more naturally.`);
      why = 'Not certain. Audio alone cannot reliably tell tuning.';
    } else {
      why = `The song seems to be in ${k.name}, which suits standard tuning. Audio alone cannot reliably tell tuning.`;
    }
  }
  if (analysis && Math.abs(analysis.tuning.offsetCents) >= 15 && analysis.tuning.confidence !== 'low') {
    const c = Math.round(analysis.tuning.offsetCents);
    hints.push(`The recording sits about ${Math.abs(c)} cents ${c > 0 ? 'sharp' : 'flat'} of standard pitch (A=440). To play along exactly, set the Tuner's reference offset to ${c > 0 ? '+' : ''}${c} cents and tune to that.`);
  }
  const t = TUNINGS[id] || TUNINGS.standard;
  const steps = [];
  if (id !== 'standard' && id !== 'standard-capo-2') {
    steps.push(`Open the Tuner tab and choose "${t.name}".`);
    steps.push('Tune each string, starting from the thickest.');
    if (floating) {
      steps.push('Your tremolo floats, so changing tension on some strings pulls the others out of tune. Go around all six strings 2-3 times until they all stay put.');
      steps.push('Going back to standard needs the same 2-3 passes. If you switch tunings a lot, see "Tremolo for tuning changes" in the setup list.');
    }
  }
  if (id === 'standard-capo-2') steps.push('Tune to standard, then put a capo on the 2nd fret.');
  if (id === 'unsure-standard-or-eb') steps.push('Try standard first. If the riff sounds a half step off against the record, tune down to Eb.');
  return { id, name: t.name, notes: t.notes, why, confidence, hints, steps };
}

function stringAdvice({ archetypeId, tuningId, rig }) {
  const lines = [];
  const current = rig.strings || 'stock';
  if (tuningId === 'eb' || tuningId === 'dstandard' || tuningId === 'open-a' || tuningId === 'open-g') {
    lines.push('Tuning down loosens the strings. 10-46 keeps them from feeling floppy; 9s can buzz and wobble in Eb or lower.');
  }
  if (archetypeId === 'high-gain' || archetypeId === 'grunge') lines.push('For heavy riffs, 10-46 (or 10-52 for drop tunings) keeps chugs tight.');
  if (archetypeId === 'blues-edge') lines.push('Blues players often like 10s or 11s for a fuller tone. Heavier strings are harder to bend.');
  if (archetypeId.includes('clean')) lines.push('9s or 10s both work for clean tones. Fresh strings sparkle much more than old ones.');
  if (current === 'stock') lines.push('Stock strings on budget guitars are often old by the time they arrive. A fresh set (about $6-10) is the cheapest tone upgrade there is.');
  lines.push('Changing more than one gauge step usually needs a small setup tweak (tremolo springs, neck relief, intonation). One step (9s to 10s) usually just needs retuning and a quick intonation check.');
  return lines;
}

function setupSteps({ archetypeId, tuningId, rig, pickup }) {
  const steps = [];
  if (rig.setupDone !== 'pro') {
    steps.push({
      title: 'Quick playability check',
      level: 'beginner',
      why: 'Reviews say these guitars often ship with high action. Hard-to-press strings make every tone sound worse.',
      steps: [
        'Tune up. Press the low E string at the 1st fret and the 17th fret together. Look at the gap at about the 8th fret: it should be about the thickness of a business card.',
        'Measure string height at the 17th fret (Glarry\'s manual measures there). Around 2 mm on the low E and 1.5 mm on the high E is comfortable.',
        'Intonation check: play the 12th-fret harmonic, then the fretted 12th-fret note, on each string. If the fretted note is sharp or flat by more than a few cents, intonation needs adjusting.',
        'If action or intonation is way off, a shop setup (roughly $50-100) is the single best upgrade for this guitar.',
      ],
    });
  }
  const heights = [];
  if (pickup === 1 && (archetypeId === 'high-gain' || archetypeId === 'grunge' || archetypeId === 'hard-rock')) {
    heights.push('If the bridge humbucker sounds muddy or mushy with Drive on, lower it half a turn on both screws and listen again.');
  }
  if (pickup >= 4) heights.push('If the neck pickup sounds boomy or notes "warble", lower it half a turn on the bass side.');
  if (pickup === 2) heights.push('Position 2 is often swamped by the humbucker on HSS guitars. Lowering the bridge humbucker half a turn balances it with the middle pickup.');
  if (heights.length) {
    steps.push({
      title: 'Pickup height (optional)',
      level: 'beginner',
      why: 'Pickup height changes output and clarity. Too close sounds muddy or warbly; too far sounds weak.',
      steps: [...heights, 'Small turns only (a quarter to half turn), equal on both screws unless noted. Undo it if you liked the old sound better.'],
    });
  }
  if (tuningId !== 'standard' && tuningId !== 'standard-capo-2' && rig.tremolo !== 'decked') {
    steps.push({
      title: 'Tremolo for tuning changes',
      level: 'intermediate',
      why: 'A floating tremolo makes alternate tunings fiddly. Fender\'s factory float is about 1/8" (3 mm) at the back of the bridge.',
      steps: [
        'Only if you change tunings often. Otherwise just retune in 2-3 passes.',
        'Remove the back cover. Tighten the two claw screws a quarter turn at a time, retuning after each, until the bridge sits flat on the body (decked). It then stays in tune across tuning changes.',
        'Decked means you can only bend the bar down, not up.',
      ],
    });
  }
  steps.push({
    title: 'Leave to a tech',
    level: 'tech',
    why: 'These are easy to get wrong and are never needed to match a tone.',
    steps: ['Truss-rod adjustment (neck bow)', 'Big string-gauge jumps', 'Fret buzz that a little action change does not fix', 'Pickup swaps or rewiring'],
  });
  return steps;
}

const EFFECT_FIXES = {
  reverb: 'A headphone amp like the Fender Mustang Micro Plus (about $117-150) adds reverb, delay and modulation; or a small reverb pedal.',
  delay: 'A delay pedal, or the Fender Mustang Micro Plus (about $117-150), which includes delay.',
  chorus: 'A chorus pedal, or the Fender Mustang Micro Plus, which includes modulation effects.',
  rotary: 'A rotary/vibe pedal or an amp modeler with a rotary effect.',
  octave: 'An octave pedal (a Whammy or a simpler octave-down pedal).',
  wah: 'A wah pedal.',
  fuzz: 'A fuzz pedal, or an amp modeler with fuzz models.',
};

function effectFix(name) {
  const n = name.toLowerCase();
  for (const [k, v] of Object.entries(EFFECT_FIXES)) if (n.includes(k)) return v;
  if (n.includes('whammy') || n.includes('pitch')) return EFFECT_FIXES.octave;
  return null;
}

function effectsAdvice({ song, analysis, archetypeId }) {
  const out = [];
  if (song && song.effects) {
    for (const e of song.effects) out.push({ ...e, fix: effectFix(e.name), source: 'library' });
  }
  // Only guess about effects when the library has no documented facts.
  if (analysis && !song) {
    if (analysis.stereo.isStereo && analysis.stereo.widthDb > -6) {
      out.push({
        name: 'Ambience (reverb, delay, chorus or double-tracking)',
        role: 'maybe',
        note: 'The recording is very wide in stereo. That usually means reverb, delay, chorus, or two guitars panned left and right. If it is effects, your amp cannot make them and you will sound drier. Detected from the audio, so this is a hint, not a fact.',
        fix: EFFECT_FIXES.reverb,
        source: 'analysis',
      });
    }
  }
  if (archetypeId === 'high-gain') {
    out.push({
      name: 'More distortion than the GA-20 can give cleanly',
      role: 'contributes',
      note: 'Metal tones usually come from a dedicated high-gain amp or pedal. The GA-20 drive gets fizzy near the top.',
      fix: 'A distortion pedal like the Boss DS-1 (about $55-70) into the amp with Drive OFF usually sounds tighter than maxing the onboard drive.',
      source: 'rule',
    });
  }
  return out;
}

function playingTips(archetypeId) {
  const tips = {
    'sparkly-clean': ['Pick lightly, between the neck and middle pickups.'],
    'warm-clean': ['Pick near the neck and use the flesh of your thumb or a softer attack.'],
    'funk-clean': ['Short, muted strums with a loose wrist. Mute with the fretting hand between chords.'],
    'blues-edge': ['Dig in to make it break up, lighten up to clean it. Use the guitar volume as your gain knob.'],
    'classic-rock': ['Pick hard near the bridge; let chords ring.'],
    'hard-rock': ['Palm-mute near the bridge for chugs; let go for big chords.'],
    grunge: ['Loose, heavy strumming. Contrast quiet verses with loud choruses.'],
    'high-gain': ['Tight palm mutes and downpicking. Less gain often sounds heavier because notes stay clear.'],
    fuzz: ['Roll the guitar volume down to clean the fuzz up for rhythm parts.'],
    'acoustic-ish': ['Strum evenly and lightly; a capo helps match acoustic voicings.'],
  };
  return tips[archetypeId] || [];
}

export { NOTE_NAMES };
