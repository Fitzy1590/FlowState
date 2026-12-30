import type { ItemMeta, MockItem } from "../mockCatalog";
import { getJson, isObj, num, str, yearOf } from "./shared";
import { hasRtScore, primeRtScores } from "./rtGate";
import { englishOriginal } from "./language";

export type SectionName = "Trending" | "Popular" | "Best";

// TMDB list endpoints. The reference pages for these exist (trending movies page read in full; the others only
// as sidebar entries), so paths follow the documented /3/{trending|movie|tv}/... scheme and results are parsed
// defensively. genre_ids on list results is assumed, and tags are empty when it is absent.
const API = "https://api.themoviedb.org/3";
// Anime: TV discover, animation genre (16), Japanese origin. Vote and popularity floors keep niche titles out.
const TMDB_PATH: Record<"movies" | "shows" | "anime" | "documentaries", Record<SectionName, string>> = {
  movies: { Trending: "/trending/movie/week", Popular: "/movie/popular", Best: "/movie/top_rated" },
  shows: { Trending: "/trending/tv/week", Popular: "/tv/popular", Best: "/tv/top_rated" },
  anime: { Trending: "/discover/tv", Popular: "/discover/tv", Best: "/discover/tv" },
  documentaries: { Trending: "/discover/movie", Popular: "/discover/movie", Best: "/discover/movie" },
};
// Documentaries: films with the Documentary genre (99). Popularity and vote floors keep niche titles out.
const DOC_PARAMS: Record<SectionName, Record<string, string>> = {
  Trending: { with_genres: "99", "vote_count.gte": "100", "popularity.gte": "15", sort_by: "popularity.desc" },
  Popular: { with_genres: "99", "vote_count.gte": "100", sort_by: "vote_count.desc" },
  Best: { with_genres: "99", "vote_count.gte": "300", sort_by: "vote_average.desc" },
};
const ANIME_PARAMS: Record<SectionName, Record<string, string>> = {
  Trending: { with_genres: "16", with_origin_country: "JP", "vote_count.gte": "100", "popularity.gte": "15", sort_by: "popularity.desc" },
  Popular: { with_genres: "16", with_origin_country: "JP", "vote_count.gte": "100", sort_by: "vote_count.desc" },
  Best: { with_genres: "16", with_origin_country: "JP", "vote_count.gte": "300", sort_by: "vote_average.desc" },
};
const GENRE_PATH = { movies: "/genre/movie/list", shows: "/genre/tv/list", anime: "/genre/tv/list", documentaries: "/genre/movie/list" } as const;
const POSTER = /^\/[\w.-]+\.(jpg|jpeg|png|webp)$/i;
/** Wide art for full-screen layouts. TMDB lists carry `backdrop_path`; absent or odd values add nothing. */
const wideArt = (v: unknown) => { const p = str(v); return p && POSTER.test(p) ? { backdrop: `https://image.tmdb.org/t/p/w1280${p}` } : {}; };
const MIN_VOTES = 100;
const ASIAN_ORIGIN = new Set(["JP", "KR", "CN", "TW", "HK", "TH", "PH", "VN", "ID", "MY", "SG"]);

/** TMDB genre names to the shared tag vocabulary the taste engine already uses. */
const GENRE_TAGS: Record<string, string[]> = {
  action: ["action"], adventure: ["action"], animation: ["animation"], comedy: ["comedy"], crime: ["crime"],
  documentary: ["history"], drama: ["drama"], family: ["family"], fantasy: ["fantasy"], history: ["history"],
  horror: ["horror"], mystery: ["thriller"], romance: ["romance"], "science fiction": ["scifi"], thriller: ["thriller"],
  war: ["history"], western: ["classic"], kids: ["family"], "action & adventure": ["action"], "sci-fi & fantasy": ["scifi", "fantasy"],
  "war & politics": ["history", "drama"], soap: ["drama"],
};

async function tmdbGet(token: string, path: string, params: Record<string, string> = {}) {
  return getJson(fetch, `${API}${path}?${new URLSearchParams({ language: "en-US", ...params })}`, 6000, { Authorization: `Bearer ${token}` });
}

type Source = { path: string; tv: boolean; genrePath: string };

/** Documentaries come from two discover lists: films and series, both with genre 99. Other pillars use one list. */
function sourcesFor(pillar: "movies" | "shows" | "anime" | "documentaries", section: SectionName): Source[] {
  if (pillar === "documentaries") return [
    { path: "/discover/movie", tv: false, genrePath: GENRE_PATH.movies },
    { path: "/discover/tv", tv: true, genrePath: GENRE_PATH.shows },
  ];
  return [{ path: TMDB_PATH[pillar][section], tv: pillar !== "movies", genrePath: GENRE_PATH[pillar] }];
}

