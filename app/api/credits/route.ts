import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars } from "@/lib/pillars";
import { createTmdbProvider, type Credits } from "@/lib/media/tmdb";

export const runtime = "nodejs";

const TTL = 24 * 3600_000;
const MAX_ENTRIES = 500;
const EMPTY: Credits = { directors: [], creators: [], cast: [] };
const cache = new Map<string, { exp: number; v: Credits }>();

export async function GET(req: Request) {
  if (!allow(`credits:${ip(req)}`, 120, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const token = process.env.TMDB_READ_TOKEN;
  if (!token || (pillar !== "movies" && pillar !== "shows")) return NextResponse.json(EMPTY);
  const key = `${pillar}:${title.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json(hit.v);
  const v = (await createTmdbProvider({ token }).credits(pillar, title)) ?? EMPTY;
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.cast.length ? TTL : 10 * 60_000), v });
  return NextResponse.json(v);
}
