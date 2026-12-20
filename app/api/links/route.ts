import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { resolveSpotifyLinks, type SpotifyLinks } from "@/lib/media/spotifyLinks";

export const runtime = "nodejs";

const TTL = 24 * 3600_000;
const MAX_ENTRIES = 1000;
const cache = new Map<string, { exp: number; v: SpotifyLinks }>();

export async function GET(req: Request) {
  if (!allow(`links:${ip(req)}`, 120, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const artist = (sp.get("artist") ?? "").trim();
  const album = (sp.get("album") ?? "").trim() || null;
  if (!artist || artist.length > 200 || (album && album.length > 200)) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const key = `${artist.toLowerCase()}|${album?.toLowerCase() ?? ""}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json(hit.v);
  const v = await resolveSpotifyLinks(artist, album, { id: process.env.SPOTIFY_CLIENT_ID, secret: process.env.SPOTIFY_CLIENT_SECRET });
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + TTL, v });
  return NextResponse.json(v);
}
