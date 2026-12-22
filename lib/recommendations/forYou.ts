import type { MockItem } from "../mockCatalog";
import { matchScore, type TasteVector } from "../onboardingEngine";
import { similarity } from "./crossMediaEngine";
import { dropWeak, type SwipeEvent } from "../swipeEngine";

export type Rec = { item: MockItem; score: number; reason: string };

/** Top unswiped items by match score. Reason: the liked title that overlaps most, else the strongest shared taste tags. Pure. */
export function recommend(items: MockItem[], taste: TasteVector, events: SwipeEvent[], known: MockItem[], n = 12): Rec[] {
  const seen = new Set(events.map((e) => e.itemId));
  const byId = new Map(known.map((i) => [i.id, i]));
  const liked = events.filter((e) => e.action === "like").map((e) => byId.get(e.itemId)).filter((i): i is MockItem => !!i);
  const scored = items
    .filter((i) => !seen.has(i.id))
    .map((item) => ({ item, score: matchScore(taste, item) }))
    .filter((x) => x.score > 0) // recommended titles must share a liked tag: never 0%
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  const strong = dropWeak(scored, seen.size);
  const top = strong.slice(0, n);
  // Every 5th slot is an exploration pick from further down the ranking, so the row does not collapse onto one taste.
  const rest = strong.slice(n);
  for (let k = 4; k < top.length && rest.length; k += 5) top[k] = rest.splice(Math.floor(((k * 2654435761) >>> 0) % rest.length), 1)[0];
  return top.map(({ item, score }) => {
      const best = liked.map((l) => ({ l, s: similarity(l, item) })).sort((a, b) => b.s - a.s)[0];
      if (best && best.s > 0) return { item, score, reason: `Because you liked ${best.l.title}` };
      const tags = item.tags.filter((t) => (taste[t] ?? 0) > 0).sort((a, b) => (taste[b] ?? 0) - (taste[a] ?? 0)).slice(0, 2);
      return { item, score, reason: tags.length ? `Matches your taste for ${tags.join(" and ")}` : "Something new to try" };
    });
}
