import { NextResponse } from "next/server";
import { dbConfigured } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { allow } from "@/lib/server/rateLimit";
import { applyEvents, deltaBody, type LibraryEvent, type NuvioItem } from "@/lib/sync/nuvio/contract";
import { NuvioError, loadLink, rpc, setCursor } from "@/lib/sync/nuvio/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Delta pull of Nuvio library events since the stored cursor (up to 5 pages). Returns changed items and deletions. */
export async function POST() {
  if (!dbConfigured()) return no("accounts not configured", 503);
  const u = await currentUser().catch(() => null);
  if (!u) return no("sign in required", 401);
  if (!allow(`nuvio-pull:${u.id}`, 20, 60_000)) return no("slow down", 429);
  try {
    const link = await loadLink(u.id);
    if (!link) return no("Nuvio not connected", 404);
    let cursor = link.cursor;
    const events: LibraryEvent[] = [];
    for (let i = 0; i < 5; i++) {
      const page = (await rpc(u.id, "sync_pull_library_delta", deltaBody(cursor, 500))) as LibraryEvent[];
      if (!Array.isArray(page)) throw new NuvioError(502, "Unexpected Nuvio response");
      events.push(...page);
      cursor = applyEvents(new Map<string, NuvioItem>(), page, cursor).cursor;
      if (page.length < 500) break;
    }
    await setCursor(u.id, cursor);
    const upserts = events.filter((e) => e.operation === "upsert").map((e) => ({ id: e.content_id, type: e.content_type, name: e.name ?? null }));
    const deletes = events.filter((e) => e.operation === "delete").map((e) => ({ id: e.content_id, type: e.content_type }));
    return NextResponse.json({ upserts, deletes, cursor }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof NuvioError) return no(e.message, e.status === 401 ? 401 : e.status === 429 ? 429 : 502);
    return no("Nuvio sync failed", 502);
  }
}
