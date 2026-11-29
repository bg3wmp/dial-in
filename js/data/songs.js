// Song knowledge library: documented facts about how famous tones were made.
//
// Audio analysis can measure "how distorted, how bright"; it cannot tell
// tuning reliably or which effects are essential. This library fills that gap.
// Every entry carries its sources and a `verified` level:
//   'sourced'    = gear/tuning confirmed by an interview or major guitar publication
//   'partial'    = some facts sourced, others from general guitar knowledge
//   'unverified' = general knowledge only; treat as a hint
// Settings are starting points for YOUR rig, never "the exact settings".

export const SONGS = [
  {
    id: 'back-in-black',
    title: 'Back in Black',
    artist: 'AC/DC',
    match: ['back in black'],
    verified: 'sourced',
    tuning: 'standard',
    originalGear: 'Gibson SG (bridge humbucker, volume and tone on 10) into 100W Marshall Super Lead heads and 4x12 cabinets. Almost no effects.',
    archetype: 'classic-rock',
    pickup: 1,
    effects: [],
    tips: [
      'Less gain than you think: Angus gets crunch from loud power tubes, not maxed preamp gain.',
      'Pick hard and let the chords ring; mute between stabs with your fretting hand.',
    ],
    achievable: 'Yes. Very close in spirit on your rig.',
    sources: [
      { label: 'Reverb: Tony Platt on the Back in Black tone', url: 'https://reverb.com/news/tony-platt-shares-secret-angus-young-back-in-black-tone' },
      { label: "Guitar World: Angus Young's gear", url: 'https://guitarworld.com/features/angus-youngs-guitar-gear-everything-you-need-to-nail-the-acdc-stars-high-voltage-tones' },
    ],
  },
  {
    id: 'sweet-child',
    title: "Sweet Child O' Mine",
    artist: "Guns N' Roses",
    match: ["sweet child o' mine", 'sweet child o mine', 'sweet child of mine'],
    verified: 'partial',
    tuning: 'eb',
    originalGear: 'Les Paul replica into a Marshall. Intro riff often played on the neck pickup.',
    archetype: 'classic-rock',
    pickup: 5,
    sectionNotes: { intro: 'Neck pickup (position 5) for the intro riff', rhythm: 'Bridge humbucker (position 1) for the rhythm parts' },
    effects: [{ name: 'Delay / reverb', role: 'contributes', note: 'Some studio ambience on the lead. Not essential for the riff.' }],
    tips: ['The riffs only sound right tuned down a half step (Eb).', 'Alternate picking, let notes ring into each other.'],
    achievable: 'Mostly. The riff and tone are reachable; studio ambience is missing.',
    sources: [
      { label: 'Guitar Gear Finder: Slash rig (Eb tuning)', url: 'https://guitargearfinder.com/guides/slash-guitar-rig/' },
      { label: 'zZounds: Iconic Rigs, Slash', url: 'https://blog.zzounds.com/2016/11/19/iconic-rigs-slash/' },
    ],
  },
  {
    id: 'teen-spirit',
    title: 'Smells Like Teen Spirit',
    artist: 'Nirvana',
    match: ['smells like teen spirit'],
    verified: 'partial',
    tuning: 'unsure-standard-or-eb',
    originalGear: 'Fender (Mustang/Jaguar) into a Boss DS-1 distortion and a Mesa/Boogie Studio preamp. EHX Small Clone chorus on the clean verse.',
    archetype: 'grunge',
    pickup: 1,
    sectionNotes: { verse: 'Clean verse: position 4 or 5, Drive off, gain 1-2', chorus: 'Loud chorus: position 1, Drive on, gain 7-8' },
    effects: [{ name: 'Chorus', role: 'contributes', note: 'The watery clean verse uses a chorus pedal. Your amp cannot do it; the clean part will sound dry.' }],
    tips: ['The loud parts are a distortion pedal sound; the GA-20 Drive gets you in the neighbourhood.', 'Reported tuning varies (standard vs Eb). Check against the recording with the Tuner.'],
    achievable: 'Loud parts: yes. Verse chorus effect: missing.',
    sources: [
      { label: "Guitar World: Cobain's tone on Teen Spirit", url: 'https://guitarworld.com/features/the-secrets-behind-kurt-cobains-guitar-tone-on-nirvanas-smells-like-teen-spirit' },
      { label: 'Guitar World: Cobain gear guide', url: 'https://www.guitarworld.com/features/the-definitive-kurt-cobain-gear-guide' },
    ],
  },
  {
    id: 'seven-nation-army',
    title: 'Seven Nation Army',
    artist: 'The White Stripes',
    match: ['seven nation army'],
    verified: 'sourced',
    tuning: 'open-a',
    originalGear: 'Kay hollowbody in open A, DigiTech Whammy set one octave down, into a Big Muff fuzz.',
    archetype: 'fuzz',
    pickup: 1,
    effects: [{ name: 'Octave-down pitch shifter (Whammy)', role: 'essential', note: 'The famous riff sounds like a bass because a pedal drops it an octave. No amp setting can do that.', workaround: 'Play the riff on the low E and A strings with heavy drive. It will be the right notes, not the right sound.' }],
    tips: ['Be honest with yourself: the hook is the octave pedal.'],
    achievable: 'No. The defining sound needs an octave pedal.',
    sources: [
      { label: 'Guitar World: secrets behind Seven Nation Army', url: 'https://www.guitarworld.com/gear/secrets-behind-jack-white-guitar-sound-white-stripes-seven-nation-army' },
      { label: 'Guitar Player: Seven Nation Army origins', url: 'https://guitarplayer.com/news/jack-white-seven-nation-army-origins' },
    ],
  },
  {
    id: 'sultans',
    title: 'Sultans of Swing',
    artist: 'Dire Straits',
    match: ['sultans of swing'],
    verified: 'partial',
    tuning: 'standard',
    originalGear: "Clean 1961 Stratocaster, played fingerstyle (no pick). Pickup position not confirmed by a source; positions 2 or 4 are commonly suggested.",
    archetype: 'sparkly-clean',
    pickup: 4,
    effects: [{ name: 'Reverb', role: 'optional', note: 'A little studio reverb. Your dry amp is fine for practice.' }],
    tips: ['Play with your fingers, snapping the strings lightly. That attack is half the sound.', 'Try position 2 as well and pick the one closer to the record.'],
    achievable: 'Yes, apart from a little reverb.',
    sources: [{ label: "Fender: Knopfler's fingerstyle on Sultans", url: 'https://www.fender.com/articles/fender-performances/one-track-mind-mark-knopflers-fingerstyle-mastery-on-sultans-of-swing' }],
  },
  {
    id: 'little-wing',
    title: 'Little Wing',
    artist: 'Jimi Hendrix / Stevie Ray Vaughan',
    match: ['little wing'],
    verified: 'unverified',
    tuning: 'eb',
    originalGear: 'Stratocaster through Marshall/Fender amps. The Hendrix studio version has a rotary-speaker-style effect (unverified).',
    archetype: 'sparkly-clean',
    pickup: 4,
    effects: [{ name: 'Rotary / shimmer', role: 'contributes', note: 'The Hendrix studio take has a swirling effect your amp cannot make.' }],
    tips: ['Roll the guitar volume to 7-8 for a clean that breaks up when you dig in.'],
    achievable: 'Mostly. Swirl effect missing.',
    sources: [{ label: 'Rock Guitar Universe: songs in Eb tuning', url: 'https://rockguitaruniverse.com/guitar-songs-in-eb-tuning' }],
  },
  {
    id: 'purple-haze',
    title: 'Purple Haze',
    artist: 'Jimi Hendrix',
    match: ['purple haze'],
    verified: 'unverified',
    tuning: 'eb',
    originalGear: 'Stratocaster into a Fuzz Face and a Marshall. Octavia on the solo (unverified).',
    archetype: 'fuzz',
    pickup: 1,
    effects: [
      { name: 'Fuzz', role: 'contributes', note: 'Fuzz texture is rougher than amp drive.', workaround: 'High gain, mids up, roll guitar volume down for the rhythm.' },
      { name: 'Octave fuzz (Octavia)', role: 'contributes', note: 'The solo has an octave-up effect your rig cannot make.' },
    ],
    tips: ['The famous chord is E7#9 ("the Hendrix chord").'],
    achievable: 'Partly. Fuzz and Octavia character need pedals.',
    sources: [{ label: 'Happy New Guitar Day: E-flat tuning songs', url: 'https://www.happynewguitarday.com/e-flat-tuning-songs/' }],
  },
  {
    id: 'enter-sandman',
    title: 'Enter Sandman',
    artist: 'Metallica',
    match: ['enter sandman'],
    verified: 'unverified',
    tuning: 'standard',
    originalGear: 'Humbucker guitars into Mesa/Marshall high-gain amps. Wah on the solo. Clean-ish intro (unverified).',
    archetype: 'high-gain',
    pickup: 1,
    sectionNotes: { intro: 'The intro arpeggio is much cleaner: Drive on with low gain, or Drive off.' },
    effects: [{ name: 'Wah', role: 'contributes', note: 'Only on the solo.' }],
    tips: ['Tight palm mutes near the bridge. Less gain makes the chugs tighter, not weaker.'],
    achievable: 'Rhythm: roughly. The small speaker limits the size; the solo wah is missing.',
    sources: [],
  },
  {
    id: 'mr-brightside',
    title: 'Mr. Brightside',
    artist: 'The Killers',
    match: ['mr. brightside', 'mr brightside'],
    verified: 'unverified',
    tuning: 'standard',
    originalGear: 'Not sourced. Driven guitar with prominent delay on the intro riff (unverified).',
    archetype: 'classic-rock',
    pickup: 1,
    effects: [{ name: 'Delay', role: 'contributes', note: 'The intro riff likely uses delay; your rig will sound drier.' }],
    tips: [],
    achievable: 'Roughly, without the delay. Unverified.',
    sources: [],
  },
  {
    id: 'wonderwall',
    title: 'Wonderwall',
    artist: 'Oasis',
    match: ['wonderwall'],
    verified: 'unverified',
    tuning: 'standard-capo-2',
    originalGear: 'Acoustic guitar, capo on the 2nd fret (unverified).',
    archetype: 'acoustic-ish',
    pickup: 4,
    effects: [],
    tips: ['This is an acoustic song. An electric can only approximate it: clean, position 4, tone rolled back slightly.'],
    achievable: 'Approximate only (acoustic song).',
    sources: [],
  },
];

