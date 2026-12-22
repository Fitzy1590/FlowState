import type { TasteVector } from "./onboardingEngine";

/** Fold tag weights from a Spotify import into the taste vector (creating it if none). Adds `strength` of total weight (about 8 likes at 2), shared out by tag, on the same scale as swipes. Pure. */
export function seedTaste(taste: TasteVector | null, tagWeights: Record<string, number>, strength = 2): TasteVector {
  const next: TasteVector = { ...(taste ?? {}) };
  const total = Object.values(tagWeights).reduce((a, b) => a + b, 0);
  if (total <= 0) return taste ?? {};
  for (const [t, w] of Object.entries(tagWeights)) next[t] = (next[t] ?? 0) + (strength * w) / total;
  return next;
}

/** Spotify-style "Artist - Album" title into parts. */
export function splitTitle(title: string): { artist: string; album: string } | null {
  const i = title.indexOf(" - ");
  return i > 0 ? { artist: title.slice(0, i).trim(), album: title.slice(i + 3).trim() } : null;
}
