import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars } from "@/lib/pillars";
import { NO_META, type MediaMeta } from "@/lib/media/metadata";
import { activeProviders, lookupMeta } from "@/lib/media";

export const runtime = "nodejs";

const HIT_TTL = 24 * 3600_000;
const MISS_TTL = 10 * 60_000;
const MAX_ENTRIES = 500;
const cache = new Map<string, { exp: number; v: MediaMeta }>();
const inflight = new Map<string, Promise<MediaMeta>>();

export async function GET(req: Request) {
  if (!allow(`meta:${ip(req)}`, 300, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const title = (sp.get("title") ?? "").trim();
  if (!pillars.some((p) => p.id === pillar) || title.length === 0 || title.length > 200) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const providers = activeProviders();
  // No provider for this pillar (e.g. no key yet): say so, and never cache it, so adding a key takes effect immediately.
  if (!providers.some((x) => x.supports(pillar as never))) return NextResponse.json(NO_META, { headers: { "Cache-Control": "no-store" } });

  const key = `${pillar}:${title.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return reply(hit.v);

  let p = inflight.get(key);
  if (!p) {
    p = lookupMeta(providers, pillar as never, title).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  const v = await p;
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.source !== "none" ? HIT_TTL : MISS_TTL), v });
  return reply(v);
}

/** Only real hits go into the shared CDN cache, so a miss is retried. */
const reply = (v: MediaMeta) => NextResponse.json(v, { headers: { "Cache-Control": v.source !== "none" ? "public, max-age=3600, s-maxage=86400" : "public, max-age=3600" } });
