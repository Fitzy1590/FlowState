import { db } from "@/lib/server/db";
import { open, seal } from "@/lib/sync/nuvio/vault"; // same AES-256-GCM vault and key as Nuvio
import { STREMIO_API, STREMIO_LINK } from "./contract";

export class StremioError extends Error { constructor(public status: number, msg: string) { super(msg); } }
type Reply = { result?: unknown; error?: { code?: number; message?: string } };
const T = 10_000;

async function read(res: Response | null): Promise<Reply> {
  const j = res?.ok ? ((await res.json().catch(() => null)) as Reply | null) : null;
  if (!j) throw new StremioError(502, "Could not reach Stremio");
  return j;
}

/** Start device linking. The code is stored server-side so a caller can only finish their own link. */
export async function startLink(userId: string): Promise<{ code: string; link: string }> {
  const j = await read(await fetch(`${STREMIO_LINK}/create?type=Create`, { cache: "no-store", signal: AbortSignal.timeout(T) }).catch(() => null));
  const r = j.result as { code?: unknown; link?: unknown } | undefined;
  if (typeof r?.code !== "string" || typeof r.link !== "string" || !r.link.startsWith("https://link.stremio.com/")) throw new StremioError(502, "Unexpected Stremio response");
  await (await db()).query(
    "INSERT INTO stremio_links (user_id, code) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET code=$2, updated_at=now()",
    [userId, r.code],
  );
  return { code: r.code, link: r.link };
}

/** True once the user has approved the code on Stremio; false while still waiting. */
export async function finishLink(userId: string): Promise<boolean> {
  const p = await db();
  const code = (await p.query("SELECT code FROM stremio_links WHERE user_id = $1 AND updated_at > now() - interval '15 minutes'", [userId])).rows[0]?.code as string | undefined;
  if (!code) throw new StremioError(410, "That code has expired. Start again.");
  const j = await read(await fetch(`${STREMIO_LINK}/read?type=Read&code=${encodeURIComponent(code)}`, { cache: "no-store", signal: AbortSignal.timeout(T) }).catch(() => null));
  const key = (j.result as { authKey?: unknown } | undefined)?.authKey;
  if (typeof key !== "string" || !key) return false;
  const s = seal({ access: key, refresh: "" });
  await p.query("UPDATE stremio_links SET enc=$2, iv=$3, tag=$4, code=NULL, updated_at=now() WHERE user_id=$1", [userId, s.enc, s.iv, s.tag]);
  return true;
}

export async function authKey(userId: string): Promise<string | null> {
  const row = (await (await db()).query("SELECT enc, iv, tag FROM stremio_links WHERE user_id = $1 AND enc IS NOT NULL", [userId])).rows[0];
  return row ? open(row).access : null;
}

export const unlink = async (userId: string) =>
  void (await (await db()).query("DELETE FROM stremio_links WHERE user_id = $1", [userId]));

export async function datastore(key: string, method: "datastoreGet" | "datastorePut", body: object): Promise<unknown> {
  const j = await read(await fetch(`${STREMIO_API}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ authKey: key, collection: "libraryItem", ...body }), signal: AbortSignal.timeout(T),
  }).catch(() => null));
  if (j.error) throw new StremioError(j.error.code === 1 ? 401 : 502, j.error.code === 1 ? "Stremio session ended. Disconnect and connect again." : "Stremio refused the request");
  return j.result;
}
