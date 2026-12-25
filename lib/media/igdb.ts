import type { PillarId } from "../pillars";
import { NO_META, type MediaMeta } from "./metadata";
import { isObj, norm, num, str } from "./shared";

// IGDB, contract checked against api-docs.igdb.com (partly): POST https://id.twitch.tv/oauth2/token with
// client_id, client_secret, grant_type=client_credentials -> access_token, expires_in; POST https://api.igdb.com/v4/games
// with headers Client-ID and `Authorization: Bearer <token>` and an Apicalypse body; 4 req/s, 429 over. Free for
// non-commercial use. NOT confirmed by the pages I could read: game field names (name, summary, first_release_date as
// unix seconds, total_rating 0-100, cover.image_id) and the image URL pattern below. Parsed defensively; verify live.
const IMAGE_ID = /^[a-z0-9]+$/i;

type IgdbOpts = { clientId: string; clientSecret: string; fetch?: typeof fetch; timeoutMs?: number };

/** Games for the carousels and swipe deck. Apicalypse `where`/`sort` syntax is taken from the docs examples. */
const IGDB_GENRE_TAGS: Record<string, string[]> = {
  "role-playing (rpg)": ["fantasy", "drama"], shooter: ["action"], platform: ["action"], "hack and slash/beat 'em up": ["action"],
  adventure: ["fantasy"], puzzle: ["mind"], strategy: ["mind"], simulator: ["feelgood"], "visual novel": ["drama"],
  indie: ["quirky"], racing: ["action"], fighting: ["action"], sport: ["action"], "turn-based strategy (tbs)": ["mind"],
  "real time strategy (rts)": ["mind"], arcade: ["action"], music: ["pop"], tactical: ["mind"], "point-and-click": ["quirky"],
};

export async function igdbSection(opts: IgdbOpts, section: "Trending" | "Popular" | "Best", page = 1): Promise<import("../mockCatalog").MockItem[]> {
  const p = createIgdbProvider(opts) as ReturnType<typeof createIgdbProvider> & { list: (s: "Trending" | "Popular" | "Best", page?: number) => Promise<import("../mockCatalog").MockItem[]> };
  return p.list(section, page);
}

