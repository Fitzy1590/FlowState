import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars, type PillarId } from "@/lib/pillars";
import { createTmdbProvider, parseRef, type UserReview } from "@/lib/media/tmdb";

export const runtime = "nodejs";

const TTL = 6 * 3600_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { exp: number; v: UserReview[] }>();

export async function GET(req: Request) {
  if (!allow(`reviews:${ip(req)}`, 60, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ref = parseRef(sp.get("tmdb"));
  const token = process.env.TMDB_READ_TOKEN;
  if (!token) return NextResponse.json({ error: "TMDB not configured" }, { status: 503 });
  const key = `${pillar}:${title.toLowerCase()}:${ref ? `${ref.kind}:${ref.id}` : ""}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json({ reviews: hit.v });
  const v = await createTmdbProvider({ token }).reviews(pillar as PillarId, title, ref);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  if (v.length) cache.set(key, { exp: Date.now() + TTL, v });
  return NextResponse.json({ reviews: v });
}
