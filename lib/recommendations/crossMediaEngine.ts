import { mockCatalog, type MockItem } from "../mockCatalog";
import type { PillarId } from "../pillars";

/** Jaccard overlap of tag sets, 0-1. Pure. */
export function similarity(a: Pick<MockItem, "tags">, b: Pick<MockItem, "tags">): number {
  const sa = new Set(a.tags);
  const shared = b.tags.filter((t) => sa.has(t)).length;
  const union = sa.size + new Set(b.tags).size - shared;
  return union === 0 ? 0 : shared / union;
}

/** Top-n items in `pillar` most similar to `item`, excluding itself. Zero-overlap items are dropped. */
export function similarIn(item: MockItem, pillar: PillarId, n = 5, catalog: MockItem[] = mockCatalog): MockItem[] {
  return catalog
    .filter((i) => i.pillar === pillar && i.id !== item.id)
    .map((i) => ({ i, s: similarity(item, i) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i.title.localeCompare(b.i.title))
    .slice(0, n)
    .map((x) => x.i);
}
