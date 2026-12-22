import { mdblistScores } from "./mdblist";
import { db, dbConfigured } from "../server/db";

// Hides titles with no Rotten Tomatoes score. MDBList allows 1000 requests a day, so each title is checked at most once per 24h,
// and checks stop at DAILY_CAP. A title that cannot be checked is shown (only a confirmed "no score" hides). Verdicts are kept in Postgres (when configured) so cold
// starts do not spend the quota again; "has a score" is kept longer than "no score yet".
const DAY = 86_400_000;
const ttl = (ok: boolean) => (ok ? 30 : 7) * DAY;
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
  const saved = await readSaved(k);
  if (saved) { cache.set(k, saved); return saved.ok; }
  const today = new Date().toISOString().slice(0, 10);
  if (budgetDay !== today) { budgetDay = today; used = 0; }
  if (used >= DAILY_CAP) return null;
  used++;
  const scores = await mdblistScores(key, kind, tmdbId, fetch).catch(() => null);
  if (scores === null) return null;
  const ok = scores.some((s) => s.name === "Rotten Tomatoes");
  cache.set(k, { exp: Date.now() + ttl(ok), ok });
  await save(k, ok);
  return ok;
}

/** Database errors never block the gate: it falls back to memory and MDBList. */
async function readSaved(k: string): Promise<{ exp: number; ok: boolean } | null> {
  if (!dbConfigured()) return null;
  try {
    const r = await (await db()).query("SELECT ok, exp FROM rt_cache WHERE key = $1 AND exp > now()", [k]);
    return r.rows[0] ? { ok: r.rows[0].ok, exp: new Date(r.rows[0].exp).getTime() } : null;
  } catch { return null; }
}
async function save(k: string, ok: boolean): Promise<void> {
  if (!dbConfigured()) return;
  try {
    await (await db()).query("INSERT INTO rt_cache (key, ok, exp) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET ok = $2, exp = $3", [k, ok, new Date(Date.now() + ttl(ok))]);
  } catch {}
}
