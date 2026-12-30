import { NextResponse } from "next/server";
import { allow, ip } from "@/lib/server/rateLimit";
import { pillars } from "@/lib/pillars";
import { findScores, type Score } from "@/lib/media/scores";
import { readScores, saveScores } from "@/lib/media/scoreCache";

export const runtime = "nodejs";

const HIT_TTL = 24 * 3600_000;
const MISS_TTL = 5 * 60_000;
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
  // Anime keeps its own key: it carries the AniList score that a plain tv: or movie: entry lacks.
  const key = ref ? (pillar === "anime" ? `anime:${ref[0]}` : ref[0]) : `${pillar}:${title.toLowerCase()}:${year ?? ""}`;
  const hit = cache.get(key);
  if (hit && hit.exp > Date.now()) return reply(hit.v);
  let p = inflight.get(key);
  if (!p) {
    p = readScores(key)
      .then(async (saved) => {
        if (saved) return saved;
        const found = await findScores(pillar as never, title, year, process.env, fetch, tmdb);
        await saveScores(key, found);
        return found;
      })
      .finally(() => inflight.delete(key));
    inflight.set(key, p);
  }
  const v = await p;
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, { exp: Date.now() + (v.length ? HIT_TTL : MISS_TTL), v });
  return reply(v);
}

/** Empty results are never cached by the browser, so scores come back as soon as a source recovers. */
const reply = (v: Score[]) => NextResponse.json({ scores: v }, { headers: { "Cache-Control": v.length ? "public, max-age=3600, s-maxage=86400" : "no-store" } });