// The English and popularity filters drop most of a TV list page, so one TV Shows page reads four TMDB pages.
const SHOW_PAGES = 4;

export async function tmdbSection(token: string, pillar: "movies" | "shows" | "anime" | "documentaries", section: SectionName, page = 1, like?: { id: number; tv: boolean }): Promise<MockItem[]> {
  const extra = like ? {} : pillar === "anime" ? ANIME_PARAMS[section] : pillar === "documentaries" ? DOC_PARAMS[section] : {};
  const today = new Date().toISOString().slice(0, 10);
  const perSource = await Promise.all((like ? [{ path: `/${like.tv ? "tv" : "movie"}/${like.id}/recommendations`, tv: like.tv, genrePath: like.tv ? GENRE_PATH.shows : GENRE_PATH.movies }] : sourcesFor(pillar, section)).map(async (src) => {
    const wide = pillar === "shows" && !like;
    const pages = wide ? Array.from({ length: SHOW_PAGES }, (_, k) => (page - 1) * SHOW_PAGES + k + 1) : [page];
    const [genres, ...lists] = await Promise.all([tmdbGet(token, src.genrePath), ...pages.map((n) => tmdbGet(token, src.path, { ...extra, page: String(n) }))]);
    const names = new Map<number, string>();
    if (isObj(genres) && Array.isArray(genres.genres)) for (const g of genres.genres) if (isObj(g) && num(g.id) !== null && str(g.name)) names.set(g.id as number, (g.name as string).toLowerCase());
    const seen = new Set<unknown>(); // a title can move between pages while they are read
    const rows = lists.flatMap((list) => (isObj(list) && Array.isArray(list.results) ? list.results.filter(isObj) : [])).filter((r) => !seen.has(r.id) && !!seen.add(r.id));
    const out: { item: MockItem; kind: "movies" | "shows"; date: string | null }[] = [];
    for (const r of rows) {
      const id = num(r.id), title = str(r.title) ?? str(r.name);
      if (id === null || !title) continue;
      // Popular titles only: niche entries with few votes produce the 0% matches.
      const votes = num(r.vote_count);
      if (votes !== null && votes < MIN_VOTES) continue;
      if (!englishOriginal(pillar, r.original_language)) continue; // English-only rule
      // Recommendations ignore the discover filters, so the Anime and Documentaries genres are checked here.
      if (like && (pillar === "anime" || pillar === "documentaries") && !(Array.isArray(r.genre_ids) && r.genre_ids.includes(pillar === "anime" ? 16 : 99))) continue;
      // Anime films live in the Anime tab only (animation genre plus Japanese original language).
      if (pillar === "movies" && r.original_language === "ja" && Array.isArray(r.genre_ids) && r.genre_ids.includes(16)) continue;
      // TV: East and Southeast Asian productions (anime, K-drama, etc.) are kept out of TV Shows.
      if (pillar === "shows" && Array.isArray(r.origin_country) && r.origin_country.some((c) => typeof c === "string" && ASIAN_ORIGIN.has(c))) continue;
      const tags = new Set<string>();
      if (Array.isArray(r.genre_ids)) for (const gid of r.genre_ids) for (const t of GENRE_TAGS[names.get(gid as number) ?? ""] ?? []) tags.add(t);
      const path = str(r.poster_path);
      const rating = num(r.vote_average);
      const meta: ItemMeta = {
        source: "tmdb",
        poster: path && POSTER.test(path) ? `https://image.tmdb.org/t/p/w342${path}` : null, ...wideArt(r.backdrop_path),
        summary: str(r.overview),
        year: yearOf(r.release_date) ?? yearOf(r.first_air_date),
        rating: rating && rating > 0 ? Math.round(rating * 10) / 10 : null,
        lang: str(r.original_language) ?? undefined,
      };
      const docSeries = pillar === "documentaries" && src.tv;
      out.push({
        item: { id: `tmdb-${pillar}-${docSeries ? "tv-" : ""}${id}`, pillar, title, tags: [...tags], meta },
        kind: pillar === "movies" || (pillar === "documentaries" && !src.tv) ? "movies" : "shows",
        date: str(r.release_date) ?? str(r.first_air_date),
      });
    }
    return wide ? out : out.slice(0, 20);
  }));
  const candidates = perSource.flat();
  // Anime and TV Shows are not gated: too many popular titles have no Tomatometer at the source.
  if (pillar === "anime" || pillar === "shows") return candidates.map((c) => c.item);
  await primeRtScores(candidates.map((c) => ({ kind: c.kind, tmdbId: Number(c.item.id.split("-").pop()) })));
  // Rotten Tomatoes gate: released titles with no Tomatometer are hidden. Upcoming titles (no release yet) pass.
  const checks = await Promise.all(candidates.map((c) => {
    if (c.date && c.date > today) return true;
    return hasRtScore(c.kind, Number(c.item.id.split("-").pop()));
  }));
  return candidates.filter((_, i) => checks[i] !== false).map((c) => c.item);
}

