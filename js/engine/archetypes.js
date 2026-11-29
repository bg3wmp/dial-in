// Tone archetypes and their starting settings on YOUR rig (Glarry GST HSS +
// GA-20). Knob values are 0-10. These are starting points; the engine then
// nudges them using what the analysis measured.
//
// Basis: Mojotone genre table (rock gain 5-7/bass 5/mid 5-7/treble 4-7; blues
// 2-5/2-4/5-7/6-8; metal 8-10/6-9/2-6/5-7; funk 2-4/3-6/3-7/6-8), Fender/
// Seymour Duncan pickup-position guidance, and the rule that a practice amp
// needs LESS preamp gain than a cranked Marshall's knob numbers suggest.
// See docs/TONE_RULES.md for sources.

export const ARCHETYPES = {
  'sparkly-clean': {
    name: 'Sparkly clean',
    feel: 'Bright, glassy, chords ring clearly with no grit.',
    pickup: 4,
    drive: false,
    amp: { gain: 3, bass: 4, middle: 5, treble: 7 },
    guitar: { volume: 10, tone: 8 },
    examples: 'Sultans of Swing, Little Wing, Under the Bridge',
  },
  'warm-clean': {
    name: 'Warm clean',
    feel: 'Round and soft, no harsh highs.',
    pickup: 5,
    drive: false,
    amp: { gain: 3, bass: 5, middle: 5, treble: 4 },
    guitar: { volume: 10, tone: 5 },
    examples: 'Jazz, soul and ballad clean parts',
  },
  'funk-clean': {
    name: 'Funk clean',
    feel: 'Snappy, percussive, cuts through.',
    pickup: 2,
    drive: false,
    amp: { gain: 2, bass: 3, middle: 6, treble: 8 },
    guitar: { volume: 10, tone: 10 },
    examples: 'Get Lucky, Nile Rodgers-style rhythm',
  },
  'acoustic-ish': {
    name: 'Acoustic-style clean',
    feel: 'Clean and even. An electric can only approximate an acoustic.',
    pickup: 4,
    drive: false,
    amp: { gain: 2, bass: 4, middle: 5, treble: 6 },
    guitar: { volume: 10, tone: 7 },
    examples: 'Wonderwall and other acoustic songs',
  },
  'blues-edge': {
    name: 'Blues, edge of breakup',
    feel: 'Mostly clean, gets hairy when you dig in.',
    pickup: 5,
    drive: true,
    amp: { gain: 3, bass: 4, middle: 6, treble: 6 },
    guitar: { volume: 8, tone: 8 },
    examples: 'Pride and Joy, Johnny B. Goode',
  },
  'classic-rock': {
    name: 'Classic rock crunch',
    feel: 'Chords bite and growl but notes stay clear. Mids forward.',
    pickup: 1,
    drive: true,
    amp: { gain: 5, bass: 5, middle: 7, treble: 6 },
    guitar: { volume: 10, tone: 10 },
    examples: "Back in Black, Sweet Child O' Mine",
  },
  'hard-rock': {
    name: 'Hard rock / heavy crunch',
    feel: 'Thick, saturated chords and singing leads.',
    pickup: 1,
    drive: true,
    amp: { gain: 7, bass: 6, middle: 6, treble: 6 },
    guitar: { volume: 10, tone: 10 },
    examples: 'Highway to Hell, Mr. Brightside, 80s rock',
  },
  grunge: {
    name: 'Grunge / loose distortion',
    feel: 'Big, rough, a little dark.',
    pickup: 1,
    drive: true,
    amp: { gain: 8, bass: 6, middle: 5, treble: 6 },
    guitar: { volume: 10, tone: 10 },
    examples: 'Smells Like Teen Spirit (chorus)',
  },
  'high-gain': {
    name: 'High gain / metal',
    feel: 'Tight, heavy, scooped. Palm mutes chug.',
    pickup: 1,
    drive: true,
    amp: { gain: 8, bass: 7, middle: 4, treble: 7 },
    guitar: { volume: 10, tone: 10 },
    examples: 'Master of Puppets, Chop Suey!',
  },
  fuzz: {
    name: 'Fuzz-style',
    feel: 'Woolly, buzzy saturation. A fuzz pedal sound; the amp can only hint at it.',
    pickup: 1,
    drive: true,
    amp: { gain: 9, bass: 6, middle: 7, treble: 5 },
    guitar: { volume: 9, tone: 9 },
    examples: 'Purple Haze, Seven Nation Army',
  },
};

/** Picks an archetype from the measured gain class and brightness. */
export function archetypeFromAnalysis(gainClassId, brightness, bands) {
  switch (gainClassId) {
    case 'clean':
      if (brightness < 0.3) return 'warm-clean';
      return 'sparkly-clean';
    case 'edge':
      return 'blues-edge';
    case 'crunch':
      return 'classic-rock';
    case 'heavy':
      return brightness < 0.35 ? 'grunge' : 'hard-rock';
    case 'high':
    default: {
      const scoop = bands ? bands.mid - (bands.lowmid + bands.uppermid) / 2 : 0;
      if (scoop < -4) return 'high-gain';
      return brightness < 0.4 ? 'grunge' : 'high-gain';
    }
  }
}

// Reference band levels measured across the calibration songs (dB relative to
// the 150-6000 Hz total). Used to say "more low mids than most records".
export const REFERENCE_BANDS = {
  lowmid: { mean: -4.2, sd: 2.2 },
  mid: { mean: -6.3, sd: 3.4 },
  uppermid: { mean: -7.5, sd: 2.5 },
  presence: { mean: -12.0, sd: 2.5 },
  scoop: { mean: -0.4, sd: 3.8 },
};
