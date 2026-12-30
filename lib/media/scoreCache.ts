import type { Score } from "./scores";
import { db, dbConfigured } from "../server/db";

// Scores are saved in Postgres so cold starts and other visitors do not re-spend the MDBList and OMDb daily limits.
// Only non-empty results are saved. Database errors never block scores.
const TTL = 7 * 86_400_000;

export async function readScores(key: string): Promise<Score[] | null> {
  if (!dbConfigured()) return null;
  try {
    const r = await (await db()).query("SELECT v FROM score_cache WHERE key = $1 AND exp > now()", [key]);
    return r.rows[0]?.v ?? null;
  } catch { return null; }
}

export async function saveScores(key: string, v: Score[]): Promise<void> {
  if (!dbConfigured() || !v.length) return;
  try {
    if (Math.random() < 0.01) await (await db()).query("DELETE FROM score_cache WHERE exp < now()");
    await (await db()).query("INSERT INTO score_cache (key, v, exp) VALUES ($1, $2, $3) ON CONFLICT (key) DO UPDATE SET v = $2, exp = $3", [key, JSON.stringify(v), new Date(Date.now() + TTL)]);
  } catch {}
}
