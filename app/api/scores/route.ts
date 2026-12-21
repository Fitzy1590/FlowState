import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars } from "@/lib/pillars";
import { findScores, type Score } from "@/lib/media/scores";

export const runtime = "nodejs";

const HIT_TTL = 24 * 3600_000;
const MISS_TTL = 30 * 60_000;
const MAX_ENTRIES = 2000;
const cache = new Map<string, { exp: number; v: Score[] }>();
const inflight = new Map<string, Promise<Score[]>>();

export async function GET(req: Request) {
  if (!allow(`scores:${ip(req)}`, 300, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  const y = Number(sp.get("year"));
  const year = Number.isInteger(y) && y > 1800 && y < 2200 ? y : null;
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ref = /^(movie|tv):(\d+)$/.exec(sp.get("tmdb") ?? "");
  const tmdb = ref && Number(ref[2]) > 0 ? { kind: ref[1] as "movie" | "tv", id: Number(ref[2]) } : null;
  const key = `${pillar}:${title.toLowerCase()}:${year ?? ""}:${ref?.[0] ?? ""}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json({ scores: hit.v }, { headers: { "Cache-Control": "public, max-age=3600" } });
  let p = inflight.get(key);
  if (!p) { p = findScores(pillar as never, title, year, process.env, fetch, tmdb).finally(() => inflight.delete(key)); inflight.set(key, p); }
  const v = await p;
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.length ? HIT_TTL : MISS_TTL), v });
  return NextResponse.json({ scores: v }, { headers: { "Cache-Control": "public, max-age=3600" } });
}
