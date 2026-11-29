# Dial It In: your guitar, their tone

Pick a song you love. Dial It In tells you exactly what to set on **your** guitar and amp to get close to it: pickup switch, guitar volume and tone knobs, Drive and every amp knob, tuning, strings and setup. Then it listens to you play and tells you the next knob to turn.

The first version is built for one rig: a **Glarry GST Series HSS** guitar and a **Glarry 20W (GA-20)** practice amp.

## Live site (iPhone)

**https://bg3wmp.github.io/dial-in/**, hosted free on GitHub Pages over HTTPS, so the mic, Listen and Tuner work on iPhone. In Safari: Share → **Add to Home Screen** to get an app icon.

The site isn't listed by search engines (`noindex` and `robots.txt`), but anyone with the link can open it, and the code is public on GitHub.

To publish changes:

```bash
~/dial-in/deploy.sh "what changed"
```

## Run it locally

```bash
python3 ~/dial-in/server.py
```

Then open **http://localhost:8765** in Chrome, Edge or Safari. No installs: it uses only Python (built into macOS) and plain JavaScript.

**On your iPhone, same Wi-Fi.** Browsers only allow the microphone on `localhost` or HTTPS, so the mic features need the site to be hosted (see Roadmap). Search, file analysis and settings work over plain Wi-Fi: start it with `HOST=0.0.0.0 python3 ~/dial-in/server.py` and open `http://<your-mac-ip>:8765` on the phone.

## First time
1. **My rig → Rig check** (5 minutes). Confirms the details store listings disagree on: Middle knob, which tone knob controls which pickup, numbered knobs, tremolo, strings.
2. **Song.** Search any song, use a file you own, record a browser tab, listen through the mic, or pick from the library.
3. Drag across the waveform to choose the guitar part, then press **Analyze this section**.
4. **Settings.** Dial everything in, guitar first, then amp.
5. **Listen.** Put the phone about 1 ft from the amp, play the same part, and follow the one suggestion shown.
6. **Tuner.** Supports Eb, Drop D, D standard, open A and G, and a cents offset for recordings that aren't at A440.

## What's in here

| Path | What it does |
|---|---|
| `index.html`, `css/app.css` | The interface (installable on a phone home screen) |
| `js/main.js` | Wires the screens together |
| `js/sources/itunes.js` | Free song search and 30-second previews (Apple iTunes Search API) |
| `js/sources/capture.js` | Records a browser tab or the mic, in memory only |
| `js/audio/analyze.js`, `features.js`, `pitch.js`, `fft.js` | In-browser analysis: gain, brightness, band shape, key, pitch offset, stereo width; tuner pitch detection |
| `js/engine/calibration.js` | Gain-score weights, calibrated on 18 reference songs |
| `js/engine/archetypes.js` | Tone archetypes and their starting settings for the GA-20 |
| `js/engine/recommend.js` | The rules engine that turns measurements, library facts and your rig check into settings |
| `js/data/rig.js` | Your rig and the rig-check questions |
| `js/data/songs.js` | Song library: 22 songs with tuning, effects, original gear and sources |
| `js/listen.js`, `js/tuner.js` | Live compare and the tuner |
| `tests/calibrate.html` | Re-runs the calibration on reference previews (open it while the server runs) |
| `docs/MUSIC_SOURCES.md` | **What's free for you vs. free when public, legal notes, running costs** |
| `docs/COMPETITORS.md` | **Similar apps and how this one is different** |
| `docs/TONE_RULES.md`, `docs/RIG_NOTES.md` | How the numbers are worked out; what is known about the rig |

## Honest limits
- A finished recording has drums, bass and vocals, so the app measures broad classes (clean, crunch, high gain; bright or dark; scooped or mid-forward), not exact knob numbers. Settings are **starting points**.
- Audio can't reliably tell tuning, so the song library is the authority. Unlisted songs get a hint.
- The GA-20 has no reverb or delay. The app tells you when a song needs those.

## Roadmap
1. **Rig fingerprint:** record your amp at known settings so the translator learns how your GA-20 actually sounds.
2. **Host it** (Cloudflare Pages or Vercel, free to about $20/mo) so it works on your phone with the mic, over HTTPS.
3. **Guitar isolation** (Demucs) for cleaner measurements.
4. **More rigs** (popular beginner packs and practice amps), accounts, and community-verified settings.
5. Lawyer review, DMCA agent and age screen before opening it to the public (see `docs/MUSIC_SOURCES.md`).
