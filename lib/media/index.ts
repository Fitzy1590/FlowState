import type { PillarId } from "../pillars";
import { NO_META, type MediaMeta, type MetadataProvider } from "./metadata";
import { createTmdbProvider } from "./tmdb";
import { createItunesProvider } from "./itunes";
import { createGoogleBooksProvider } from "./googlebooks";
import { createRawgProvider } from "./rawg";
import { createIgdbProvider } from "./igdb";
import { createSpotifyProvider } from "./spotify";

/** Providers available with the current env. Music, audiobooks and books need no key; TMDB and RAWG do. */
export function activeProviders(env: Record<string, string | undefined> = process.env): MetadataProvider[] {
  const list: MetadataProvider[] = [];
  // First match wins: Spotify (when keyed) takes music and audiobooks, iTunes is the keyless fallback.
  if (env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET) list.push(createSpotifyProvider({ clientId: env.SPOTIFY_CLIENT_ID, clientSecret: env.SPOTIFY_CLIENT_SECRET }));
  list.push(createItunesProvider(), createGoogleBooksProvider({ key: env.GOOGLE_BOOKS_KEY }));
  if (env.TMDB_READ_TOKEN) list.push(createTmdbProvider({ token: env.TMDB_READ_TOKEN }));
  // Games: IGDB first (official, free for non-commercial), RAWG as fallback.
  if (env.IGDB_CLIENT_ID && env.IGDB_CLIENT_SECRET) list.push(createIgdbProvider({ clientId: env.IGDB_CLIENT_ID, clientSecret: env.IGDB_CLIENT_SECRET }));
  if (env.RAWG_API_KEY) list.push(createRawgProvider({ key: env.RAWG_API_KEY }));
  return list;
}

export async function lookupMeta(providers: MetadataProvider[], pillar: PillarId, title: string): Promise<MediaMeta> {
  // Try each provider that supports the pillar in order; fall through when one finds nothing.
  for (const p of providers.filter((x) => x.supports(pillar))) {
    const m = await p.lookup(pillar, title);
    if (m.source !== "none") return m;
  }
  return NO_META;
}