// More entries, mainly to supply tunings and effects, which audio analysis
// cannot pin down. Eb claims come from tuning round-ups that agree with each
// other but are not primary sources, so they are marked 'partial'.
const EB_LISTS = [
  { label: 'Happy New Guitar Day: E-flat tuning songs', url: 'https://www.happynewguitarday.com/e-flat-tuning-songs/' },
  { label: 'Rock Guitar Universe: songs in Eb tuning', url: 'https://rockguitaruniverse.com/guitar-songs-in-eb-tuning' },
];
SONGS.push(
  {
    id: 'hells-bells', title: 'Hells Bells', artist: 'AC/DC', match: ['hells bells'], verified: 'sourced', tuning: 'standard',
    originalGear: 'Gibson SG with T-Top humbuckers, bridge pickup, guitar volume 10 and tone 10, into Marshall Super Leads.',
    archetype: 'classic-rock', pickup: 1, effects: [], tips: ['Guitar volume and tone both on 10, as Angus does.'],
    achievable: 'Yes.', sources: [{ label: "Guitar World: Angus Young's Hells Bells tone", url: 'https://guitarworld.com/gear/the-secrets-behind-angus-youngs-guitar-tone-on-acdcs-hells-bells' }],
  },
  {
    id: 'paradise-city', title: 'Paradise City', artist: "Guns N' Roses", match: ['paradise city'], verified: 'partial', tuning: 'eb',
    originalGear: 'Les Paul-style guitars into Marshall amps (Appetite for Destruction era).', archetype: 'classic-rock', pickup: 1, effects: [], tips: [],
    achievable: 'Mostly.', sources: EB_LISTS,
  },
  {
    id: 'welcome-jungle', title: 'Welcome to the Jungle', artist: "Guns N' Roses", match: ['welcome to the jungle'], verified: 'partial', tuning: 'eb',
    originalGear: 'Les Paul-style guitars into Marshall amps. The intro has delay on the guitar (unverified).', archetype: 'hard-rock', pickup: 1,
    effects: [{ name: 'Delay', role: 'contributes', note: 'The opening line has an echo (unverified).' }], tips: [], achievable: 'Mostly, without the intro echo.', sources: EB_LISTS,
  },
  {
    id: 'pride-and-joy', title: 'Pride and Joy', artist: 'Stevie Ray Vaughan', match: ['pride and joy'], verified: 'partial', tuning: 'eb',
    originalGear: 'Stratocaster with heavy strings into Fender amps, often with a Tube Screamer-style overdrive (gear unverified).', archetype: 'blues-edge', pickup: 5, effects: [],
    tips: ['Hit the strings hard. SRV used very heavy strings; on your guitar, 10s or 11s help.', 'Shuffle rhythm: mute the low strings with the picking-hand palm between accents.'],
    achievable: 'Yes, roughly. Thick strings and a hard attack matter more than knobs.', sources: EB_LISTS,
  },
  {
    id: 'texas-flood', title: 'Texas Flood', artist: 'Stevie Ray Vaughan', match: ['texas flood'], verified: 'partial', tuning: 'eb',
    originalGear: 'Stratocaster into Fender amps (gear unverified).', archetype: 'blues-edge', pickup: 5, effects: [], tips: ['Big string bends: Eb tuning makes them easier.'],
    achievable: 'Yes, roughly.', sources: EB_LISTS,
  },
  {
    id: 'voodoo-child', title: 'Voodoo Child (Slight Return)', artist: 'Jimi Hendrix', match: ['voodoo child', 'voodoo chile'], verified: 'partial', tuning: 'eb',
    originalGear: 'Stratocaster, wah pedal, fuzz, Marshall amps (gear unverified).', archetype: 'hard-rock', pickup: 1,
    effects: [{ name: 'Wah', role: 'essential', note: 'The famous intro is played through a wah pedal.', workaround: 'Rock the guitar tone knob slowly while muting the strings: a crude, slow wah-like sweep.' }],
    tips: [], achievable: 'Main riff: roughly. The wah intro: no.', sources: EB_LISTS,
  },
  {
    id: 'hey-joe', title: 'Hey Joe', artist: 'Jimi Hendrix', match: ['hey joe'], verified: 'partial', tuning: 'eb',
    originalGear: 'Stratocaster into a Marshall (gear unverified).', archetype: 'blues-edge', pickup: 5, effects: [], tips: ['Thumb over the neck for the bass notes, Hendrix style.'],
    achievable: 'Yes, roughly.', sources: EB_LISTS,
  },
  {
    id: 'everlong', title: 'Everlong', artist: 'Foo Fighters', match: ['everlong'], verified: 'unverified', tuning: 'dropd',
    originalGear: 'Not sourced.', archetype: 'hard-rock', pickup: 1, effects: [], tips: ['Drop D: only the low E string goes down to D.'], achievable: 'Roughly. Unverified.', sources: [],
  },
  {
    id: 'my-hero', title: 'My Hero', artist: 'Foo Fighters', match: ['my hero'], verified: 'unverified', tuning: 'dropd',
    originalGear: 'Not sourced.', archetype: 'hard-rock', pickup: 1, effects: [], tips: [], achievable: 'Roughly. Unverified.', sources: [],
  },
  {
    id: 'heart-shaped-box', title: 'Heart-Shaped Box', artist: 'Nirvana', match: ['heart shaped box', 'heart-shaped box'], verified: 'unverified', tuning: 'dropd',
    originalGear: 'Not sourced. Clean verses with a chorus-style effect, heavy choruses (unverified).', archetype: 'grunge', pickup: 1,
    sectionNotes: { verse: 'Verse: Drive off, position 4 or 5', chorus: 'Chorus: Drive on, gain 7-8, position 1' },
    effects: [{ name: 'Chorus', role: 'contributes', note: 'The clean verse has a watery effect (unverified).' }], tips: [], achievable: 'Loud parts: yes. Unverified.', sources: [],
  },
  {
    id: 'killing-in-the-name', title: 'Killing in the Name', artist: 'Rage Against the Machine', match: ['killing in the name'], verified: 'unverified', tuning: 'dropd',
    originalGear: 'Not sourced. Includes a pitch-shifter (Whammy) solo (unverified).', archetype: 'high-gain', pickup: 1,
    effects: [{ name: 'Pitch shifter (Whammy) on the solo', role: 'essential', note: 'The squealing solo uses a pitch-shifting pedal (unverified).' }],
    tips: ['The main riff is all on the low strings in Drop D.'], achievable: 'Riffs: yes. Solo: no.', sources: [],
  },
  {
    id: 'streets-no-name', title: 'Where the Streets Have No Name', artist: 'U2', match: ['where the streets have no name'], verified: 'unverified', tuning: 'standard',
    originalGear: 'Not sourced. The Edge\'s parts are built around timed delay.', archetype: 'sparkly-clean', pickup: 4,
    effects: [{ name: 'Delay (timed echoes)', role: 'essential', note: 'The shimmering pattern is created by a delay repeating your notes in rhythm. Without delay it is a different part.' }],
    tips: [], achievable: 'No, not without a delay.', sources: [],
  }
);

