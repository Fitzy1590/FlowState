import type { PillarId } from "../pillars";
import { createTmdbProvider, type TmdbRef } from "./tmdb";
import { createIgdbProvider } from "./igdb";
import { getJson, isObj, safeImage } from "./shared";

export type PreviewSource = { kind: "youtube"; id: string } | { kind: "audio"; url: string; title?: string; clip?: number } | { kind: "spotify"; url: string } | { kind: "none" };
const NONE: PreviewSource = { kind: "none" };
const AUDIO_HOST = /(^|\.)(mzstatic\.com|itunes\.apple\.com)$/;

/** iTunes Search previewUrl (30 s clip). Field name and audiobook support unverified live. */
/** Spotify client-credentials token, or null on any failure. */
async function spotifyToken(env: Record<string, string | undefined>, doFetch: typeof fetch): Promise<string | null> {
  const basic = Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const t = await doFetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials", signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return isObj(t) && typeof t.access_token === "string" ? t.access_token : null;
}

/** Spotify's own embed player for a show (Spotify serves the audio; nothing is ripped or re-hosted). Show id from search, market AU. */
async function spotifyShowEmbed(title: string, env: Record<string, string | undefined>, doFetch: typeof fetch): Promise<PreviewSource> {
  const tok = await spotifyToken(env, doFetch);
  if (!tok) return NONE;
  const q = new URLSearchParams({ q: title.slice(0, 250), type: "show", market: "AU", limit: "5" });
  const j = await doFetch(`https://api.spotify.com/v1/search?${q}`, { headers: { Authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const rows = isObj(j) && isObj(j.shows) && Array.isArray(j.shows.items) ? j.shows.items.filter(isObj) : [];
  const n = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9]+/g, "") : "");
  const hit = rows.find((r) => n(r.name) === n(title)) ?? rows[0];
  const id = hit && typeof hit.id === "string" && /^[A-Za-z0-9]{10,30}$/.test(hit.id) ? hit.id : null;
  return id ? { kind: "spotify", url: `https://open.spotify.com/embed/show/${id}` } : NONE;
}

/** Latest episode audio straight from the publisher's own feed host (what any podcast app plays), found by iTunes lookup.
 *  episodeUrl / trackName / collectionId are not in Apple's Search API docs: UNVERIFIED live, read defensively. */