function toGame(r: Record<string, unknown>): import("../mockCatalog").MockItem[] {
  const id = num(r.id), name = str(r.name);
  if (id === null || !name) return [];
  const tags = new Set<string>();
  if (Array.isArray(r.genres)) for (const g of r.genres) if (isObj(g)) for (const t of IGDB_GENRE_TAGS[(str(g.name) ?? "").toLowerCase()] ?? []) tags.add(t);
  const imageId = isObj(r.cover) ? str(r.cover.image_id) : null;
  const ts = num(r.first_release_date), rating = num(r.total_rating);
  return [{ id: `igdb-games-${id}`, pillar: "games", title: name, tags: [...tags], meta: {
    source: "igdb",
    poster: imageId && IMAGE_ID.test(imageId) ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${imageId}.jpg` : null,
    summary: str(r.summary),
    year: ts ? new Date(ts * 1000).getUTCFullYear() : null,
    rating: rating && rating > 0 ? Math.round(rating) / 10 : null,
  } }];
}

export function createIgdbProvider(opts: IgdbOpts) {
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

  const now = () => Math.floor(Date.now() / 1000);
  const QUERY: Record<"Trending" | "Popular" | "Best", () => string> = {
    Trending: () => `where first_release_date > ${now() - 365 * 86400} & first_release_date < ${now()} & total_rating_count > 20 & cover != null; sort total_rating_count desc;`,
    Popular: () => "where total_rating_count > 50 & cover != null; sort total_rating_count desc;",
    Best: () => "where total_rating_count > 200 & cover != null; sort total_rating desc;",
  };

  return {
    supports: (p: PillarId) => p === "games",
    /** Popular games IGDB lists under `similar_games` for one game. UNVERIFIED live. */
    async similar(gameId: number): Promise<import("../mockCatalog").MockItem[]> {
      const tok = await getToken();
      if (!tok) return [];
      try {
        const fields = ["name", "summary", "first_release_date", "total_rating", "total_rating_count", "cover.image_id", "genres.name"].map((f) => `similar_games.${f}`).join(",");
        const res = await doFetch("https://api.igdb.com/v4/games", {
          method: "POST",
          headers: { "Client-ID": opts.clientId, Authorization: `Bearer ${tok}`, Accept: "application/json", "Content-Type": "text/plain" },
          body: `fields ${fields}; where id = ${Math.trunc(gameId)};`,
          signal: AbortSignal.timeout(timeout),
        });
        const j: unknown = res.ok ? await res.json() : null;
        const row = Array.isArray(j) && isObj(j[0]) ? j[0] : null;
        const rows = row && Array.isArray(row.similar_games) ? row.similar_games.filter(isObj) : [];
        return rows.filter((r) => (num(r.total_rating_count) ?? 0) >= 50).flatMap(toGame);
      } catch {
        return [];
      }
    },
    async list(section: "Trending" | "Popular" | "Best", page = 1): Promise<import("../mockCatalog").MockItem[]> {
      const tok = await getToken();
      if (!tok) return [];
      try {
        const res = await doFetch("https://api.igdb.com/v4/games", {
          method: "POST",
          headers: { "Client-ID": opts.clientId, Authorization: `Bearer ${tok}`, Accept: "application/json", "Content-Type": "text/plain" },
          body: `fields name,summary,first_release_date,total_rating,cover.image_id,genres.name; ${QUERY[section]()} limit 20; offset ${(page - 1) * 20};`,
          signal: AbortSignal.timeout(timeout),
        });
        const j: unknown = res.ok ? await res.json() : null;
        return (Array.isArray(j) ? j.filter(isObj) : []).flatMap(toGame);
      } catch {
        return [];
      }
    },
    /** IGDB critic average (`aggregated_rating`, 0-100) for a title, or null. Field name per IGDB docs convention; unverified live. */
    async criticScore(title: string): Promise<number | null> {
      const tok = await getToken();
      if (!tok) return null;
      try {
        const safe = title.replace(/["\\;]/g, " ").slice(0, 100);
        const res = await doFetch("https://api.igdb.com/v4/games", {
          method: "POST",
          headers: { "Client-ID": opts.clientId, Authorization: `Bearer ${tok}`, Accept: "application/json", "Content-Type": "text/plain" },
          body: `search "${safe}"; fields name,aggregated_rating; limit 5;`,
          signal: AbortSignal.timeout(timeout),
        });
        const j: unknown = res.ok ? await res.json() : null;
        const rows = Array.isArray(j) ? j.filter(isObj) : [];
        const want = norm(title);
        const row = rows.find((r) => norm(str(r.name) ?? "") === want) ?? rows[0];
        const v = row ? num(row.aggregated_rating) : null;
        return v && v > 0 ? Math.round(v) : null;
      } catch {
        return null;
      }
    },
    /** YouTube video id of the first game video (IGDB `videos.video_id`), or null. Field names unverified live. */
    async videoId(title: string): Promise<string | null> {
      const tok = await getToken();
      if (!tok) return null;
      try {
        const safe = title.replace(/["\\;]/g, " ").slice(0, 100);
        const res = await doFetch("https://api.igdb.com/v4/games", {
          method: "POST",
          headers: { "Client-ID": opts.clientId, Authorization: `Bearer ${tok}`, Accept: "application/json", "Content-Type": "text/plain" },
          body: `search "${safe}"; fields name,videos.video_id; limit 5;`,
          signal: AbortSignal.timeout(timeout),
        });
        const j: unknown = res.ok ? await res.json() : null;
        const rows = Array.isArray(j) ? j.filter(isObj) : [];
        const want = norm(title);
        const row = rows.find((r) => norm(str(r.name) ?? "") === want) ?? rows[0];
        const vids = row && Array.isArray(row.videos) ? row.videos.filter(isObj) : [];
        const id = vids.map((v) => str(v.video_id)).find((v) => v && /^[\w-]{11}$/.test(v));
        return id ?? null;
      } catch {
        return null;
      }
    },
    async lookup(pillar: PillarId, title: string): Promise<MediaMeta> {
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
