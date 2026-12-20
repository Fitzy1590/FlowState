import { mockCatalog, type MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import type { StreamQuality } from "@/components/StreamBadge";

// MOCK ONLY: deterministic stand-ins for real trending/popularity/rating feeds.
function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

export type Section = "Trending" | "Popular" | "Best";
export const sections: Section[] = ["Trending", "Popular", "Best"];

export function ranked(pillar: PillarId, section: Section): MockItem[] {
  return mockCatalog
    .filter((i) => i.pillar === pillar)
    .map((i) => ({ i, k: hash(`${section}:${i.id}`) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 8)
    .map((x) => x.i);
}

const qualities: StreamQuality[] = ["In Cinema", "4K UHD", "1080p HD", "720p"];
export function mockQuality(item: MockItem): StreamQuality | null {
  return item.pillar === "movies" || item.pillar === "shows" ? qualities[hash(item.id) % qualities.length] : null;
}
