import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { createTmdbProvider, parseRef } from "@/lib/media/tmdb";
import { imdbId, libraryChange, type StremioItem } from "@/lib/sync/stremio/contract";
import { StremioError, authKey, datastore } from "@/lib/sync/stremio/client";
import type { PillarId } from "@/lib/pillars";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Body: { pillar, title, tmdb? }. Stremio keys titles by IMDb id, resolved server-side through TMDB. */
export async function POST(req: Request) {
  if (!dbConfigured()) return json({ error: "accounts not configured" }, 503);
  const u = await currentUser().catch(() => null);
  if (!u) return json({ error: "sign in required" }, 401);
  if (!allow(`stremio-add:${u.id}`, 60, 60_000)) return json({ error: "slow down" }, 429);
  const b = (await req.json().catch(() => null)) as { pillar?: unknown; title?: unknown; tmdb?: unknown } | null;
  const pillar = typeof b?.pillar === "string" ? b.pillar : "";
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 200) : "";
  const ref = parseRef(typeof b?.tmdb === "string" ? b.tmdb : null);
  if (!["movies", "shows", "anime", "documentaries"].includes(pillar) || !title) return json({ error: "Stremio only holds movies and shows" }, 400);
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return json({ error: "TMDB not configured" }, 503);
  try {
    const key = await authKey(u.id);
    if (!key) return json({ error: "Stremio not connected" }, 404);
    const tmdb = createTmdbProvider({ token });
    const m = await tmdb.detail(pillar as PillarId, title, ref);
    const imdb = m && imdbId(await tmdb.imdb({ kind: m.kind, id: m.tmdbId }));
    if (!m || !imdb) return json({ error: "Could not find this title's IMDb id, which Stremio needs" }, 404);
    const found = await datastore(key, "datastoreGet", { ids: [imdb], all: false });
    const existing = Array.isArray(found) ? ((found as StremioItem[]).find((x) => x?._id === imdb) ?? null) : null;
    const change = libraryChange({ imdb, type: m.kind === "movie" ? "movie" : "series", title, poster: m.poster }, existing);
    if (change) await datastore(key, "datastorePut", { changes: [change] });
    return json({ ok: true });
  } catch (e) {
    return e instanceof StremioError ? json({ error: e.message }, e.status) : json({ error: "Stremio sync failed" }, 502);
  }
}
