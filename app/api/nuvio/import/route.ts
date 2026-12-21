import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { applyEvents, deltaBody, type LibraryEvent, type NuvioItem } from "@/lib/sync/nuvio/contract";
import { NuvioError, loadLink, rpc } from "@/lib/sync/nuvio/client";
import { tmdbItem } from "@/lib/media/catalog";
import type { MockItem } from "@/lib/mockCatalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Reads the whole Nuvio library (from event 0, the stored cursor is not touched) and resolves up to 40 TMDB titles with genres, so the client can seed taste. */
export async function POST(req: Request) {
  // Client sends ids it already has a reaction for, so the 40-title cap goes to titles that are new to the profile.
  const body = (await req.json().catch(() => null)) as { exclude?: unknown } | null;
  const exclude = new Set(Array.isArray(body?.exclude) ? body!.exclude.filter((x): x is string => typeof x === "string").slice(0, 5000) : []);
  if (!dbConfigured()) return no("accounts not configured", 503);
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return no("TMDB not configured", 503);
  const u = await currentUser().catch(() => null);
  if (!u) return no("sign in required", 401);
  if (!allow(`nuvio-import:${u.id}`, 5, 60_000)) return no("slow down", 429);
  try {
    if (!(await loadLink(u.id))) return no("Nuvio not connected", 404);
    const state = new Map<string, NuvioItem>();
    let cursor = 0;
    for (let i = 0; i < 6; i++) {
      const page = (await rpc(u.id, "sync_pull_library_delta", deltaBody(cursor, 500))) as LibraryEvent[];
      if (!Array.isArray(page)) throw new NuvioError(502, "Unexpected Nuvio response");
      cursor = applyEvents(state, page, cursor).cursor;
      if (page.length < 500) break;
    }
    const wanted = [...state.values()]
      .map((i) => ({ m: /^tmdb:(\d{1,9})$/.exec(i.content_id), t: i.content_type }))
      .flatMap((x) => (x.m ? [{ id: Number(x.m[1]), pillar: x.t === "movie" ? ("movies" as const) : ("shows" as const) }] : []))
      .filter((w) => !exclude.has(`tmdb-${w.pillar}-${w.id}`))
      .slice(0, 60);
    const items: MockItem[] = [];
    for (let i = 0; i < wanted.length; i += 8) {
      const got = await Promise.all(wanted.slice(i, i + 8).map((w) => tmdbItem(token, w.pillar, w.id)));
      items.push(...got.filter((x): x is MockItem => !!x));
    }
    return NextResponse.json({ items, total: state.size, pending: wanted.length }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof NuvioError) return no(e.message, e.status === 401 ? 401 : e.status === 429 ? 429 : 502);
    return no("Nuvio import failed", 502);
  }
}