export const TUNINGS = {
  standard: { name: 'Standard (E A D G B E)', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  eb: { name: 'Eb standard (half step down)', notes: ['Eb2', 'Ab2', 'Db3', 'Gb3', 'Bb3', 'Eb4'] },
  dropd: { name: 'Drop D (D A D G B E)', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  dstandard: { name: 'D standard (whole step down)', notes: ['D2', 'G2', 'C3', 'F3', 'A3', 'D4'] },
  'open-a': { name: 'Open A (E A E A C# E)', notes: ['E2', 'A2', 'E3', 'A3', 'C#4', 'E4'] },
  'open-g': { name: 'Open G (D G D G B D)', notes: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'] },
  'standard-capo-2': { name: 'Standard with a capo on fret 2', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
  'unsure-standard-or-eb': { name: 'Standard or Eb (sources disagree)', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'] },
};

const normalize = (s) =>
  (s || '')
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/[-–—_]/g, ' ')
    .replace(/[^a-z0-9' .]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Finds a library entry for a title (and optional artist). */
export function findSong(title, artist = '') {
  const t = normalize(title);
  if (!t) return null;
  const hits = SONGS.filter((s) => s.match.some((m) => t.includes(m)));
  if (!hits.length) return null;
  // Prefer artist agreement when several entries match.
  const a = normalize(artist);
  const artistHit = (s) => (a && normalize(s.artist).split(' ').some((w) => w.length > 2 && a.includes(w)) ? 1 : 0);
  hits.sort((x, y) => artistHit(y) - artistHit(x));
  // When we know the artist, require it to match (avoids covers, e.g. a
  // lullaby version of "Back in Black"). Live versions still match.
  if (a && !artistHit(hits[0])) return null;
  return hits[0];
}
