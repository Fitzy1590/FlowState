import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars } from "@/lib/pillars";
import { parseRef } from "@/lib/media/tmdb";
import { findPreview, type PreviewSource } from "@/lib/media/preview";

export const runtime = "nodejs";

const HIT_TTL = 24 * 3600_000;
const MISS_TTL = 10 * 60_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { exp: number; v: PreviewSource }>();

export async function GET(req: Request) {
  if (!allow(`preview:${ip(req)}`, 120, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const ref = parseRef(sp.get("tmdb"));
  const itunes = /^\d{1,15}$/.test(sp.get("itunes") ?? "") ? sp.get("itunes") : null;
  const key = `${pillar}:${title.toLowerCase()}:${ref ? `${ref.kind}:${ref.id}` : ""}:${itunes ?? ""}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json(hit.v);
  const v = await findPreview(pillar as never, title, process.env, fetch, ref, itunes);
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.kind !== "none" ? HIT_TTL : MISS_TTL), v });
  return NextResponse.json(v);
}
