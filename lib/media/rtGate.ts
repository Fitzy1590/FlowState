import { mdblistScores } from "./mdblist";

// Hides titles with no Rotten Tomatoes score. MDBList allows 1000 requests a day, so each title is checked at most once per 24h,
// and checks stop at DAILY_CAP. A title that cannot be checked is hidden. Cache is in memory: it resets on a cold start.
const DAY = 86_400_000;
const DAILY_CAP = 800;
const cache = new Map<string, { exp: number; ok: boolean }>();
let budgetDay = "", used = 0;

/** True when MDBList has a Tomatometer for the title, false when it has none, null when the check cannot run (no key, or daily cap reached). */
export async function hasRtScore(kind: "movies" | "shows", tmdbId: number): Promise<boolean | null> {
  const key = process.env.MDBLIST_API_KEY;
  if (!key) return null;
  const k = `${kind}:${tmdbId}`;
  const hit = cache.get(k);
  if (hit && hit.exp > Date.now()) return hit.ok;
  const today = new Date().toISOString().slice(0, 10);
  if (budgetDay !== today) { budgetDay = today; used = 0; }
  if (used >= DAILY_CAP) return null;
  used++;
  const scores = await mdblistScores(key, kind, tmdbId, fetch).catch(() => null);
  if (scores === null) return null;
  const ok = scores.some((s) => s.name === "Rotten Tomatoes");
  cache.set(k, { exp: Date.now() + DAY, ok });
  return ok;
}
