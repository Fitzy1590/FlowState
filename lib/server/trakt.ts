import { db } from "./db";

// Trakt official API v2: https://trakt.docs.apiary.io. OAuth authorization-code flow, POST /sync/watchlist.
export const TRAKT_API = "https://api.trakt.tv";
export const traktConfigured = () => Boolean(process.env.TRAKT_CLIENT_ID && process.env.TRAKT_CLIENT_SECRET);
export const redirectUri = (origin: string) => process.env.TRAKT_REDIRECT_URI ?? `${origin}/api/trakt/callback`;

let ready: Promise<void> | null = null;
async function table() {
  const pool = await db();
  ready ??= pool.query(`CREATE TABLE IF NOT EXISTS trakt_tokens (
    user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    access_token text NOT NULL, refresh_token text NOT NULL, expires_at timestamptz NOT NULL)`).then(() => undefined).catch((e) => { ready = null; throw e; });
  await ready;
  return pool;
}

type Tok = { access_token: string; refresh_token: string; expires_in: number; created_at?: number };

export async function exchange(body: Record<string, string>): Promise<Tok | null> {
  const r = await fetch(`${TRAKT_API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: process.env.TRAKT_CLIENT_ID, client_secret: process.env.TRAKT_CLIENT_SECRET, ...body }),
    cache: "no-store",
  });
  return r.ok ? ((await r.json()) as Tok) : null;
}

export async function saveTokens(userId: string, t: Tok) {
  const pool = await table();
  const exp = new Date(((t.created_at ?? Math.floor(Date.now() / 1000)) + t.expires_in) * 1000);
  await pool.query(
    `INSERT INTO trakt_tokens (user_id, access_token, refresh_token, expires_at) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id) DO UPDATE SET access_token=EXCLUDED.access_token, refresh_token=EXCLUDED.refresh_token, expires_at=EXCLUDED.expires_at`,
    [userId, t.access_token, t.refresh_token, exp],
  );
}

export async function isConnected(userId: string): Promise<boolean> {
  const r = await (await table()).query("SELECT 1 FROM trakt_tokens WHERE user_id=$1", [userId]);
  return r.rowCount === 1;
}

/** Valid access token, refreshing when within a minute of expiry. Null when not connected or refresh fails. */
export async function accessToken(userId: string): Promise<string | null> {
  const pool = await table();
  const r = await pool.query("SELECT access_token, refresh_token, expires_at FROM trakt_tokens WHERE user_id=$1", [userId]);
  const row = r.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() - 60_000 > Date.now()) return row.access_token;
  const t = await exchange({ refresh_token: row.refresh_token, grant_type: "refresh_token", redirect_uri: redirectUri("") });
  if (!t) return null;
  await saveTokens(userId, t);
  return t.access_token;
}
