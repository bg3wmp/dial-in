// Song search through Apple's free iTunes Search API (no account or key).
// Docs: https://performance-partners.apple.com/search-api
// Both the search endpoint and the 30-second preview files send
// "Access-Control-Allow-Origin: *", so the browser can load them directly.
//
// Terms note: Apple allows previews to promote the music. Analyzing them is fine
// for your own personal use; before opening the site to the public, have a
// lawyer review this feature (see docs/MUSIC_SOURCES.md).

const ENDPOINT = 'https://itunes.apple.com/search';

export async function searchSongs(term, limit = 12) {
  const url = `${ENDPOINT}?${new URLSearchParams({ term, media: 'music', entity: 'song', limit: String(limit) })}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Song search failed (${res.status}).`);
  const data = await res.json();
  return (data.results || [])
    .filter((r) => r.previewUrl)
    .map((r) => ({
      id: String(r.trackId),
      title: r.trackName,
      artist: r.artistName,
      album: r.collectionName,
      year: r.releaseDate ? r.releaseDate.slice(0, 4) : '',
      genre: r.primaryGenreName,
      durationSec: Math.round((r.trackTimeMillis || 0) / 1000),
      artwork: (r.artworkUrl100 || '').replace('100x100bb', '200x200bb'),
      previewUrl: r.previewUrl,
      storeUrl: r.trackViewUrl,
    }));
}

export async function fetchPreview(previewUrl) {
  const res = await fetch(previewUrl);
  if (!res.ok) throw new Error(`Could not load the preview (${res.status}).`);
  return res.arrayBuffer();
}
