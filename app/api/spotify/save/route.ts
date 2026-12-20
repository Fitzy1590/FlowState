import { NextResponse } from "next/server";
import { currentUser, limited, recordAttempt } from "@/lib/server/auth";
import { accessToken, sameOrigin } from "@/lib/server/spotifyAuth";
import { splitTitle } from "@/lib/spotifyTaste";
import { norm } from "@/lib/media/shared";

export const runtime = "nodejs";

// Save an album to the user's Spotify library. Contract (developer.spotify.com reference): GET /v1/search?type=album,
// then PUT /v1/me/library?uris=spotify:album:<id> (scope user-library-modify), 200 with empty body.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const title = ((await req.json().catch(() => null)) as { title?: unknown } | null)?.title;
  const parts = typeof title === "string" && title.length <= 200 ? splitTitle(title) : null;
  if (!parts) return NextResponse.json({ error: "bad title" }, { status: 400 });
  const k = `spsave:${u.id}`;
  if (await limited(k, 30, 10)) return NextResponse.json({ error: "slow down" }, { status: 429 });
  await recordAttempt(k);
  const token = await accessToken(u.id).catch(() => null);
  if (!token) return NextResponse.json({ error: "not connected" }, { status: 409 });
  const auth = { Authorization: `Bearer ${token}` };
  const s = await fetch(`https://api.spotify.com/v1/search?${new URLSearchParams({ q: `album:${parts.album} artist:${parts.artist}`, type: "album", limit: "5" })}`, { headers: auth, signal: AbortSignal.timeout(8000) }).catch(() => null);
  const j = s?.ok ? ((await s.json()) as { albums?: { items?: { id?: string; name?: string; artists?: { name?: string }[] }[] } }) : null;
  const hit = j?.albums?.items?.find((a) => a.id && norm(a.name ?? "") === norm(parts.album) && a.artists?.some((x) => norm(x.name ?? "") === norm(parts.artist)))
    ?? j?.albums?.items?.find((a) => a.id && norm(a.name ?? "").includes(norm(parts.album).slice(0, 12)));
  if (!hit?.id) return NextResponse.json({ error: "not found on Spotify" }, { status: 404 });
  const p = await fetch(`https://api.spotify.com/v1/me/library?${new URLSearchParams({ uris: `spotify:album:${hit.id}` })}`, { method: "PUT", headers: auth, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!p?.ok) return NextResponse.json({ error: "Spotify refused the save", status: p?.status ?? 0 }, { status: 502 });
  return NextResponse.json({ ok: true });
}
