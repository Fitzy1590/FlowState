import type { MockItem } from "../mockCatalog";
import type { PillarId } from "../pillars";

export const PREVIEW_SECONDS = 30;
export type PreviewKind = "trailer" | "track" | "excerpt" | "narration" | "episode";
export type Preview = { kind: PreviewKind; url: string | null; seconds: number };

export const previewKind: Record<PillarId, PreviewKind> = {
  movies: "trailer", shows: "trailer", anime: "trailer", documentaries: "trailer", music: "track", games: "trailer", books: "excerpt", audiobooks: "narration", podcasts: "episode",
};

/** Implementations return provider-supplied URLs only. No ripping, no re-hosting. */
export interface PreviewProvider {
  get(item: MockItem): Promise<Preview>;
}

/** Mock: right kind, no media (`url: null`). The player shows a silent 30s timer. */
export const mockPreviewProvider: PreviewProvider = {
  async get(item) {
    return { kind: previewKind[item.pillar], url: null, seconds: PREVIEW_SECONDS };
  },
};

/** Position within a looping preview, seconds. Pure. */
export function loopPosition(elapsedMs: number, seconds = PREVIEW_SECONDS): number {
  return ((elapsedMs / 1000) % seconds + seconds) % seconds;
}