/** One title by TMDB id (`/movie/{id}` or `/tv/{id}`, detail responses carry `genres: [{id,name}]`), as a catalogue item. Null on any failure. */
export async function tmdbItem(token: string, pillar: "movies" | "shows", tmdbId: number): Promise<MockItem | null> {
  const r = await tmdbGet(token, `/${pillar === "movies" ? "movie" : "tv"}/${tmdbId}`);
  if (!isObj(r)) return null;
  const title = str(r.title) ?? str(r.name);
  if (!title) return null;
  if (pillar === "shows" && Array.isArray(r.origin_country) && r.origin_country.some((c) => typeof c === "string" && ASIAN_ORIGIN.has(c))) return null;
  if (!englishOriginal(pillar, r.original_language)) return null; // English-only rule
  const tags = new Set<string>();
  if (Array.isArray(r.genres)) for (const g of r.genres) if (isObj(g)) for (const t of GENRE_TAGS[(str(g.name) ?? "").toLowerCase()] ?? []) tags.add(t);
  const path = str(r.poster_path), rating = num(r.vote_average);
  return { id: `tmdb-${pillar}-${tmdbId}`, pillar, title, tags: [...tags], meta: {
    source: "tmdb", poster: path && POSTER.test(path) ? `https://image.tmdb.org/t/p/w342${path}` : null, ...wideArt(r.backdrop_path), summary: str(r.overview),
    year: yearOf(r.release_date) ?? yearOf(r.first_air_date), rating: rating && rating > 0 ? Math.round(rating * 10) / 10 : null, lang: str(r.original_language) ?? undefined } };
}

/** Documentary subject rows: TMDB keyword search, kept to documentary genre (99), English, with the same vote floor. Search terms are UNVERIFIED live. */
export const DOC_SUBJECTS = ["True Crime", "Sports", "Nature & Science", "Pop Culture & Music"] as const;
export type DocSubject = (typeof DOC_SUBJECTS)[number];
const DOC_SUBJECT_TERMS: Record<DocSubject, string> = {
  "True Crime": "true crime", Sports: "sports", "Nature & Science": "nature", "Pop Culture & Music": "music",
};
/** Subject searches carry no genre list, so the row's subject supplies the tags. Without tags a title could never be scored. */
const DOC_SUBJECT_TAGS: Record<DocSubject, string[]> = {
  "True Crime": ["history", "crime", "thriller"], Sports: ["history", "drama"], "Nature & Science": ["history", "mind"], "Pop Culture & Music": ["history", "art"],
};

export async function docSubjectSection(token: string, subject: DocSubject): Promise<MockItem[]> {
  const today = new Date().toISOString().slice(0, 10);
  const lists = await Promise.all((["movie", "tv"] as const).map((kind) =>
    tmdbGet(token, `/search/${kind}`, { query: DOC_SUBJECT_TERMS[subject], include_adult: "false" }).then((j) => ({ kind, rows: isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [] }))));
  const out: { item: MockItem; kind: "movies" | "shows"; date: string | null }[] = [];
  for (const { kind, rows } of lists) for (const r of rows) {
    const id = num(r.id), title = str(r.title) ?? str(r.name);
    if (id === null || !title) continue;
    if (!Array.isArray(r.genre_ids) || !r.genre_ids.includes(99)) continue; // documentaries only
    const votes = num(r.vote_count);
    if (votes !== null && votes < MIN_VOTES) continue;
    if (!englishOriginal("documentaries", r.original_language)) continue;
    const path = str(r.poster_path), rating = num(r.vote_average);
    const meta: ItemMeta = {
      source: "tmdb", poster: path && POSTER.test(path) ? `https://image.tmdb.org/t/p/w342${path}` : null, ...wideArt(r.backdrop_path), summary: str(r.overview),
      year: yearOf(r.release_date) ?? yearOf(r.first_air_date), rating: rating && rating > 0 ? Math.round(rating * 10) / 10 : null,
      lang: str(r.original_language) ?? undefined,
    };
    out.push({ item: { id: `tmdb-documentaries-${kind === "tv" ? "tv-" : ""}${id}`, pillar: "documentaries", title, tags: DOC_SUBJECT_TAGS[subject], meta }, kind: kind === "movie" ? "movies" : "shows", date: str(r.release_date) ?? str(r.first_air_date) });
  }
  const candidates = out.slice(0, 24);
  const checks = await Promise.all(candidates.map((c) => (c.date && c.date > today ? true : hasRtScore(c.kind, Number(c.item.id.split("-").pop())))));
  return candidates.filter((_, i) => checks[i] !== false).map((c) => c.item).slice(0, 16);
}
