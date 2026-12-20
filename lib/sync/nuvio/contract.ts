// Pure helpers for Nuvio Server API v1.3 (SPEC.md section 13, verified 2026-12-20 against nuvio.tv/docs/server-api).
export const NUVIO_BASE = "https://api.nuvio.tv";
// Published in Nuvio's public docs for public clients; not a secret.
export const NUVIO_PUBLISHABLE_KEY = "sb_publishable_1Clq8rlTVACkdcZuqr6_AD__xUUC_EN";
export const PROFILE_ID = 1;

export type Tokens = { access: string; refresh: string };
export type NuvioType = "movie" | "series";
export type NuvioItem = {
  content_id: string; content_type: NuvioType; name?: string; poster?: string; description?: string;
  release_info?: string; imdb_rating?: number; genres?: string[]; added_at?: number; poster_shape?: string;
};
export type LibraryEvent = NuvioItem & { event_id: number; operation: "upsert" | "delete" };

export const headers = (access: string): Record<string, string> => ({
  Authorization: `Bearer ${access}`, apikey: NUVIO_PUBLISHABLE_KEY, "Content-Type": "application/json",
});

export const contentId = (tmdbId: number) => `tmdb:${tmdbId}`;
export const nuvioType = (pillar: string): NuvioType | null => (pillar === "movies" ? "movie" : pillar === "shows" ? "series" : null);

export function libraryItem(i: { tmdbId: number; pillar: string; title: string; poster?: string | null; summary?: string | null; year?: number | null; rating?: number | null }, now = Date.now()): NuvioItem | null {
  const t = nuvioType(i.pillar);
  if (!t || !Number.isInteger(i.tmdbId) || i.tmdbId <= 0) return null;
  const o: NuvioItem = { content_id: contentId(i.tmdbId), content_type: t, name: i.title, poster_shape: "POSTER", added_at: now };
  if (i.poster) o.poster = i.poster;
  if (i.summary) o.description = i.summary;
  if (i.year) o.release_info = String(i.year);
  if (i.rating) o.imdb_rating = i.rating; // TMDB vote_average, not IMDb; Nuvio only displays it. Omit if unwanted.
  return o;
}

export const pushItemsBody = (items: NuvioItem[], originClientId: string) =>
  ({ p_profile_id: PROFILE_ID, p_origin_client_id: originClientId, p_items: items.slice(0, 500) });
export const deltaBody = (since: number, limit = 500) => ({ p_profile_id: PROFILE_ID, p_since_event_id: since, p_limit: Math.min(Math.max(limit, 1), 1000) });

/** Apply events in ascending event_id order; later event for same (type,id) wins. Returns state and the cursor to store. */
export function applyEvents(state: Map<string, NuvioItem>, events: LibraryEvent[], cursor: number) {
  let max = cursor;
  for (const e of [...events].sort((a, b) => a.event_id - b.event_id)) {
    const k = `${e.content_type}:${e.content_id}`;
    if (e.operation === "delete") state.delete(k);
    else if (e.operation === "upsert") state.set(k, e);
    else continue;
    if (e.event_id > max) max = e.event_id;
  }
  return { state, cursor: max };
}

export function deepLink(tmdbId: number, type: NuvioType) {
  return `nuvio://tmdb/${type}/${encodeURIComponent(String(tmdbId))}`;
}

/** Accept the pasted `nuvio.supabase.session` JSON, or two plain tokens. Returns null if unusable. */
export function parseSession(access: unknown, refresh?: unknown): Tokens | null {
  const jwt = /^[\w-]+\.[\w-]+\.[\w-]+$/;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const a = text(access);
  if (a.startsWith("{")) {
    try {
      const j = JSON.parse(a) as Record<string, unknown>;
      const s = (j.currentSession ?? j.session ?? j) as Record<string, unknown>;
      return parseSession(s.access_token, s.refresh_token);
    } catch { return null; }
  }
  const r = text(refresh);
  return jwt.test(a) && r.length >= 6 && r.length <= 500 && !/\s/.test(r) ? { access: a, refresh: r } : null;
}

/** JWT `exp` in ms, or null. Used only to decide when to refresh; the server remains the authority. */
export function expiresAt(access: string): number | null {
  try {
    const p = JSON.parse(Buffer.from(access.split(".")[1], "base64url").toString()) as { exp?: unknown };
    return typeof p.exp === "number" ? p.exp * 1000 : null;
  } catch { return null; }
}
