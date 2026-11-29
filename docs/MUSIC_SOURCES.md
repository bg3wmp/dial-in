# Where the music comes from: free for you vs. free for a public app

Checked 2026-11-28. **Not legal advice.** Get a lawyer's review before the site is public, and again before charging money.

The app never stores audio. Every source below feeds audio into the browser, where it is analyzed and thrown away. Only numbers are kept (gain score, brightness, band levels, key), and only on your device.

## Summary

| Source | In the app? | For you now (personal use) | When the site is public | Running cost to you |
|---|---|---|---|---|
| **Search any song**: Apple iTunes Search API + 30-second previews | ✅ Built | **Free.** No account or API key. Verified: the search API and the preview files both send `Access-Control-Allow-Origin: *`, so the browser loads them directly. | **API is free, but the terms are restrictive.** Apple allows previews "only to promote store content". Analyzing them for the public needs a lawyer's OK, plus at minimum a store link next to each song. Plan B: switch this source off and rely on uploads. | $0 |
| **Upload a file you own** (MP3, M4A, WAV, FLAC, AIFF) | ✅ Built | **Free** (you paid for the file once). | **Free to offer. Lowest legal risk.** Audio stays on the user's device and only numbers are kept. | $0 |
| **Record a browser tab** (YouTube, Spotify Web, Apple Music Web, SoundCloud) | ✅ Built (Chrome/Edge on a computer) | **Free.** Uses whatever account you already have. | **Grey area.** Nothing is downloaded or saved, but streaming services' terms restrict copying their content. Lawyer review before launch; it may need to be personal-mode only. | $0 |
| **Listen through the mic** (any speaker: radio, TV, another phone) | ✅ Built | **Free.** | **Free to offer.** Same standing as a person listening to music in their room. Lower accuracy. | $0 |
| **Song library** (gear, tuning, effects facts) | ✅ Built (22 songs) | **Free.** | **Free.** Facts with links to the sources; no copied text. Grow it through your own research and user contributions. | $0 |
| **YouTube download** (yt-dlp etc.) | ❌ Not built | Breaks YouTube's Terms of Service. | **No.** YouTube's terms ban downloading without permission, and its developer policy bans isolating audio. The RIAA has gone after youtube-dl before. | n/a |
| **Spotify Web API** | ❌ Not usable | Audio features and previews have been closed to new apps since 27 Nov 2024. | **No.** Its developer policy says "Do not analyze the Spotify Content" and bans AI or model use. | n/a |
| **Deezer API** | ❌ Not used | Previews are non-commercial only. Also verified: its API does not allow direct browser access (no CORS header). | **No.** Non-commercial only, and bans AI use of its content. | n/a |
| **MusicBrainz** (song metadata) | Planned | Free. | **Free for commercial use.** Core data is CC0 (public domain). The safe source for song identity. | $0 |
| **Ultimate Guitar / Songsterr** (tabs, tunings) | ❌ | Reading for yourself is fine. | **No reuse.** UG's terms (updated 27 Nov 2026) ban scraping, AI training and commercial reuse; Songsterr needs written permission. | n/a |

## Where to get song files you own

- **iTunes Store purchases**: DRM-free AAC files (.m4a), roughly $1.29 per song. They work.
- **Amazon Music MP3 purchases, Bandcamp downloads, Qobuz or 7digital downloads**: work.
- **CD rips**: work.
- **Spotify / Apple Music / YouTube Music "downloads" for offline listening**: copy-protected and stay inside those apps. They **won't open**. Use **Record a browser tab** or **Search any song** instead.

## Accuracy by source (best to worst)

1. **Full-quality file you own.** You choose the exact section: intro, riff or solo.
2. **Tab recording.** Good quality; streaming compression slightly dulls the highs.
3. **Apple preview.** Good quality, but you get only the 30 seconds Apple picked (often the chorus).
4. **Mic.** The speaker and room color the sound, and phone or laptop speakers have little bass.

## Running costs when other people use it

With all analysis in the browser, as built now, the main cost is hosting a static site:

| Users | Static hosting | Analysis | Total |
|---|---|---|---|
| 1 (you) | $0 (runs on your Mac) | $0 (your browser) | **$0** |
| 100 | $0–20/mo (Cloudflare Pages or Vercel; Vercel's free tier is reportedly non-commercial only) | $0 | **$0–20/mo** |
| 10,000 | ~$20–50/mo | $0 | **~$20–50/mo** |

Optional later upgrades that do cost money:

- **Guitar isolation on a GPU worker** (Demucs on Modal): about $0.005–0.013 per song, cached per song (an estimate that still needs benchmarking).
- **Music.AI guitar stems API**: $0.07–0.10 per minute, about $0.40 per song. It gets expensive at scale, so use it only for prototyping.
- **Accounts and database** (Supabase Pro): $25/mo once you need sign-in.
- **Plain-language explanations from Claude Haiku**: about $0.0005 per result.

## Before going public (checklist)

- [ ] Lawyer review: Apple previews, tab capture, fair-use position, terms of service, privacy policy.
- [ ] Register a DMCA agent with the US Copyright Office ($6).
- [ ] Add a neutral age screen before accounts or mic features (the amended COPPA rule has required compliance since 22 Apr 2026).
- [ ] Keep "no audio stored" true, and say so in the privacy policy.

Sources: [Apple Search API](https://performance-partners.apple.com/search-api) · [YouTube ToS](https://www.youtube.com/static?template=terms) · [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies) · [Spotify developer policy](https://developer.spotify.com/policy/) · [Spotify Nov 2024 API changes](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api) · [Deezer terms](https://developers.deezer.com/termsofuse) · [MusicBrainz data license](https://musicbrainz.org/doc/About/Data_License) · [Ultimate Guitar ToS](https://www.ultimate-guitar.com/about/tos.htm) · [Songsterr terms](https://www.songsterr.com/a/wa/terms) · [DMCA agent FAQ](https://www.copyright.gov/dmca-directory/faq.html) · [Music.AI pricing](https://music.ai/pricing/) · [Modal pricing](https://modal.com/pricing). Full research: `~/reports/Guitar tone matching web app.md`.
