import type { PillarId } from "../pillars";
import { NO_META, type MetadataProvider } from "./metadata";
import { getJson, isObj, norm, safeImage, str, yearOf } from "./shared";

// Apple iTunes Search API (performance-partners.apple.com/search-api): GET https://itunes.apple.com/search
// with term, media, entity, limit; no key; ~20 calls/min; artworkUrl100 documented.
// releaseDate / description are NOT documented there: read defensively, null when absent.
const HOSTS = /(^|\.)mzstatic\.com$/;
const ENTITY: Partial<Record<PillarId, { media: string; entity: string; name: string }>> = {
  music: { media: "music", entity: "album", name: "collectionName" },
  audiobooks: { media: "audiobook", entity: "audiobook", name: "collectionName" },
  podcasts: { media: "podcast", entity: "podcast", name: "collectionName" },
};

export function createItunesProvider(opts: { fetch?: typeof fetch; timeoutMs?: number } = {}): MetadataProvider {
  const doFetch = opts.fetch ?? fetch;
  return {
    supports: (p) => p in ENTITY,
    async lookup(pillar, title) {
      const e = ENTITY[pillar];
      if (!e) return NO_META;
      const q = new URLSearchParams({ term: title, media: e.media, entity: e.entity, limit: "5", country: "AU" });
      const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, opts.timeoutMs ?? 5000);
      const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
      const want = norm(title);
      const row = rows.find((r) => norm(str(r[e.name]) ?? "") === want) ?? rows[0];
      if (!row) return NO_META;
      // Upscale the documented 100px artwork to 300px (same path, size token swapped).
      const art = safeImage(row.artworkUrl100, HOSTS)?.replace(/\/100x100([a-z-]*)\.(jpg|png)$/i, "/300x300$1.$2") ?? null;
      const by = str(row.artistName);
      return {
        source: "itunes",
        poster: art,
        summary: str(row.description) ?? (by ? `By ${by}.` : null),
        year: yearOf(row.releaseDate),
        rating: null,
      };
    },
  };
}
