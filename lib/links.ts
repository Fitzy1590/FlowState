/** Rotten Tomatoes has no open API and scraping is not allowed, so link to RT's own search page for the name. */
export const rtSearchUrl = (name: string) => `https://www.rottentomatoes.com/search?search=${encodeURIComponent(name)}`;

export const spotifySearchUrl = (q: string) => `https://open.spotify.com/search/${encodeURIComponent(q)}`;

/** Music titles are "Artist - Album"; artist cards are the bare artist name. */
export function splitMusicTitle(id: string, title: string): { artist: string; album: string | null } {
  if (id.startsWith("itunes-artist-")) return { artist: title, album: null };
  const i = title.indexOf(" - ");
  return i > 0 ? { artist: title.slice(0, i), album: title.slice(i + 3) } : { artist: title, album: null };
}

/** Apple collection id from a live podcast item id, else null (sample titles). */
export const itunesPodcastId = (itemId: string) => /^itunes-podcasts-(\d+)$/.exec(itemId)?.[1] ?? null;
/** Pocket Casts' page for a show by Apple id. Link pattern used by podcast smart-link sites; not in Pocket Casts docs (UNVERIFIED). */
export const pocketCastsUrl = (itunesId: string) => `https://pca.st/itunes/${itunesId}`;