async function latestEpisode(title: string, itunesId: string | null, doFetch: typeof fetch): Promise<PreviewSource> {
  let id = itunesId;
  if (!id) {
    const s = await getJson(doFetch, `https://itunes.apple.com/search?${new URLSearchParams({ term: title, media: "podcast", entity: "podcast", limit: "5", country: "AU" })}`, 5000);
    const want = title.toLowerCase();
    const hit = isObj(s) && Array.isArray(s.results) ? s.results.filter(isObj).find((r) => String(r.collectionName).toLowerCase() === want) : undefined;
    id = hit && typeof hit.collectionId === "number" ? String(hit.collectionId) : null;
  }
  if (!id) return NONE;
  const j = await getJson(doFetch, `https://itunes.apple.com/lookup?${new URLSearchParams({ id, media: "podcast", entity: "podcastEpisode", limit: "5", country: "AU" })}`, 6000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  for (const r of rows) {
    const url = typeof r.episodeUrl === "string" ? r.episodeUrl : null;
    if (r.wrapperType === "podcastEpisode" && url && /^https:\/\//.test(url)) return { kind: "audio", url, title: typeof r.trackName === "string" ? r.trackName : undefined, clip: 60 };
  }
  return NONE;
}

/** Most popular track by this artist (Spotify search returns a popularity score 0-100). Null on any failure. */
async function spotifyTopTrack(artist: string, env: Record<string, string | undefined>, doFetch: typeof fetch): Promise<string | null> {
  const basic = Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const t = await doFetch("https://accounts.spotify.com/api/token", { method: "POST", headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=client_credentials", signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!isObj(t) || typeof t.access_token !== "string") return null;
  const q = new URLSearchParams({ q: `artist:"${artist}"`, type: "track", market: "AU", limit: "20" });
  const j = await doFetch(`https://api.spotify.com/v1/search?${q}`, { headers: { Authorization: `Bearer ${t.access_token}` }, signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const items = isObj(j) && isObj(j.tracks) && Array.isArray(j.tracks.items) ? j.tracks.items.filter(isObj) : [];
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "");
  const mine = items.filter((tr) => Array.isArray(tr.artists) && tr.artists.some((a) => isObj(a) && typeof a.name === "string" && norm(a.name) === norm(artist)));
  const best = mine.sort((a, b) => (typeof b.popularity === "number" ? b.popularity : 0) - (typeof a.popularity === "number" ? a.popularity : 0))[0];
  return best && typeof best.name === "string" ? best.name : null;
}

async function itunesAudio(pillar: PillarId, title: string, doFetch: typeof fetch, track?: string): Promise<PreviewSource> {
  const [media, entity] = pillar === "music" ? ["music", "song"] : ["audiobook", "audiobook"];
  // Music titles are "Artist - Album": search songs by both words, then prefer tracks from that album.
  const [artist, album] = pillar === "music" && title.includes(" - ") ? [title.split(" - ")[0], title.split(" - ").slice(1).join(" - ")] : ["", title];
  const q = new URLSearchParams({ term: `${artist} ${album}`.trim(), media, entity, limit: "25", country: "AU" });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 5000);
  const all = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  const n = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9]+/g, "") : "");
  // A bare artist name (no " - ") plays one of that artist's top tracks.
  if (track) {
    // Prefer the exact track by this artist; the iTunes clip is a 30 s excerpt, usually the most recognisable section.
    const want = (v: unknown) => (typeof v === "string" ? v.toLowerCase().replace(/[^a-z0-9]+/g, "") : "");
    const hit = all.find((r) => want(r.trackName) === want(track) && want(r.artistName) === want(artist));
    const url = hit ? safeImage(hit.previewUrl, AUDIO_HOST) : null;
    if (url) return { kind: "audio", url };
  }
  const rows = pillar === "music" && !artist ? [...all.filter((r) => n(r.artistName) === n(album)), ...all] : pillar === "music" ? [...all.filter((r) => n(r.collectionName) === n(album)), ...all.filter((r) => n(r.artistName) === n(artist)), ...all] : all;
  for (const r of rows) {
    const url = safeImage(r.previewUrl, AUDIO_HOST);
    if (url) return { kind: "audio", url };
  }
  return NONE;
}

/** Real preview for a title, or `none`. Movies/shows: TMDB trailer. Games: IGDB video. Music/audiobooks: iTunes clip. */
export async function findPreview(pillar: PillarId, title: string, env: Record<string, string | undefined> = process.env, doFetch: typeof fetch = fetch, ref: TmdbRef | null = null, itunesId: string | null = null): Promise<PreviewSource> {
  try {
    if ((pillar === "movies" || pillar === "shows" || pillar === "anime" || pillar === "documentaries") && env.TMDB_READ_TOKEN) {
      const id = await createTmdbProvider({ token: env.TMDB_READ_TOKEN, fetch: doFetch }).trailerKey(pillar, title, ref);
      return id ? { kind: "youtube", id } : NONE;
    }
    if (pillar === "games" && env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET) {
      const id = await createIgdbProvider({ clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET, fetch: doFetch }).videoId(title);
      return id ? { kind: "youtube", id } : NONE;
    }
    if (pillar === "music" && !title.includes(" - ") && env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET) {
      const top = await spotifyTopTrack(title, env, doFetch);
      if (top) return await itunesAudio("music", `${title} - ${top}`, doFetch, top);
    }
    if (pillar === "podcasts") {
      const ep = await latestEpisode(title, itunesId, doFetch);
      if (ep.kind !== "none") return ep;
      return env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET ? await spotifyShowEmbed(title, env, doFetch) : NONE;
    }
    if (pillar === "music" || pillar === "audiobooks") return await itunesAudio(pillar, title, doFetch);
  } catch { /* fall through */ }
  return NONE;
}
