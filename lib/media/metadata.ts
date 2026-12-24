import type { PillarId } from "../pillars";

export type MediaMeta = {
  source: "tmdb" | "spotify" | "itunes" | "googlebooks" | "rawg" | "igdb" | "none";
  poster: string | null; // absolute https URL
  backdrop?: string | null; // wide artwork without title text, when the source has one
  summary: string | null;
  year: number | null;
  rating: number | null; // 0-10 as reported by the source
};

export const NO_META: MediaMeta = { source: "none", poster: null, summary: null, year: null, rating: null };

/** Pillars a given provider can describe. */
export interface MetadataProvider {
  supports(pillar: PillarId): boolean;
  lookup(pillar: PillarId, title: string): Promise<MediaMeta>;
}
