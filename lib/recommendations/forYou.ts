import type { MockItem } from "../mockCatalog";
import type { TasteVector } from "../onboardingEngine";
import { curate, isEstablished, MIN_MATCH } from "./curate";
import { similarity } from "./crossMediaEngine";
import type { SwipeEvent } from "../swipeEngine";

export type Rec = { item: MockItem; score: number; reason: string; explore: boolean };

/** Top unseen items by match score (deterministic, see curate). A built-up profile gets only strong matches plus flagged exploration picks. Titles with no overlap with your taste are never listed. Reason: the liked title that overlaps most, else the strongest shared taste tags. Pure. */
export function recommend(items: MockItem[], taste: TasteVector, events: SwipeEvent[], known: MockItem[], n = 12, vocab?: Set<string>, because?: Map<string, string>): Rec[] {
  const seen = new Set(events.map((e) => e.itemId));
  const byId = new Map(known.map((i) => [i.id, i]));
  const liked = events.filter((e) => e.action === "like").map((e) => byId.get(e.itemId)).filter((i): i is MockItem => !!i);
  const established = isEstablished(events);
  return curate(items, taste, seen, established, vocab, because)
    .filter((r) => r.score > 0 && (!established || r.explore || r.score >= MIN_MATCH))
    .slice(0, n)
    .map(({ item, score, explore }) => {
      if (explore) return { item, score, explore, reason: "Exploration pick: outside your usual taste" };
      const source = because?.get(item.id);
      if (source) return { item, score, explore, reason: `Because you liked ${source}` };
      const best = liked.map((l) => ({ l, s: similarity(l, item) })).sort((a, b) => b.s - a.s)[0];
      if (best && best.s > 0) return { item, score, explore, reason: `Because you liked ${best.l.title}` };
      const tags = item.tags.filter((t) => (taste[t] ?? 0) > 0).sort((a, b) => (taste[b] ?? 0) - (taste[a] ?? 0)).slice(0, 2);
      return { item, score, explore, reason: tags.length ? `Matches your taste for ${tags.join(" and ")}` : "Something new to try" };
    });
}
