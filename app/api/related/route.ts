import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import type { MockItem } from "@/lib/mockCatalog";
import { tmdbSection } from "@/lib/media/catalog";
import { createIgdbProvider } from "@/lib/media/igdb";
import { relatedMusic } from "@/lib/media/musicCatalog";
import { relatedPodcasts } from "@/lib/media/podcastCatalog";
import { relatedBooks } from "@/lib/media/bookCatalog";
import { keepItem } from "@/lib/media/language";

export const runtime = "nodejs";

const TTL = 6 * 3600_000;
const cache = new Map<string, { exp: number; items: MockItem[] }>();

async function related(pillar: string, id: string, title: string, by: string, genre: string): Promise<MockItem[]> {
  if (pillar === "movies" || pillar === "shows" || pillar === "anime" || pillar === "documentaries") {
    const m = /^tmdb-[a-z]+-(tv-)?(\d{1,9})$/.exec(id), token = process.env.TMDB_READ_TOKEN;
    return m && token ? tmdbSection(token, pillar, "Popular", 1, { id: Number(m[2]), tv: !!m[1] || pillar === "shows" || pillar === "anime" }) : [];
  }
  if (pillar === "games") {
    const m = /^igdb-games-(\d{1,9})$/.exec(id), clientId = process.env.IGDB_CLIENT_ID, clientSecret = process.env.IGDB_CLIENT_SECRET;
    return m && clientId && clientSecret ? createIgdbProvider({ clientId, clientSecret }).similar(Number(m[1])) : [];
  }
  if (pillar === "music") return relatedMusic(id.startsWith("itunes-artist-") ? title : title.split(" - ")[0]);
  if (pillar === "podcasts") return relatedPodcasts(by, genre);
  if (pillar === "books" || pillar === "audiobooks") return relatedBooks(pillar, by, genre, { key: process.env.GOOGLE_BOOKS_KEY });
  return [];
}

export async function GET(req: Request) {
  if (!allow(`related:${ip(req)}`, 120, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const [pillar, id, title, by, genre] = ["pillar", "id", "title", "by", "genre"].map((k) => (sp.get(k) ?? "").slice(0, 120).replace(/["\\]/g, " "));
  if (!pillar || !id) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const key = JSON.stringify([pillar, id, title, by, genre]);
  let hit = cache.get(key);
  if (!hit || hit.exp < Date.now()) {
    const items = (await related(pillar, id, title, by, genre).catch(() => [])).filter(keepItem);
    hit = { exp: Date.now() + (items.length ? TTL : 60_000), items };
    if (cache.size > 2000) cache.clear();
    cache.set(key, hit);
  }
  return NextResponse.json({ items: hit.items }, { headers: { "Cache-Control": hit.items.length ? "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" : "no-store" } });
}
