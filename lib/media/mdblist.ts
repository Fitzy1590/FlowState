import { getJson, isObj, str } from "./shared";
import type { Score } from "./scores";

// MDBList (api.mdblist.com). Verified from a live response for movie id 278 (2026-12-21): GET /tmdb/movie/{id}?apikey=KEY.
// Ratings array entries carry {source, value, score, votes}. Used sources: "tomatoes" = Rotten Tomatoes Tomatometer (value 0-100, votes = critic reviews),
// "popcorn" = Rotten Tomatoes Popcornmeter (value 0-100, votes = audience ratings), "imdb" (value 0-10). Show endpoint
// (/tmdb/show/{id}) is NOT verified live: UNCERTAIN. Whether RT numbers may be redistributed via MDBList is NOT verified: UNCERTAIN.
const pct = (v: unknown) => (typeof v === "number" && v >= 0 && v <= 100 ? `${Math.round(v)}%` : null);

export async function mdblistScores(key: string, pillar: "movies" | "shows", tmdbId: number, doFetch: typeof fetch): Promise<Score[]> {
  const kind = pillar === "movies" ? "movie" : "show";
  const j = await getJson(doFetch, `https://api.mdblist.com/tmdb/${kind}/${tmdbId}?${new URLSearchParams({ apikey: key })}`, 5000);
  // A failed or over-quota request must not read as "no score".
  if (j === null) { console.warn(`scores: mdblist request failed (${kind} ${tmdbId}); bad key or daily limit`); throw new Error("mdblist unavailable"); }
  if (!isObj(j) || !Array.isArray(j.ratings)) return [];
  const out: Score[] = [];
  for (const r of j.ratings.filter(isObj)) {
    const src = str(r.source), v = r.value, votes = typeof r.votes === "number" ? r.votes : null;
    if (src === "tomatoes" && pct(v)) {
      out.push({ name: "Rotten Tomatoes", value: pct(v)! });
      if (votes) out.push({ name: "Critic reviews", value: String(votes) });
    } else if (src === "popcorn" && pct(v)) {
      out.push({ name: "Popcornmeter", value: pct(v)! });
      if (votes) out.push({ name: "Audience ratings", value: String(votes) });
    } else if (src === "metacritic" && typeof v === "number" && v > 0 && v <= 100) {
      out.push({ name: "Metacritic", value: `${Math.round(v)}/100` });
    } else if (src === "imdb" && typeof v === "number" && v > 0 && v <= 10) {
      out.push({ name: "IMDb", value: `${v}/10` });
    }
  }
  return out;
}
