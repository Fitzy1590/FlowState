import type { PillarId } from "../pillars";

export type PreviewKind = "trailer" | "track" | "excerpt" | "narration" | "episode";

export const previewKind: Record<PillarId, PreviewKind> = {
  movies: "trailer", shows: "trailer", anime: "trailer", documentaries: "trailer", music: "track", games: "trailer", books: "excerpt", audiobooks: "narration", podcasts: "episode",
};
