import type { PillarId } from "../pillars";
import { NO_META, type MetadataProvider } from "./metadata";
import { isObj, norm, safeImage, str, yearOf } from "./shared";

// Spotify Web API, contract checked against developer.spotify.com (search + client-credentials docs):
// POST https://accounts.spotify.com/api/token (Basic auth, grant_type=client_credentials) -> access_token, expires_in.
// GET /v1/search?q&type=album|audiobook&market&limit(1-10). Albums: name, images[], release_date. Audiobooks:
// name, description, authors[], images[]; available only in US, UK, CA, IE, NZ, AU (so market=AU (users are in Australia)).
// Albums carry no description. Spotify terms forbid feeding its content into ML/AI models.
const HOSTS = /(^|\.)(scdn\.co|spotifycdn\.com)$/;
const TYPE: Partial<Record<PillarId, { type: "album" | "audiobook" | "show"; key: "albums" | "audiobooks" | "shows" }>> = {
  music: { type: "album", key: "albums" },
  audiobooks: { type: "audiobook", key: "audiobooks" },
  podcasts: { type: "show", key: "shows" }, // shows: name, description, publisher, images[]; no release date
};

export function createSpotifyProvider(opts: { clientId: string; clientSecret: string; fetch?: typeof fetch; timeoutMs?: number }): MetadataProvider {
  const doFetch = opts.fetch ?? fetch;
  const timeout = opts.timeoutMs ?? 5000;
  let token: { v: string; exp: number } | null = null;

  async function getToken(): Promise<string | null> {
    if (token && token.exp > Date.now() + 30_000) return token.v;
    try {
      const res = await doFetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: { Authorization: `Basic ${Buffer.from(`${opts.clientId}:${opts.clientSecret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
        body: "grant_type=client_credentials",
        signal: AbortSignal.timeout(timeout),
      });
      const j: unknown = res.ok ? await res.json() : null;
      const v = isObj(j) ? str(j.access_token) : null;
      if (!v) return null;
      token = { v, exp: Date.now() + (isObj(j) && typeof j.expires_in === "number" ? j.expires_in : 3600) * 1000 };
      return v;
    } catch {
      return null;
    }
  }

  return {
    supports: (p) => p in TYPE,
    async lookup(pillar, title) {
      const t = TYPE[pillar];
      const tok = t && (await getToken());
      if (!t || !tok) return NO_META;
      try {
        const q = new URLSearchParams({ q: title.slice(0, 250), type: t.type, market: "AU", limit: "5" });
        const res = await doFetch(`https://api.spotify.com/v1/search?${q}`, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(timeout) });
        if (!res.ok) return NO_META;
        const j: unknown = await res.json();
        const box = isObj(j) && isObj(j[t.key]) ? (j[t.key] as Record<string, unknown>) : null;
        const rows = box && Array.isArray(box.items) ? box.items.filter(isObj) : [];
        const want = norm(title);
        const row = rows.find((r) => norm(str(r.name) ?? "") === want) ?? rows[0];
        if (!row) return NO_META;
        const imgs = Array.isArray(row.images) ? row.images.filter(isObj) : [];
        const img = imgs.find((i) => i.width === 300) ?? imgs[0];
        const authors = Array.isArray(row.authors) ? row.authors.filter(isObj).map((a) => str(a.name)).filter(Boolean) : [];
        const artists = Array.isArray(row.artists) ? row.artists.filter(isObj).map((a) => str(a.name)).filter(Boolean) : [];
        const by = (authors.length ? authors : artists.length ? artists : [str(row.publisher)].filter(Boolean)).join(", ");
        return {
          source: "spotify",
          poster: img ? safeImage(img.url, HOSTS) : null,
          summary: str(row.description) ?? (by ? `By ${by}.` : null),
          year: yearOf(row.release_date),
          rating: null,
        };
      } catch {
        return NO_META;
      }
    },
  };
}
