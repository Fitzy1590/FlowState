import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import type { MockItem } from "@/lib/mockCatalog";
import { tmdbSection, docSubjectSection, DOC_SUBJECTS, type DocSubject, type SectionName } from "@/lib/media/catalog";
import { igdbSection } from "@/lib/media/igdb";
import { bookSection } from "@/lib/media/bookCatalog";
import { podcastSection } from "@/lib/media/podcastCatalog";
import { musicSection } from "@/lib/media/musicCatalog";
import { keepItem } from "@/lib/media/language";

export const runtime = "nodejs";

const SECTIONS: SectionName[] = ["Trending", "Popular", "Best"];
const TTL = 3600_000;
const cache = new Map<string, { exp: number; items: MockItem[] }>();
const inflight = new Map<string, Promise<MockItem[]>>();

export async function GET(req: Request) {
  if (!allow(`catalog:${ip(req)}`, 240, 60_000)) return NextResponse.json({ error: "too many requests" }, { status: 429 });
  const sp = new URL(req.url).searchParams;
  const pillar = sp.get("pillar") ?? "";
  const section = sp.get("section") as SectionName;
  const page = Math.max(1, Math.min(500, Math.floor(Number(sp.get("page") ?? "1")) || 1));
  const subject = sp.get("subject") ?? "";
  const isSubject = pillar === "documentaries" && (DOC_SUBJECTS as readonly string[]).includes(subject);
  if (!["movies", "shows", "anime", "documentaries", "games", "music", "books", "audiobooks", "podcasts"].includes(pillar) || (!isSubject && !SECTIONS.includes(section))) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const tmdb = process.env.TMDB_READ_TOKEN;
  const igdb = process.env.IGDB_CLIENT_ID && process.env.IGDB_CLIENT_SECRET ? { clientId: process.env.IGDB_CLIENT_ID, clientSecret: process.env.IGDB_CLIENT_SECRET } : null;
  const source = pillar === "music" || pillar === "books" || pillar === "audiobooks" || pillar === "podcasts" ? true : pillar === "games" ? igdb : tmdb; // music needs no key
  if (!source) return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "no-store" } });

  const key = isSubject ? `documentaries:subject:${subject}` : `${pillar}:${section}:${page}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return NextResponse.json({ items: hit.items }, { headers: { "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" } });
  let p = inflight.get(key);
  if (!p) {
    p = (isSubject ? docSubjectSection(tmdb!, subject as DocSubject) : pillar === "music" ? musicSection(section, page) : pillar === "podcasts" ? podcastSection(section, page) : pillar === "books" || pillar === "audiobooks" ? bookSection(pillar, section, page, { key: process.env.GOOGLE_BOOKS_KEY }) : pillar === "games" ? igdbSection(igdb!, section, page) : tmdbSection(tmdb!, pillar as "movies" | "shows" | "anime" | "documentaries", section, page)).finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  const items = (await p).filter(keepItem); // English-only rule
  // Failures (empty) are cached briefly so a bad upstream is not hammered.
  cache.set(key, { exp: Date.now() + (items.length ? TTL : 60_000), items });
  return NextResponse.json({ items }, { headers: { "Cache-Control": items.length ? "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400" : "no-store" } });
}
