import { NextResponse } from "next/server";
import { currentUser, limited, recordAttempt } from "@/lib/server/auth";
import { accessToken, sameOrigin } from "@/lib/server/spotifyAuth";
import { tagsFor } from "@/lib/media/musicCatalog";
import { getJson, isObj, str } from "@/lib/media/shared";

export const runtime = "nodejs";
export const maxDuration = 30;

const nameList = (j: unknown, pick: (x: Record<string, unknown>) => unknown): string[] => {
  const items = isObj(j) && Array.isArray(j.items) ? j.items : [];
  return items.flatMap((x) => (isObj(x) ? [pick(x)] : [])).flatMap((a) => (Array.isArray(a) ? a : [a])).flatMap((a) => (isObj(a) && str(a.name) ? [str(a.name)!] : []));
};

// Reads: GET /v1/me/top/artists (user-top-read), /v1/me/albums and /v1/me/tracks (user-library-read). Endpoints are fetched
// independently, so one being unavailable (Spotify trimmed several in Feb 2026) only shrinks the sample. Genre per artist
// comes from artist.genres when Spotify returns it, else from an iTunes album lookup (keyless).
export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  const u = await currentUser().catch(() => null);
  if (!u) return NextResponse.json({ error: "sign in required" }, { status: 401 });
  const k = `spimport:${u.id}`;
  if (await limited(k, 6, 60)) return NextResponse.json({ error: "slow down" }, { status: 429 });
  await recordAttempt(k);
  const token = await accessToken(u.id).catch(() => null);
  if (!token) return NextResponse.json({ error: "not connected" }, { status: 409 });
  const h = { Authorization: `Bearer ${token}` };
  const get = (p: string) => getJson(fetch, `https://api.spotify.com/v1${p}`, 8000, h);
  const [top, albums, tracks] = await Promise.all([get("/me/top/artists?time_range=medium_term&limit=30"), get("/me/albums?limit=50"), get("/me/tracks?limit=50")]);

  const weight = new Map<string, number>();
  const bump = (n: string, w: number) => weight.set(n, (weight.get(n) ?? 0) + w);
  const genres = new Map<string, string>();
  const topItems = isObj(top) && Array.isArray(top.items) ? top.items : [];
  for (const a of topItems) if (isObj(a) && str(a.name)) { bump(str(a.name)!, 3); if (Array.isArray(a.genres) && a.genres.length) genres.set(str(a.name)!, a.genres.join(" ")); }
  for (const n of nameList(albums, (x) => (isObj(x.album) ? x.album.artists : null))) bump(n, 1);
  for (const n of nameList(tracks, (x) => (isObj(x.track) ? x.track.artists : null))) bump(n, 1);

  const artists = [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  await Promise.all(artists.filter(([n]) => !genres.has(n)).map(async ([n]) => {
    const j = await getJson(fetch, `https://itunes.apple.com/search?${new URLSearchParams({ term: n, media: "music", entity: "album", country: "AU", limit: "1" })}`, 5000);
    const g = isObj(j) && Array.isArray(j.results) && isObj(j.results[0]) ? str(j.results[0].primaryGenreName) : null;
    if (g) genres.set(n, g);
  }));

  const tags: Record<string, number> = {};
  let used = 0;
  for (const [n, w] of artists) {
    const g = genres.get(n);
    if (!g) continue;
    used++;
    for (const t of tagsFor(g)) tags[t] = (tags[t] ?? 0) + w;
  }
  return NextResponse.json({ artists: artists.length, matched: used, tags, names: artists.slice(0, 12).map(([n]) => n) });
}
