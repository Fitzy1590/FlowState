import type { PillarId } from "../pillars";
import { createIgdbProvider } from "./igdb";
import { getJson, isObj, norm, str } from "./shared";
import { mdblistScores } from "./mdblist";
import { anilistScore } from "./anilist";

export type Score = { name: string; value: string };

// OMDb (omdbapi.com): GET /?apikey=KEY&t=TITLE&type=movie|series&y=YEAR. The docs page lists apikey, t, i, type, y, plot but
// NOT the response shape. The `Ratings` array of {Source, Value} (Internet Movie Database "8.1/10", Rotten Tomatoes "87%",
// Metacritic "74/100") is known from a public GitHub issue showing a live response, and may change. Content is CC BY-NC 4.0
// per the OMDb page: non-commercial use only. Whether RT numbers may be redistributed is NOT confirmed: UNCERTAIN.
const OMDB_NAME: Record<string, string> = { "Internet Movie Database": "IMDb", "Rotten Tomatoes": "Rotten Tomatoes", Metacritic: "Metacritic" };
const VALUE = /^\d{1,3}(\.\d)?(%|\/10|\/100)$/;

export async function omdbScores(key: string, pillar: "movies" | "shows", title: string, year: number | null, doFetch: typeof fetch): Promise<Score[]> {
  const q = new URLSearchParams({ apikey: key, t: title, type: pillar === "movies" ? "movie" : "series" });
  if (year) q.set("y", String(year));
  const j = await getJson(doFetch, `https://www.omdbapi.com/?${q}`, 5000);
  if (!isObj(j) || j.Response === "False" || !Array.isArray(j.Ratings)) {
    console.warn(`scores: omdb gave nothing: ${isObj(j) ? str(j.Error) ?? "no ratings" : "request failed; bad key or daily limit"}`);
    return [];
  }
  return j.Ratings.filter(isObj).flatMap((r) => {
    const name = OMDB_NAME[str(r.Source) ?? ""], value = str(r.Value);
    return name && value && VALUE.test(value) ? [{ name, value }] : [];
  });
}

// OpenCritic: official API is sold through RapidAPI. Paths below (GET /game/search?criteria=, GET /game/{id} with
// topCriticScore) come from the public OpenCritic API as I recall it; the docs pages could not be read from the sandbox,
// so they are UNVERIFIED. Host and key come from env; any failure yields no score.
export async function openCriticScore(key: string, title: string, doFetch: typeof fetch): Promise<Score | null> {
  const h = { "X-RapidAPI-Key": key, "X-RapidAPI-Host": "opencritic-api.p.rapidapi.com" };
  const base = "https://opencritic-api.p.rapidapi.com";
  const s = await getJson(doFetch, `${base}/game/search?${new URLSearchParams({ criteria: title })}`, 5000, h);
  const rows = Array.isArray(s) ? s.filter(isObj) : [];
  const want = norm(title);
  const hit = rows.find((r) => norm(str(r.name) ?? "") === want);
  const id = hit && typeof hit.id === "number" ? hit.id : null;
  if (id === null) return null; // exact title only, so a wrong game is never shown
  const g = await getJson(doFetch, `${base}/game/${id}`, 5000, h);
  const v = isObj(g) && typeof g.topCriticScore === "number" ? Math.round(g.topCriticScore) : null;
  return v && v > 0 ? { name: "OpenCritic", value: `${v}/100` } : null;
}

// Steam store search (keyless, undocumented). Verified live 2026-12-24: GET /api/storesearch/?term=&cc=au&l=english returns
// items[] with name and a string `metascore` (Metacritic, PC). Exact title only, so a wrong game is never shown.
export async function steamMetacritic(title: string, doFetch: typeof fetch): Promise<Score | null> {
  const j = await getJson(doFetch, `https://store.steampowered.com/api/storesearch/?${new URLSearchParams({ term: title, cc: "au", l: "english" })}`, 5000);
  const want = norm(title);
  const hit = isObj(j) && Array.isArray(j.items) ? j.items.filter(isObj).find((r) => norm(str(r.name) ?? "") === want) : undefined;
  const v = Number(hit?.metascore);
  return v > 0 && v <= 100 ? { name: "Metacritic", value: `${v}/100` } : null;
}

/** Anime also gets the AniList community score, whatever the film and TV sources return. */
export async function findScores(pillar: PillarId, title: string, year: number | null, env: Record<string, string | undefined> = process.env, doFetch: typeof fetch = fetch, tmdb: { kind: "movie" | "tv"; id: number } | null = null): Promise<Score[]> {
  const [base, al] = await Promise.all([
    baseScores(pillar, title, year, env, doFetch, tmdb),
    pillar === "anime" ? anilistScore(title, year, doFetch) : null,
  ]);
  return al ? [...base, al] : base;
}

async function baseScores(pillar: PillarId, title: string, year: number | null, env: Record<string, string | undefined>, doFetch: typeof fetch, tmdb: { kind: "movie" | "tv"; id: number } | null): Promise<Score[]> {
  try {
    // TMDB kind decides the path: anime and TV series use the shows path, films the movies path.
    const sp = tmdb ? (tmdb.kind === "tv" ? "shows" : "movies") : pillar === "anime" ? "shows" : pillar === "documentaries" ? "movies" : pillar;
    if ((sp === "movies" || sp === "shows") && env.MDBLIST_API_KEY && tmdb) {
      const m = await mdblistScores(env.MDBLIST_API_KEY, sp, tmdb.id, doFetch).catch(() => []);
      const has = (n: string) => m.some((s) => s.name === n);
      if (has("Rotten Tomatoes") && has("Metacritic")) return m;
      // OMDb fills whatever MDBList did not return.
      const o = env.OMDB_API_KEY ? await omdbScores(env.OMDB_API_KEY, sp, title, year, doFetch) : [];
      return [...m, ...o.filter((s) => !has(s.name))];
    }
    if ((sp === "movies" || sp === "shows") && env.OMDB_API_KEY) return await omdbScores(env.OMDB_API_KEY, sp, title, year, doFetch);
    if (pillar === "games") {
      const out: Score[] = [];
      const [mc, igdb, oc] = await Promise.all([
        steamMetacritic(title, doFetch),
        env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET ? createIgdbProvider({ clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET, fetch: doFetch }).criticScore(title) : null,
        env.OPENCRITIC_RAPIDAPI_KEY ? openCriticScore(env.OPENCRITIC_RAPIDAPI_KEY, title, doFetch) : null,
      ]);
      if (mc) out.push(mc);
      if (oc) out.push(oc);
      if (igdb) out.push({ name: "IGDB critics", value: `${igdb}/100` });
      return out;
    }
  } catch { /* no scores */ }
  return [];
}
