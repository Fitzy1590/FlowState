/** Rotten Tomatoes has no open API and scraping is not allowed, so link to RT's own search page for the name. */
export const rtSearchUrl = (name: string) => `https://www.rottentomatoes.com/search?search=${encodeURIComponent(name)}`;

export const spotifySearchUrl = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`;

/** Music titles are "Artist - Album"; artist cards are the bare artist name. */
export function splitMusicTitle(id: string, title: string): { artist: string; album: string | null } {
  if (id.startsWith("itunes-artist-")) return { artist: title, album: null };
  const i = title.indexOf(" - ");
  return i > 0 ? { artist: title.slice(0, i), album: title.slice(i + 3) } : { artist: title, album: null };
}
