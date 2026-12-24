import type { PillarId } from "../pillars";
import { NO_META, type MediaMeta } from "./metadata";

// Contract checked against developer.themoviedb.org: Bearer read-access token, base https://api.themoviedb.org/3,
// image base URL and sizes come from GET /configuration, 429 on rate limit. Result field names
// (title/name, overview, poster_path, release_date/first_air_date, vote_average) are read defensively.
const API = "https://api.themoviedb.org/3";
const FALLBACK_IMAGES = { base: "https://image.tmdb.org/t/p/", sizes: ["w342"] };
const POSTER_SIZE = "w342";
const POSTER_PATH = /^\/[\w.-]+\.(jpg|jpeg|png|webp)$/i;

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
export type Credits = { directors: string[]; creators: string[]; cast: string[] };
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

export type TmdbRef = { kind: "movie" | "tv"; id: number };
export type UserReview = { author: string; rating: number | null; text: string; url: string | null };

/** "movie:123" or "tv:123", or null. */
export function parseRef(v: string | null | undefined): TmdbRef | null {
  const m = /^(movie|tv):(\d{1,9})$/.exec(v ?? "");
  return m && Number(m[2]) > 0 ? { kind: m[1] as TmdbRef["kind"], id: Number(m[2]) } : null;
}

export function pickBest(results: unknown[], title: string): Json | null {
  const rows = results.filter(isObj);
  const want = norm(title);
  return rows.find((r) => norm(str(r.title) ?? str(r.name) ?? "") === want) ?? rows[0] ?? null;
}

export function toMeta(row: Json, imageBase: string, size: string): MediaMeta {
  const path = str(row.poster_path);
  const wide = str(row.backdrop_path);
  const date = str(row.release_date) ?? str(row.first_air_date);
  const year = date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;
  const rating = num(row.vote_average);
  return {
    source: "tmdb",
    poster: path && POSTER_PATH.test(path) ? `${imageBase}${size}${path}` : null,
    ...(wide && POSTER_PATH.test(wide) ? { backdrop: `${imageBase}w1280${wide}` } : {}),
    summary: str(row.overview),
    year,
    rating: rating && rating > 0 ? Math.round(rating * 10) / 10 : null,
  };
}

