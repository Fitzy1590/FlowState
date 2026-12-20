import type { PillarId } from "../pillars";
import { NO_META, type MetadataProvider } from "./metadata";
import { getJson, isObj, norm, num, safeImage, str, yearOf } from "./shared";

// RAWG (rawg.io/apidocs): every request needs `key`; free tier is non-commercial, 20k req/month, and requires an
// active backlink to RAWG wherever its data shows. Field names below (results[].name/background_image/released/
// rating, GET /api/games/{id}.description_raw) are NOT confirmed by the public docs page I could read: verify with
// a live key. Everything is parsed defensively.
const HOSTS = /(^|\.)rawg\.io$/;

export function createRawgProvider(opts: { key: string; fetch?: typeof fetch; timeoutMs?: number }): MetadataProvider {
  const doFetch = opts.fetch ?? fetch;
  const timeout = opts.timeoutMs ?? 5000;
  return {
    supports: (p: PillarId) => p === "games",
    async lookup(pillar, title) {
      if (pillar !== "games") return NO_META;
      const q = new URLSearchParams({ key: opts.key, search: title, page_size: "5", search_precise: "true" });
      const j = await getJson(doFetch, `https://api.rawg.io/api/games?${q}`, timeout);
      const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
      const want = norm(title);
      const row = rows.find((r) => norm(str(r.name) ?? "") === want) ?? rows[0];
      if (!row) return NO_META;
      const id = num(row.id);
      const d = id !== null ? await getJson(doFetch, `https://api.rawg.io/api/games/${id}?${new URLSearchParams({ key: opts.key })}`, timeout) : null;
      const rating = num(row.rating);
      return {
        source: "rawg",
        poster: safeImage(row.background_image, HOSTS),
        summary: isObj(d) ? str(d.description_raw) : null,
        year: yearOf(row.released),
        rating: rating && rating > 0 ? Math.round(rating * 20) / 10 : null, // 0-5 -> 0-10
      };
    },
  };
}
