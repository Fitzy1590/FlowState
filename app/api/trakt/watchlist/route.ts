import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { TRAKT_API, accessToken, isConnected, traktConfigured } from "@/lib/server/trakt";
import { allow, ip } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!traktConfigured()) return NextResponse.json({ configured: false, connected: false });
  const u = await currentUser().catch(() => null);
  return NextResponse.json({ configured: true, connected: u ? await isConnected(u.id).catch(() => false) : false, signedIn: Boolean(u) });
}

/** Body: { pillar: "movies"|"shows", tmdbId: number }. Idempotent: Trakt ignores items already on the watchlist. */
export async function POST(req: Request) {
  if (!allow(`trakt:${ip(req)}`, 60, 60_000)) return NextResponse.json({ error: "slow down" }, { status: 429 });
  if (!traktConfigured()) return NextResponse.json({ error: "trakt not configured" }, { status: 503 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const b = (await req.json().catch(() => null)) as { pillar?: string; tmdbId?: number } | null;
  if (!b || (b.pillar !== "movies" && b.pillar !== "shows") || !Number.isInteger(b.tmdbId) || (b.tmdbId as number) <= 0) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const token = await accessToken(u.id);
  if (!token) return NextResponse.json({ error: "trakt not connected" }, { status: 409 });
  const entry = { ids: { tmdb: b.tmdbId } };
  const r = await fetch(`${TRAKT_API}/sync/watchlist`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "trakt-api-version": "2", "trakt-api-key": process.env.TRAKT_CLIENT_ID!, Authorization: `Bearer ${token}` },
    body: JSON.stringify(b.pillar === "movies" ? { movies: [entry] } : { shows: [entry] }),
    cache: "no-store",
  });
  if (!r.ok) return NextResponse.json({ error: "trakt rejected" }, { status: r.status === 401 ? 409 : 502 });
  const j = (await r.json().catch(() => ({}))) as { not_found?: { movies?: unknown[]; shows?: unknown[] } };
  if ((j.not_found?.movies?.length ?? 0) + (j.not_found?.shows?.length ?? 0) > 0) return NextResponse.json({ error: "not found on trakt" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