export function createTmdbProvider(opts: { token: string; fetch?: typeof fetch; timeoutMs?: number }) {
  const doFetch = opts.fetch ?? fetch;
  const timeout = opts.timeoutMs ?? 5000;

  async function get(path: string, params: Record<string, string> = {}, retried = false): Promise<unknown | null> {
    const url = `${API}${path}?${new URLSearchParams(params)}`;
    try {
      const res = await doFetch(url, {
        headers: { Authorization: `Bearer ${opts.token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(timeout),
      });
      if (res.status === 429 && !retried) {
        const wait = Math.min(Number(res.headers.get("retry-after")) * 1000 || 1000, 2000);
        await new Promise((r) => setTimeout(r, wait));
        return get(path, params, true);
      }
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }

  let images: Promise<{ base: string; size: string }> | null = null;
  const imageConfig = () => (images ??= get("/configuration").then((j) => {
    const i = isObj(j) && isObj(j.images) ? j.images : null;
    const base = i ? str(i.secure_base_url) : null;
    const sizes = i && Array.isArray(i.poster_sizes) ? i.poster_sizes.filter((s): s is string => typeof s === "string") : [];
    if (!base || !base.startsWith("https://")) return { base: FALLBACK_IMAGES.base, size: POSTER_SIZE };
    return { base, size: sizes.includes(POSTER_SIZE) ? POSTER_SIZE : sizes.find((s) => s.startsWith("w")) ?? POSTER_SIZE };
  }));

  /** Known ref wins. Otherwise title search; documentaries can be a film or a series, so both are tried. */
  async function find(pillar: PillarId, title: string, ref: TmdbRef | null = null): Promise<TmdbRef | null> {
    if (ref) return ref;
    const kinds = pillar === "movies" ? (["movie"] as const) : pillar === "documentaries" ? (["movie", "tv"] as const) : (["tv"] as const);
    for (const kind of kinds) {
      const j = await get(`/search/${kind}`, { query: title, include_adult: "false", language: "en-US" });
      const row = isObj(j) && Array.isArray(j.results) ? pickBest(j.results, title) : null;
      const id = row ? num(row.id) : null;
      if (id !== null) return { kind, id };
    }
    return null;
  }

  return {
    supports: (p: PillarId) => p === "movies" || p === "shows" || p === "anime" || p === "documentaries",
    /** YouTube key of the best trailer, or null. Videos fields (key, site, type, official) unconfirmed by docs; verify live. */
    async trailerKey(pillar: PillarId, title: string, ref: TmdbRef | null = null): Promise<string | null> {
      if (!this.supports(pillar)) return null;
      const hit = await find(pillar, title, ref);
      if (!hit) return null;
      const { kind, id } = hit;
      const params = { language: "en-US", include_video_language: "en,null" };
      const pick = (v: unknown) => {
        const vids = isObj(v) && Array.isArray(v.results) ? v.results.filter(isObj) : [];
        const ok = vids.filter((x) => str(x.site) === "YouTube" && /^[\w-]{11}$/.test(str(x.key) ?? ""));
        const rank = (x: Json) => (str(x.type) === "Trailer" ? 2 : str(x.type) === "Teaser" ? 1 : 0) * 2 + (x.official === true ? 1 : 0);
        return ok.sort((a, b) => rank(b) - rank(a))[0];
      };
      // Shows often have no series-level trailer; fall back to season 1 videos (endpoint per TMDB docs; verify live).
      const best = pick(await get(`/${kind}/${id}/videos`, params)) ?? (kind === "tv" ? pick(await get(`/tv/${id}/season/1/videos`, params)) : undefined);
      return best ? str(best.key) : null;
    },
    /** Director (movies) or creators (shows) plus top-billed cast. Credits fields (cast[].name, crew[].job, created_by[].name) per TMDB docs; verify live. */
    async credits(pillar: PillarId, title: string): Promise<Credits | null> {
      if (!this.supports(pillar)) return null;
      const kind = pillar === "movies" ? "movie" : "tv";
      const j = await get(`/search/${kind}`, { query: title, include_adult: "false", language: "en-US" });
      const row = isObj(j) && Array.isArray(j.results) ? pickBest(j.results, title) : null;
      const id = row ? num(row.id) : null;
      if (id === null) return null;
      const [c, d] = await Promise.all([get(`/${kind}/${id}/credits`, { language: "en-US" }), kind === "tv" ? get(`/tv/${id}`, { language: "en-US" }) : null]);
      const names = (a: unknown, n: number) => (Array.isArray(a) ? a.filter(isObj).map((x) => str(x.name)).filter((x): x is string => !!x).slice(0, n) : []);
      const cast = isObj(c) ? names(c.cast, 8) : [];
      const crew = isObj(c) && Array.isArray(c.crew) ? c.crew.filter(isObj) : [];
      const directors = kind === "movie" ? names(crew.filter((x) => str(x.job) === "Director"), 3) : [];
      const creators = isObj(d) ? names(d.created_by, 4) : [];
      return { directors, creators, cast };
    },
    /** First 3 TMDB user reviews (not professional critics), in TMDB's order. */
    async reviews(pillar: PillarId, title: string, ref: TmdbRef | null = null): Promise<UserReview[]> {
      if (!this.supports(pillar)) return [];
      const hit = await find(pillar, title, ref);
      if (!hit) return [];
      const j = await get(`/${hit.kind}/${hit.id}/reviews`, { language: "en-US", page: "1" });
      const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
      return rows.flatMap((r) => {
        const author = str(r.author), text = str(r.content), url = str(r.url);
        const rating = isObj(r.author_details) ? num(r.author_details.rating) : null;
        return author && text ? [{ author, rating, text: text.slice(0, 2000), url: url?.startsWith("https://www.themoviedb.org/") ? url : null }] : [];
      }).slice(0, 3);
    },
    /** Meta for a Nuvio add: by known ref, else by title search. `kind` says film or series. */
    async detail(pillar: PillarId, title: string, ref: TmdbRef | null = null): Promise<(MediaMeta & { tmdbId: number; kind: TmdbRef["kind"] }) | null> {
      if (!this.supports(pillar)) return null;
      const hit = await find(pillar, title, ref);
      const row = hit ? await get(`/${hit.kind}/${hit.id}`, { language: "en-US" }) : null;
      if (!hit || !isObj(row)) return null;
      const img = await imageConfig();
      return { ...toMeta(row, img.base, img.size), tmdbId: hit.id, kind: hit.kind };
    },
    /** TMDB id plus display meta for a title, for Nuvio `tmdb:{id}` content ids. */
    async resolve(pillar: PillarId, title: string): Promise<(MediaMeta & { tmdbId: number }) | null> {
      if (!this.supports(pillar)) return null;
      const j = await get(pillar === "movies" ? "/search/movie" : "/search/tv", { query: title, include_adult: "false", language: "en-US" });
      const row = isObj(j) && Array.isArray(j.results) ? pickBest(j.results, title) : null;
      const id = row ? num(row.id) : null;
      if (!row || id === null) return null;
      const img = await imageConfig();
      return { ...toMeta(row, img.base, img.size), tmdbId: id };
    },
    async lookup(pillar: PillarId, title: string): Promise<MediaMeta> {
      if (!this.supports(pillar)) return NO_META;
      const j = await get(pillar === "movies" ? "/search/movie" : "/search/tv", { query: title, include_adult: "false", language: "en-US" });
      const row = isObj(j) && Array.isArray(j.results) ? pickBest(j.results, title) : null;
      if (!row) return NO_META;
      const img = await imageConfig();
      return toMeta(row, img.base, img.size);
    },
  };
}
