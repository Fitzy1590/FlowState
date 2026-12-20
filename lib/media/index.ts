import type { PillarId } from "../pillars";
import { NO_META, type MediaMeta, type MetadataProvider } from "./metadata";
import { createTmdbProvider } from "./tmdb";
import { createItunesProvider } from "./itunes";
import { createGoogleBooksProvider } from "./googlebooks";
import { createRawgProvider } from "./rawg";

/** Providers available with the current env. Music, audiobooks and books need no key; TMDB and RAWG do. */
export function activeProviders(env: Record<string, string | undefined> = process.env): MetadataProvider[] {
  const list: MetadataProvider[] = [createItunesProvider(), createGoogleBooksProvider({ key: env.GOOGLE_BOOKS_KEY })];
  if (env.TMDB_READ_TOKEN) list.push(createTmdbProvider({ token: env.TMDB_READ_TOKEN }));
  if (env.RAWG_API_KEY) list.push(createRawgProvider({ key: env.RAWG_API_KEY }));
  return list;
}

export async function lookupMeta(providers: MetadataProvider[], pillar: PillarId, title: string): Promise<MediaMeta> {
  const p = providers.find((x) => x.supports(pillar));
  return p ? p.lookup(pillar, title) : NO_META;
}
