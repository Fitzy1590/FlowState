import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from "node:crypto";
import { db } from "./db";

// Spotify Authorization Code + PKCE (developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow).
// Least scope: top artists/tracks (read), library read (saved albums/tracks), library modify (Save to Spotify), follow modify (follow artist).
export const SCOPES = "user-top-read user-library-read user-library-modify user-follow-modify";
export const spotifyConfigured = () => Boolean(process.env.SPOTIFY_CLIENT_ID);
/** Fixed SPOTIFY_REDIRECT_URI wins; on Vercel production the stable production host is used; otherwise the request origin. Must match the Spotify dashboard exactly. */
export const redirectUri = (req: Request) => {
  const prod = process.env.VERCEL_ENV === "production" ? process.env.VERCEL_PROJECT_PRODUCTION_URL : "";
  return process.env.SPOTIFY_REDIRECT_URI ?? `${prod ? `https://${prod}` : new URL(req.url).origin}/api/spotify/callback`;
};

export const pkceChallenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");
export const newVerifier = () => randomBytes(48).toString("base64url");

// Refresh tokens are encrypted at rest (AES-256-GCM). Key: SPOTIFY_TOKEN_KEY if set, else derived from SPOTIFY_CLIENT_SECRET.
function key(): Buffer {
  const k = process.env.SPOTIFY_TOKEN_KEY ?? process.env.SPOTIFY_CLIENT_SECRET;
  if (!k) throw new Error("no key material for Spotify token encryption");
  return Buffer.from(hkdfSync("sha256", k, "flowstate-spotify", "refresh-token", 32));
}
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}
export function decrypt(blob: string): string | null {
  try {
    const [iv, tag, body] = blob.split(".").map((s) => Buffer.from(s, "base64url"));
    const d = createDecipheriv("aes-256-gcm", key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch { return null; }
}

async function ensureTable() {
  const pool = await db();
  await pool.query("CREATE TABLE IF NOT EXISTS spotify_links (user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, refresh_enc text NOT NULL, scope text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())");
  return pool;
}

export async function saveLink(userId: string, refresh: string, scope: string) {
  const pool = await ensureTable();
  await pool.query("INSERT INTO spotify_links (user_id, refresh_enc, scope) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET refresh_enc = EXCLUDED.refresh_enc, scope = EXCLUDED.scope, created_at = now()", [userId, encrypt(refresh), scope]);
}
export async function hasLink(userId: string): Promise<boolean> {
  const pool = await ensureTable();
  return (await pool.query("SELECT 1 FROM spotify_links WHERE user_id = $1", [userId])).rowCount === 1;
}
export async function linkScope(userId: string): Promise<string> {
  return (await (await ensureTable()).query("SELECT scope FROM spotify_links WHERE user_id = $1", [userId])).rows[0]?.scope ?? "";
}
export async function removeLink(userId: string) {
  await (await ensureTable()).query("DELETE FROM spotify_links WHERE user_id = $1", [userId]);
}

type TokenRes = { access_token?: string; refresh_token?: string; scope?: string };
export async function tokenRequest(body: Record<string, string>): Promise<{ ok: true; data: TokenRes } | { ok: false; status: number }> {
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.SPOTIFY_CLIENT_ID ?? "", ...body }),
    signal: AbortSignal.timeout(8000),
  });
  return res.ok ? { ok: true, data: (await res.json()) as TokenRes } : { ok: false, status: res.status };
}

/** Fresh access token for a linked user, or null (and the link is dropped when Spotify says the grant is dead). */
export async function accessToken(userId: string): Promise<string | null> {
  const pool = await ensureTable();
  const row = (await pool.query("SELECT refresh_enc, scope FROM spotify_links WHERE user_id = $1", [userId])).rows[0];
  const refresh = row ? decrypt(row.refresh_enc) : null;
  if (!refresh) return null;
  const r = await tokenRequest({ grant_type: "refresh_token", refresh_token: refresh }).catch(() => null);
  if (!r) return null;
  if (!r.ok) { if (r.status === 400 || r.status === 401) await removeLink(userId); return null; }
  if (r.data.refresh_token && r.data.refresh_token !== refresh) await saveLink(userId, r.data.refresh_token, row.scope);
  return r.data.access_token ?? null;
}

/** Same-origin check for state-changing routes (cookie is SameSite=Lax; this is defence in depth). */
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get("origin");
  return !o || o === new URL(req.url).origin;
}
