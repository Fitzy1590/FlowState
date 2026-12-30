import { isObj, norm, num, str } from "./shared";
import type { Score } from "./scores";
import type { UserReview } from "./tmdb";

// AniList GraphQL (keyless). Fields verified from a live response 2026-12-30; x-ratelimit-limit was 30 a minute.
// Terms (read via search, docs site returned 403): free under US$150 a month revenue, no hoarding or bulk storage.
const QUERY = `query($s:String){Page(perPage:10){media(search:$s,type:ANIME,isAdult:false){title{english romaji}seasonYear averageScore siteUrl reviews(sort:RATING_DESC,perPage:3){nodes{summary score siteUrl user{name}}}}}}`;
const site = (v: unknown) => { const u = str(v); return u?.startsWith("https://anilist.co/") ? u : null; };

/** Exact English or romaji title only (year within 1 when both are known), so a wrong show is never scored. */
async function find(title: string, year: number | null, doFetch: typeof fetch): Promise<Record<string, unknown> | null> {
  try {
    const res = await doFetch("https://graphql.anilist.co", {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ query: QUERY, variables: { s: title } }), signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const j: unknown = await res.json();
    const page = isObj(j) && isObj(j.data) && isObj(j.data.Page) ? j.data.Page : null;
    const rows = page && Array.isArray(page.media) ? page.media.filter(isObj) : [];
    const want = norm(title);
    const named = rows.filter((r) => isObj(r.title) && [r.title.english, r.title.romaji].some((t) => norm(str(t) ?? "") === want));
    if (!year) return named[0] ?? null;
    return named.find((r) => r.seasonYear === year) ?? named.find((r) => Math.abs((num(r.seasonYear) ?? year) - year) <= 1) ?? null;
  } catch {
    return null;
  }
}

export async function anilistScore(title: string, year: number | null, doFetch: typeof fetch): Promise<Score | null> {
  const v = num((await find(title, year, doFetch))?.averageScore);
  return v && v > 0 && v <= 100 ? { name: "AniList", value: `${v}%` } : null;
}

/** Up to 3 user reviews: the one-line summary AniList stores, with a link to the full text. */
export async function anilistReviews(title: string, year: number | null, doFetch: typeof fetch): Promise<UserReview[]> {
  const hit = await find(title, year, doFetch);
  const nodes = hit && isObj(hit.reviews) && Array.isArray(hit.reviews.nodes) ? hit.reviews.nodes.filter(isObj) : [];
  return nodes.flatMap((r) => {
    const author = isObj(r.user) ? str(r.user.name) : null, text = str(r.summary), score = num(r.score);
    return author && text ? [{ author, text: text.slice(0, 2000), rating: score ? score / 10 : null, url: site(r.siteUrl) }] : [];
  }).slice(0, 3);
}
