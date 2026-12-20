import { randomUUID } from "node:crypto";
import { db } from "@/lib/server/db";
import { NUVIO_BASE, NUVIO_PUBLISHABLE_KEY, expiresAt, headers, type Tokens } from "./contract";
import { open, seal } from "./vault";

export type Link = { tokens: Tokens; cursor: number; origin: string };
export class NuvioError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const T = 10_000;

export async function loadLink(userId: string): Promise<Link | null> {
  const r = await (await db()).query("SELECT enc, iv, tag, cursor, origin FROM nuvio_links WHERE user_id = $1", [userId]);
  const row = r.rows[0];
  return row ? { tokens: open(row), cursor: Number(row.cursor), origin: row.origin } : null;
}

export async function saveLink(userId: string, tokens: Tokens, cursor?: number) {
  const s = seal(tokens);
  await (await db()).query(
    `INSERT INTO nuvio_links (user_id, enc, iv, tag, cursor, origin) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (user_id) DO UPDATE SET enc=$2, iv=$3, tag=$4, cursor=COALESCE($7, nuvio_links.cursor), updated_at=now()`,
    [userId, s.enc, s.iv, s.tag, cursor ?? 0, `flowstate-${randomUUID()}`, cursor ?? null],
  );
}

export const setCursor = async (userId: string, cursor: number) =>
  void (await (await db()).query("UPDATE nuvio_links SET cursor = $2 WHERE user_id = $1", [userId, cursor]));
export const deleteLink = async (userId: string) =>
  void (await (await db()).query("DELETE FROM nuvio_links WHERE user_id = $1", [userId]));

async function refresh(t: Tokens): Promise<Tokens> {
  const res = await fetch(`${NUVIO_BASE}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: NUVIO_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: t.refresh }), signal: AbortSignal.timeout(T),
  });
  if (!res.ok) throw new NuvioError(401, "Nuvio session expired. Reconnect with fresh tokens.");
  const j = (await res.json()) as { access_token?: string; refresh_token?: string };
  if (!j.access_token || !j.refresh_token) throw new NuvioError(502, "Unexpected Nuvio refresh response");
  return { access: j.access_token, refresh: j.refresh_token };
}

/** Calls an RPC (or GET path starting with /). Refreshes once on 401 or near expiry and persists rotated tokens. */
export async function call(userId: string, path: string, body?: unknown): Promise<unknown> {
  const link = await loadLink(userId);
  if (!link) throw new NuvioError(404, "Nuvio not connected");
  let t = link.tokens;
  const exp = expiresAt(t.access);
  if (exp !== null && exp - Date.now() < 60_000) { t = await refresh(t); await saveLink(userId, t); }
  const go = (tok: Tokens) => fetch(`${NUVIO_BASE}${path}`, {
    method: body === undefined ? "GET" : "POST", headers: headers(tok.access),
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(T),
  });
  let res = await go(t);
  if (res.status === 401) { t = await refresh(t); await saveLink(userId, t); res = await go(t); }
  if (res.status === 429) throw new NuvioError(429, "Nuvio rate limit. Try again shortly.");
  if (!res.ok) throw new NuvioError(res.status === 401 || res.status === 403 ? 401 : 502, `Nuvio error ${res.status}`);
  return res.status === 204 ? null : res.json();
}

export const rpc = (userId: string, name: string, body: unknown) => call(userId, `/rest/v1/rpc/${name}`, body);
