# How the settings are worked out

The code decides every number (`js/engine/recommend.js`). No AI model writes the settings, so the app cannot invent a knob your rig doesn't have.

## 1. Measure the section (in the browser)
`js/audio/analyze.js` takes 8192-point FFT frames over your selected section and measures:

- **Gain score (0-1).** A blend of three signals:
  - *peakiness*: whether energy sits on clear harmonics or is smeared out;
  - *sustain*: whether the upper mids stay loud;
  - *spectral flatness*.

  These were calibrated on 18 reference previews (`tests/calibrate.html`; notes in `js/engine/calibration.js`). Classes: clean < 0.2, edge < 0.4, crunch < 0.65, heavy crunch < 0.82, high gain above that.
- **Brightness:** the spectral centroid inside 150-6000 Hz, where guitar dominates a mix.
- **Band shape** in dB relative to the 150-6000 Hz total: low mids, mids, upper mids, presence. **Mid scoop** = mids minus the average of the low and upper mids. Both are compared with the average of the reference set.
- **Key** (Krumhansl-Schmuckler) and **pitch offset** from A440 (circular mean of spectral peaks).
- **Stereo width** (side vs. mid energy), a hint for doubled guitars or ambience.

## 2. Pick an archetype
The song library's documented archetype wins, unless your section measures two or more classes away from it. Then the app says you probably picked an intro or quiet part and follows the audio. With no library entry, the audio decides. The archetype starting points use the Mojotone genre ranges (rock gain 5-7, blues 2-5, metal 8-10, funk 2-4) and Fender / Seymour Duncan pickup-position guidance. They keep small-amp gain lower than famous cranked-Marshall settings, because those settings describe power-tube distortion at stage volume.

## 3. Nudge with the measurements
- **Gain:** ±1 within the class, or ±1 when the audio measures one class away. Automatic nudges never go above 8 (GA-20 fizz).
- **Bass:** ±1-2 from the low-mid level.
- **Middle:** ± from the mid scoop.
- **Treble:** ± from brightness.
- **No Middle knob:** more mids = Bass -1 and Treble -1; scooped = Bass +1 and Treble +1.
- **Bridge with no tone control:** darkening moves to the amp Treble.

## 4. Physical side
- **Tuning:** library first. Otherwise a flat key (Eb, Ab, Db, Bb, Gb) triggers a "try Eb tuning" hint. A pitch offset of ±15 cents or more triggers a tuner-offset hint.
- **Strings, pickup height, playability check, tremolo decking:** each labelled beginner, intermediate or tech.
- **Effects:** from the library (essential / part of the sound / optional), plus a stereo-width hint when there is no library entry.

## 5. Listen & compare
The same features are computed live from the mic (`js/listen.js`) and compared with the target in this order: gain, then brightness, then mids, then bass. One suggestion is shown at a time, and it must hold for 1.5 s before it changes.

## Known limits
- Full mixes include vocals, drums and bass, so the gain class is broad and Gain confidence is never "high". Seven Nation Army's fuzz scored only as crunch.
- Audio cannot reliably tell tuning. A song in Eb could be in standard tuning played a half step lower, so the library is the authority.
- Key estimates can be off for rock songs in Mixolydian mode (Back in Black reads as B minor), so the app labels them as estimates.

Sources: [Mojotone genre settings](https://www.mojotone.com/blog/amp-settings-for-different-musical-styles) · [Fender presence control](https://www.fender.com/articles/parts-and-accessories/be-in-the-moment-the-presence-control-explained) · [Sweetwater preamp vs power-amp distortion](https://www.sweetwater.com/insync/what-are-the-differences-between-preamp-and-power-amp-distortion/) · [Guitar World on gain mistakes](https://www.guitarworld.com/gear/amps/how-to-dial-in-any-guitar-amp) · [Seymour Duncan woman tone](https://www.seymourduncan.com/blog/latest-updates/what-is-the-woman-tone) · full notes in `~/research_notes/Guitar tone matching web app/tone_translation_knowledge.md`.
