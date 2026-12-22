import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { createTmdbProvider, parseRef } from "@/lib/media/tmdb";
import { deepLink, libraryItem, nuvioType, pushItemsBody } from "@/lib/sync/nuvio/contract";
import { NuvioError, loadLink, rpc } from "@/lib/sync/nuvio/client";
import type { PillarId } from "@/lib/pillars";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Body: { pillar, title, tmdb? }. Resolves the TMDB id server-side, then upserts one library item. Idempotent by content_id. */
export async function POST(req: Request) {
  if (!dbConfigured()) return no("accounts not configured", 503);
  const u = await currentUser().catch(() => null);
  if (!u) return no("sign in required", 401);
  if (!allow(`nuvio-add:${u.id}`, 60, 60_000)) return no("slow down", 429);
  const b = (await req.json().catch(() => null)) as { pillar?: unknown; title?: unknown; tmdb?: unknown } | null;
  const pillar = typeof b?.pillar === "string" ? b.pillar : "";
  const title = typeof b?.title === "string" ? b.title.trim().slice(0, 200) : "";
  const ref = parseRef(typeof b?.tmdb === "string" ? b.tmdb : null);
  if (!["movies", "shows", "anime", "documentaries"].includes(pillar) || !title) return no("Nuvio only holds movies and shows", 400);
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return no("TMDB not configured", 503);
  try {
    const link = await loadLink(u.id);
    if (!link) return no("Nuvio not connected", 404);
    const m = await createTmdbProvider({ token }).detail(pillar as PillarId, title, ref);
    if (!m) return no("Could not match this title on TMDB", 404);
    // Anime and documentaries hold both films and series: TMDB's kind decides the Nuvio type.
    const nuvioPillar = m.kind === "movie" ? "movies" : "shows";
    const type = nuvioType(nuvioPillar)!;
    const item = libraryItem({ tmdbId: m.tmdbId, pillar: nuvioPillar, title, poster: m.poster, summary: m.summary, year: m.year });
    if (!item) return no("bad item", 400);
    await rpc(u.id, "sync_push_library_items", pushItemsBody([item], link.origin));
    return NextResponse.json({ ok: true, link: deepLink(m.tmdbId, type) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof NuvioError) return no(e.message, e.status === 404 ? 404 : e.status === 401 ? 401 : e.status === 429 ? 429 : 502);
    return no("Nuvio sync failed", 502);
  }
}
