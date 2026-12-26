import { isObj, norm, str } from "./shared";
import { spotifySearchUrl } from "../links";

// Spotify Web API search (type=artist,album; market=AU), client-credentials token. Returns external_urls.spotify per hit.
export type SpotifyLinks = { artist: string; album: string | null };

const OPEN = /^https:\/\/open\.spotify\.com\//;
let token: { v: string; exp: number } | null = null;

export async function getToken(id: string, secret: string, doFetch: typeof fetch): Promise<string | null> {
  if (token && token.exp > Date.now() + 30_000) return token.v;
  try {
    const res = await doFetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: "grant_type=client_credentials",
      signal: AbortSignal.timeout(5000),
    });
    const j: unknown = res.ok ? await res.json() : null;
    const v = isObj(j) ? str(j.access_token) : null;
    if (!v) return null;
    token = { v, exp: Date.now() + (isObj(j) && typeof j.expires_in === "number" ? j.expires_in : 3600) * 1000 };
    return v;
  } catch { return null; }
}

const items = (j: unknown, k: string) => (isObj(j) && isObj(j[k]) && Array.isArray((j[k] as Record<string, unknown>).items) ? ((j[k] as Record<string, unknown>).items as unknown[]).filter(isObj) : []);
const url = (r: Record<string, unknown> | undefined) => (r && isObj(r.external_urls) ? str(r.external_urls.spotify) : null);

/** Exact URLs when the name matches a search hit; Spotify search URLs otherwise (no key, API error, no match). */
export async function resolveSpotifyLinks(artist: string, album: string | null, env: { id?: string; secret?: string }, doFetch: typeof fetch = fetch): Promise<SpotifyLinks> {
  const out: SpotifyLinks = { artist: spotifySearchUrl(artist), album: album ? spotifySearchUrl(`${artist} ${album}`) : null };
  const tok = env.id && env.secret ? await getToken(env.id, env.secret, doFetch) : null;
  if (!tok) return out;
  const get = async (q: string, type: string) => {
    try {
      const res = await doFetch(`https://api.spotify.com/v1/search?${new URLSearchParams({ q, type, market: "AU", limit: "5" })}`, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(5000) });
      return res.ok ? ((await res.json()) as unknown) : null;
    } catch { return null; }
  };
  const [a, b] = await Promise.all([get(artist.slice(0, 200), "artist"), album ? get(`album:${album} artist:${artist}`.slice(0, 250), "album") : null]);
  const ar = items(a, "artists");
  const hit = ar.find((r) => norm(str(r.name) ?? "") === norm(artist));
  const au = url(hit);
  if (au && OPEN.test(au)) out.artist = au;
  if (album) {
    const al = items(b, "albums");
    const m = al.find((r) => norm(str(r.name) ?? "") === norm(album)) ?? al[0];
    const u = url(m);
    if (u && OPEN.test(u)) out.album = u;
  }
  return out;
}
