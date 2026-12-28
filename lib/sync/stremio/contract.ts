// Pure helpers for Stremio's account API (docs/spec/stremio.md, read from Stremio/stremio-core 2026-12-28).
export const STREMIO_API = "https://api.strem.io/api";
export const STREMIO_LINK = "https://link.stremio.com/api/v2";

export type StremioType = "movie" | "series";
export type StremioItem = {
  _id: string; name: string; type: string; poster: string | null; posterShape: "poster";
  removed: boolean; temp: boolean; _ctime: string; _mtime: string; state: Record<string, unknown>;
};

export const imdbId = (v: unknown): string | null => (typeof v === "string" && /^tt\d{6,10}$/.test(v) ? v : null);

/** `existing` is the account's copy. Null means it is already in the library, so nothing is written. */
export function libraryChange(i: { imdb: string; type: StremioType; title: string; poster?: string | null }, existing: StremioItem | null, now = new Date().toISOString()): StremioItem | null {
  if (existing) return existing.removed || existing.temp ? { ...existing, removed: false, temp: false, _mtime: now } : null; // keeps watch progress
  return {
    _id: i.imdb, name: i.title, type: i.type, poster: i.poster ?? null, posterShape: "poster",
    removed: false, temp: false, _ctime: now, _mtime: now,
    state: { lastWatched: null, timeWatched: 0, timeOffset: 0, overallTimeWatched: 0, timesWatched: 0, flaggedWatched: 0, duration: 0, video_id: null, watched: null, noNotif: false },
  };
}
