import type { MockItem } from "../mockCatalog";
import { matchScore, vocabOf, MATURE_AT, MATURE_MIN, type TasteVector } from "../onboardingEngine";
import type { SwipeEvent } from "../swipeEngine";

/** Built-up profile: MATURE_AT rated titles. Below it, nothing is filtered. From it, titles under MATURE_MIN % are not normal picks. */
export { MATURE_AT as ESTABLISHED_AFTER, MATURE_MIN as MIN_MATCH };
/** Every Nth slot is an exploration pick from below the bar. Always flagged, never shown with a percentage. */
export const EXPLORE_EVERY = 10;

export type Ranked = { item: MockItem; score: number; explore: boolean };

export const isEstablished = (events: SwipeEvent[]) => events.filter((e) => e.action !== "preview").length >= MATURE_AT;

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Rank unseen items by match. No randomness: the same profile and the same titles always give the same order.
 * Young profile: everything, best first. Established profile: only titles at or above MIN_MATCH, with every EXPLORE_EVERY-th slot
 * filled by a deterministic exploration pick from below the bar (flagged `explore`). Titles below the bar only follow once the
 * strong ones run out, so the deck never empties early. Pure. */
export function curate(items: MockItem[], taste: TasteVector, seen: Set<string>, established: boolean, vocab: Set<string> = vocabOf(items), because?: Map<string, string>): Ranked[] {
  // Titles related to something you liked come first, in the order the feed supplies them (spread across your likes).
  const rel: Ranked[] = because ? items.filter((i) => !seen.has(i.id) && because.has(i.id)).map((item) => ({ item, score: Math.max(MATURE_MIN, matchScore(taste, item, vocab)), explore: false })) : [];
  const all = items
    .filter((i) => !seen.has(i.id) && !because?.has(i.id))
    .map((item) => ({ item, score: matchScore(taste, item, vocab), explore: false }))
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title) || (a.item.id < b.item.id ? -1 : 1));
  if (!established) return [...rel, ...all];
  const strong = [...rel, ...all.filter((r) => r.score >= MATURE_MIN)];
  const weak = all.filter((r) => r.score < MATURE_MIN);
  const pick = [...weak].sort((a, b) => hash(`${seen.size}:${a.item.id}`) - hash(`${seen.size}:${b.item.id}`));
  const out: Ranked[] = [];
  const used = new Set<string>();
  let si = 0, ei = 0;
  while (si < strong.length) {
    if (out.length % EXPLORE_EVERY === EXPLORE_EVERY - 1 && ei < pick.length) { out.push({ ...pick[ei], explore: true }); used.add(pick[ei].item.id); ei++; }
    else out.push(strong[si++]);
  }
  for (const w of weak) if (!used.has(w.item.id)) out.push(w);
  return out;
}
