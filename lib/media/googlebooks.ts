import type { PillarId } from "../pillars";
import { NO_META, type MetadataProvider } from "./metadata";
import { getJson, isObj, norm, num, safeImage, str, yearOf } from "./shared";

// Google Books API v1 (developers.google.com/books/docs/v1/using): GET /books/v1/volumes?q=intitle:...&maxResults=N.
// The doc says public-data requests should carry a key, so GOOGLE_BOOKS_KEY is passed when set; without it the
// call is tried anyway and quota errors just return "none". items[].volumeInfo.{title,description,publishedDate,
// averageRating,imageLinks.thumbnail} are documented on the single-volume example; list items assumed the same.
const HOSTS = /(^|\.)(books\.google\.com|googleusercontent\.com|gstatic\.com)$/;

export function createGoogleBooksProvider(opts: { key?: string; fetch?: typeof fetch; timeoutMs?: number } = {}): MetadataProvider {
  const doFetch = opts.fetch ?? fetch;
  return {
    supports: (p: PillarId) => p === "books",
    async lookup(pillar, title) {
      if (pillar !== "books") return NO_META;
      const q = new URLSearchParams({ q: `intitle:${title}`, maxResults: "5", printType: "books", langRestrict: "en" });
      if (opts.key) q.set("key", opts.key);
      const j = await getJson(doFetch, `https://www.googleapis.com/books/v1/volumes?${q}`, opts.timeoutMs ?? 5000);
      const infos = isObj(j) && Array.isArray(j.items) ? j.items.filter(isObj).map((i) => i.volumeInfo).filter(isObj) : [];
      const want = norm(title);
      const v = infos.find((i) => norm(str(i.title) ?? "") === want) ?? infos[0];
      if (!v) return NO_META;
      const links = isObj(v.imageLinks) ? v.imageLinks : {};
      const rating = num(v.averageRating);
      return {
        source: "googlebooks",
        poster: safeImage(links.thumbnail ?? links.smallThumbnail, HOSTS),
        summary: str(v.description),
        year: yearOf(v.publishedDate),
        rating: rating ? Math.round(rating * 20) / 10 : null, // 0-5 stars -> 0-10
      };
    },
  };
}
