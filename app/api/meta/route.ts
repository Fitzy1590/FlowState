import { NextResponse } from "next/server";
import { pillars } from "@/lib/pillars";
import { NO_META, type MediaMeta } from "@/lib/media/metadata";
import { createTmdbProvider } from "@/lib/media/tmdb";

export const runtime = "nodejs";

const HIT_TTL = 24 * 3600_000;
const MISS_TTL = 10 * 60_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { exp: number; v: MediaMeta }>();
const inflight = new Map<string, Promise<MediaMeta>>();

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const token = process.env.TMDB_READ_TOKEN;
  // No key: say so, and never cache it, so adding a key takes effect immediately.
  if (!token) return NextResponse.json(NO_META, { headers: { "Cache-Control": "no-store" } });

  const key = `${pillar}:${title.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json(hit.v, { headers: { "Cache-Control": "public, max-age=3600" } });

  let p = inflight.get(key);
  if (!p) {
    p = createTmdbProvider({ token }).lookup(pillar as never, title).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  const v = await p;
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.source === "tmdb" ? HIT_TTL : MISS_TTL), v });
  return NextResponse.json(v, { headers: { "Cache-Control": "public, max-age=3600" } });
}
