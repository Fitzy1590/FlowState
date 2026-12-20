import type { PillarId } from "../pillars";
import { createTmdbProvider } from "./tmdb";
import { createIgdbProvider } from "./igdb";
import { getJson, isObj, safeImage } from "./shared";

export type PreviewSource = { kind: "youtube"; id: string } | { kind: "audio"; url: string } | { kind: "none" };
const NONE: PreviewSource = { kind: "none" };
const AUDIO_HOST = /(^|\.)(mzstatic\.com|itunes\.apple\.com)$/;

/** iTunes Search previewUrl (30 s clip). Field name and audiobook support unverified live. */
async function itunesAudio(pillar: PillarId, title: string, doFetch: typeof fetch): Promise<PreviewSource> {
  const [media, entity] = pillar === "music" ? ["music", "song"] : ["audiobook", "audiobook"];
  const q = new URLSearchParams({ term: title, media, entity, limit: "5", country: "AU" });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 5000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  for (const r of rows) {
    const url = safeImage(r.previewUrl, AUDIO_HOST);
    if (url) return { kind: "audio", url };
  }
  return NONE;
}

/** Real preview for a title, or `none`. Movies/shows: TMDB trailer. Games: IGDB video. Music/audiobooks: iTunes clip. */
export async function findPreview(pillar: PillarId, title: string, env: Record<string, string | undefined> = process.env, doFetch: typeof fetch = fetch): Promise<PreviewSource> {
  try {
    if ((pillar === "movies" || pillar === "shows") && env.TMDB_READ_TOKEN) {
      const id = await createTmdbProvider({ token: env.TMDB_READ_TOKEN, fetch: doFetch }).trailerKey(pillar, title);
      return id ? { kind: "youtube", id } : NONE;
    }
    if (pillar === "games" && env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET) {
      const id = await createIgdbProvider({ clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET, fetch: doFetch }).videoId(title);
      return id ? { kind: "youtube", id } : NONE;
    }
    if (pillar === "music" || pillar === "audiobooks") return await itunesAudio(pillar, title, doFetch);
  } catch { /* fall through */ }
  return NONE;
}
