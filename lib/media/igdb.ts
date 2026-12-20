import type { PillarId } from "../pillars";
import { NO_META, type MetadataProvider } from "./metadata";
import { isObj, norm, num, str } from "./shared";

// IGDB, contract checked against api-docs.igdb.com (partly): POST https://id.twitch.tv/oauth2/token with
// client_id, client_secret, grant_type=client_credentials -> access_token, expires_in; POST https://api.igdb.com/v4/games
// with headers Client-ID and `Authorization: Bearer <token>` and an Apicalypse body; 4 req/s, 429 over. Free for
// non-commercial use. NOT confirmed by the pages I could read: game field names (name, summary, first_release_date as
// unix seconds, total_rating 0-100, cover.image_id) and the image URL pattern below. Parsed defensively; verify live.
const IMAGE_ID = /^[a-z0-9]+$/i;

export function createIgdbProvider(opts: { clientId: string; clientSecret: string; fetch?: typeof fetch; timeoutMs?: number }): MetadataProvider {
  const doFetch = opts.fetch ?? fetch;
  const timeout = opts.timeoutMs ?? 5000;
  let token: { v: string; exp: number } | null = null;

  async function getToken(): Promise<string | null> {
    if (token && token.exp > Date.now() + 30_000) return token.v;
    try {
      const q = new URLSearchParams({ client_id: opts.clientId, client_secret: opts.clientSecret, grant_type: "client_credentials" });
      const res = await doFetch(`https://id.twitch.tv/oauth2/token?${q}`, { method: "POST", signal: AbortSignal.timeout(timeout) });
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
    supports: (p: PillarId) => p === "games",
    async lookup(pillar, title) {
      const tok = pillar === "games" ? await getToken() : null;
      if (!tok) return NO_META;
      try {
        const safe = title.replace(/["\\;]/g, " ").slice(0, 100);
        const res = await doFetch("https://api.igdb.com/v4/games", {
          method: "POST",
          headers: { "Client-ID": opts.clientId, Authorization: `Bearer ${tok}`, Accept: "application/json", "Content-Type": "text/plain" },
          body: `search "${safe}"; fields name,summary,first_release_date,total_rating,cover.image_id; limit 5;`,
          signal: AbortSignal.timeout(timeout),
        });
        const j: unknown = res.ok ? await res.json() : null;
        const rows = Array.isArray(j) ? j.filter(isObj) : [];
        const want = norm(title);
        const row = rows.find((r) => norm(str(r.name) ?? "") === want) ?? rows[0];
        if (!row) return NO_META;
        const imageId = isObj(row.cover) ? str(row.cover.image_id) : null;
        const ts = num(row.first_release_date);
        const rating = num(row.total_rating);
        return {
          source: "igdb",
          poster: imageId && IMAGE_ID.test(imageId) ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg` : null,
          summary: str(row.summary),
          year: ts ? new Date(ts * 1000).getUTCFullYear() : null,
          rating: rating && rating > 0 ? Math.round(rating) / 10 : null, // 0-100 -> 0-10
        };
      } catch {
        return NO_META;
      }
    },
  };
}
