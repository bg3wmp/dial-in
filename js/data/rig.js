// Your rig: Glarry GST Series HSS guitar + Glarry 20W (GA-20) practice amp.
//
// Listings for this pack disagree on a few details, so the app asks you to
// confirm them once in the "Rig check" (saved on this device). Anything not yet
// confirmed is shown with a note rather than guessed silently.
// Sources: docs/RIG_NOTES.md (Amazon B0B67SWY7L, Glarry p157, Fender switch docs).

export const GLARRY_RIG = {
  id: 'glarry-gst-hss__glarry-ga20',
  guitar: {
    name: 'Glarry GST Series (HSS)',
    shape: 'Strat-style, 25.5" scale, 22 frets, tremolo bridge',
    pickups: { bridge: 'humbucker', middle: 'single coil', neck: 'single coil' },
    // Standard Strat 5-way order, counted from the bridge end of the switch travel.
    switchPositions: {
      1: { pickups: ['bridge'], name: 'Bridge humbucker', character: 'Thickest and loudest, strongest mids. Rock, hard rock, punk, metal.' },
      2: { pickups: ['bridge', 'middle'], name: 'Bridge + middle', character: 'Quacky and a bit hollow. Funk rhythm, in-between sounds. The humbucker tends to dominate.' },
      3: { pickups: ['middle'], name: 'Middle', character: 'Thin and clear. Chords that need to sit back.' },
      4: { pickups: ['middle', 'neck'], name: 'Middle + neck', character: 'Glassy, "quack" Strat clean. Funk, sparkly clean, Hendrix/SRV rhythm.' },
      5: { pickups: ['neck'], name: 'Neck', character: 'Warm, round, bluesy. Leads, woman tone, soft cleans.' },
    },
    knobs: ['Volume', 'Tone 1', 'Tone 2'], // from the switch outward toward the output jack (verify in Rig check)
  },
  amp: {
    name: 'Glarry 20W practice amp (GA-20)',
    // `middle` is optional: confirm whether your amp has a MIDDLE knob.
    controls: ['drive', 'gain', 'bass', 'middle', 'treble', 'volume'],
    notes: [
      'No reverb, delay or other effects.',
      'Drive is a push-button: off = clean, on = overdrive. Gain sets how much.',
      'Glarry says to power the amp on first, then press Drive, to reduce noise.',
      'Small speaker: real low end and "big cab" sound are limited.',
    ],
  },
};

// Questions for the one-time Rig check. Each answer changes the instructions.
export const RIG_QUESTIONS = [
  {
    id: 'hasMiddle',
    title: 'Does your amp have a MIDDLE knob?',
    help: 'Look at the amp front panel. Some GA-20s have Gain, Bass, Middle, Treble, Volume; others skip Middle.',
    options: [
      { value: 'yes', label: 'Yes, there is a Middle knob' },
      { value: 'no', label: 'No Middle knob' },
      { value: 'unknown', label: "I'll check later" },
    ],
  },
  {
    id: 'toneMap',
    title: 'Which tone knob affects which pickup?',
    help: 'Plug in, put the switch fully toward the bridge (position 1), strum, and turn each Tone knob all the way down. Then do the same with the switch toward the neck (position 5).',
    options: [
      { value: 'neckmid-bridge', label: 'Tone 1 darkens neck + middle, Tone 2 darkens the bridge' },
      { value: 'neck-middle', label: 'Tone 1 = neck, Tone 2 = middle, nothing changes the bridge' },
      { value: 'other', label: 'Something else / both affect everything' },
      { value: 'unknown', label: "Haven't tested yet" },
    ],
  },
  {
    id: 'coilSplit',
    title: 'Is there a push-pull knob (coil split)?',
    help: 'Gently pull up on each knob. If one pops up with a click, your guitar has a coil split for the humbucker.',
    options: [
      { value: 'no', label: 'No, the knobs only turn' },
      { value: 'yes', label: 'Yes, one knob pulls up' },
      { value: 'unknown', label: "Haven't checked" },
    ],
  },
  {
    id: 'ampNumbered',
    title: 'Are the amp knobs numbered 0–10?',
    help: "If there are no numbers, the app also shows clock positions (7 o'clock = off, 12 = middle, 5 o'clock = full).",
    options: [
      { value: 'yes', label: 'Yes, 0–10' },
      { value: 'no', label: 'No numbers, use clock positions' },
      { value: 'unknown', label: 'Not sure' },
    ],
  },
  {
    id: 'tremolo',
    title: 'Does the tremolo bridge float?',
    help: 'Look at the bridge from the side. If its back edge is lifted a few millimeters off the body, it floats. If it sits flat on the body, it is decked.',
    options: [
      { value: 'floating', label: 'Floating (tilted up a little)' },
      { value: 'decked', label: 'Flat on the body' },
      { value: 'unknown', label: 'Not sure' },
    ],
  },
  {
    id: 'strings',
    title: 'What strings are on it?',
    help: 'Stock strings are probably 9s or 10s. The packet says something like "10-46".',
    options: [
      { value: 'stock', label: 'Stock strings (unknown gauge)' },
      { value: '9', label: '9-42 (light)' },
      { value: '10', label: '10-46 (regular)' },
      { value: '11', label: '11-49 or heavier' },
    ],
  },
  {
    id: 'setupDone',
    title: 'Has the guitar had a setup since you got it?',
    help: 'Reviews say these often ship with high action and slack strings. A setup makes every tone easier.',
    options: [
      { value: 'no', label: 'No, it is as it came' },
      { value: 'diy', label: 'I adjusted it myself' },
      { value: 'pro', label: 'Yes, a shop set it up' },
    ],
  },
];

const KEY = 'dialin.rigcheck.v1';

export function loadRigCheck() {
  try {
    return { ...defaultRigCheck(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return defaultRigCheck();
  }
}

export function saveRigCheck(answers) {
  localStorage.setItem(KEY, JSON.stringify(answers));
}

export function defaultRigCheck() {
  return Object.fromEntries(RIG_QUESTIONS.map((q) => [q.id, q.id === 'strings' ? 'stock' : q.id === 'setupDone' ? 'no' : 'unknown']));
}

/** Which physical tone knob shapes a given pickup selection, given the user's answer. */
export function toneKnobFor(position, toneMap) {
  const pickups = GLARRY_RIG.guitar.switchPositions[position].pickups;
  if (toneMap === 'neckmid-bridge') {
    if (pickups.includes('bridge') && pickups.length === 1) return { knob: 'Tone 2', covers: 'bridge' };
    if (pickups.includes('bridge')) return { knob: 'Tone 1 and Tone 2', covers: 'both pickups in this position' };
    return { knob: 'Tone 1', covers: 'neck and middle' };
  }
  if (toneMap === 'neck-middle') {
    if (pickups.length === 1 && pickups[0] === 'bridge') return { knob: null, covers: 'none: the bridge has no tone control on your wiring' };
    if (pickups.includes('neck') && pickups.includes('middle')) return { knob: 'Tone 1 and Tone 2', covers: 'neck (Tone 1) and middle (Tone 2)' };
    if (pickups.includes('neck')) return { knob: 'Tone 1', covers: 'neck' };
    return { knob: 'Tone 2', covers: 'middle' };
  }
  return { knob: 'the tone knob for this pickup', covers: 'unconfirmed: run the Rig check to find out', unknown: true };
}
