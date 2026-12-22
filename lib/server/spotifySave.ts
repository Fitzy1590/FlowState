import { splitTitle } from "../spotifyTaste";
import { norm } from "../media/shared";

export type SaveResult = { status: number; body: { ok?: true; saved?: "album" | "artist"; error?: string; reconnect?: true } };
type Found = { id?: string; name?: string; artists?: { name?: string }[] };

/** Turns a Spotify failure into a message the user can act on, keeping Spotify's own wording. */
async function refused(res: Response | null): Promise<SaveResult> {
  if (!res) return { status: 502, body: { error: "Spotify did not respond. Try again." } };
  const text = await res.text().catch(() => "");
  let why = text;
  try { why = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? text; } catch { /* plain-text body */ }
  console.error("spotify save refused", res.status, why.slice(0, 300));
  const hint = res.status === 403 ? " Check your account is under User Management in the Spotify dashboard and the app owner has Premium."
    : res.status === 429 ? " Wait a minute, then try again." : "";
  return { status: 502, body: { error: `Spotify rejected it (${res.status}${why ? `: ${why.trim().slice(0, 120)}` : ""}).${hint}` } };
}

/**
 * "Artist - Album" titles save the album; a bare title is an artist card and follows the artist.
 * GET /v1/search, then PUT /v1/me/library?uris=... (albums: user-library-modify, artists: user-follow-modify).
 */
export async function saveToSpotify(token: string, scope: string, title: string, doFetch: typeof fetch = fetch): Promise<SaveResult> {
  const parts = splitTitle(title);
  const kind = parts ? "album" : "artist";
  if (!parts && !scope.split(" ").includes("user-follow-modify"))
    return { status: 403, body: { error: "Reconnect Spotify to allow following artists.", reconnect: true } };
  const headers = { Authorization: `Bearer ${token}` };
  const q = parts ? `album:${parts.album} artist:${parts.artist}` : title;
  const s = await doFetch(`https://api.spotify.com/v1/search?${new URLSearchParams({ q, type: kind, limit: "5" })}`, { headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!s?.ok) return refused(s);
  const j = (await s.json()) as { albums?: { items?: Found[] }; artists?: { items?: Found[] } };
  const items = (parts ? j.albums : j.artists)?.items ?? [];
  const hit = parts
    ? items.find((a) => a.id && norm(a.name ?? "") === norm(parts.album) && a.artists?.some((x) => norm(x.name ?? "") === norm(parts.artist)))
      ?? items.find((a) => a.id && norm(a.name ?? "").includes(norm(parts.album).slice(0, 12)))
    : items.find((a) => a.id && norm(a.name ?? "") === norm(title));
  if (!hit?.id) return { status: 404, body: { error: `Couldn't find this ${kind} on Spotify.` } };
  const p = await doFetch(`https://api.spotify.com/v1/me/library?${new URLSearchParams({ uris: `spotify:${kind}:${hit.id}` })}`, { method: "PUT", headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!p?.ok) return refused(p);
  return { status: 200, body: { ok: true, saved: kind } };
}
