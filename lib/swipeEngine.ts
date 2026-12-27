import type { MockItem } from "./mockCatalog";
import { matchScore, vocabOf, type TasteVector } from "./onboardingEngine";
import { scopeTags } from "./tasteScope";

export type SwipeAction = "like" | "pass" | "preview";
/** `tags` is saved with the rating so the profile can be rebuilt even after the item leaves the local cache. */
export type SwipeEvent = { itemId: string; action: SwipeAction; ts: number; tags?: string[]; pillar?: string; title?: string };

export const SWIPE_DISTANCE = 100; // px
export const SWIPE_VELOCITY = 500; // px/s

/** Map a drag release to an action. Pure. Up wins only when it dominates the horizontal drag. */
export function decide(dx: number, dy: number, vx = 0, vy = 0): SwipeAction | null {
  const upish = -dy > SWIPE_DISTANCE || -vy > SWIPE_VELOCITY;
  const sideish = Math.abs(dx) > SWIPE_DISTANCE || Math.abs(vx) > SWIPE_VELOCITY;
  if (upish && -dy > Math.abs(dx)) return "preview";
  if (sideish) return (dx !== 0 ? dx : vx) > 0 ? "like" : "pass";
  return null;
}

const WEIGHT: Record<SwipeAction, number> = { like: 0.25, pass: -0.15, preview: 0 };

/** Add (like) or subtract (pass) an item's tags to a running per-tag score. Returns a new vector. Scores accumulate, so history is kept; matchScore compares them relatively. */
export function adjustTaste(taste: TasteVector, tags: string[], action: SwipeAction, pillar?: string): TasteVector {
  if (pillar) tags = scopeTags(pillar, tags);
  const w = WEIGHT[action];
  if (w === 0) return taste;
  const next: TasteVector = { ...taste };
  for (const t of tags) next[t] = (next[t] ?? 0) + w;
  return next;
}

/** Exact inverse of adjustTaste for the same tags and action. */
export function revertTaste(taste: TasteVector, tags: string[], action: SwipeAction, pillar?: string): TasteVector {
  if (pillar) tags = scopeTags(pillar, tags);
  const w = WEIGHT[action];
  if (w === 0) return taste;
  const next: TasteVector = { ...taste };
  for (const t of tags) next[t] = (next[t] ?? 0) - w;
  return next;
}

/** Rebuild a taste vector from full history: base plus every like/pass whose item tags are known. Pure. */
export function rebuildTaste(base: TasteVector, events: SwipeEvent[], tagsById: Map<string, string[]>, pillarById: Map<string, string> = new Map()): TasteVector {
  const last = new Map<string, SwipeEvent>();
  for (const e of events) if (e.action !== "preview") last.set(e.itemId, e);
  let t = { ...base };
  for (const [id, e] of last) t = adjustTaste(t, e.tags ?? tagsById.get(id) ?? [], e.action, e.pillar ?? pillarById.get(id));
  return t;
}

/** Unswiped items, best match first. Ties break by title then id, so the same profile always gives the same order. See curate() for the built-up-profile filter. */
export function queue(items: MockItem[], taste: TasteVector, seen: Set<string>): MockItem[] {
  const vocab = vocabOf(items);
  return items
    .filter((i) => !seen.has(i.id))
    .map((i) => ({ i, s: matchScore(taste, i, vocab) }))
    .sort((a, b) => b.s - a.s || a.i.title.localeCompare(b.i.title) || (a.i.id < b.i.id ? -1 : 1))
    .map((x) => x.i);
}

export const SWIPE_STORAGE = "fs-swipes";

/** Ratings saved together share a time stamp, so one undo takes the whole group back. Returns how many the last save holds. */
export function lastGroup(events: SwipeEvent[]): number {
  const ts = events[events.length - 1]?.ts;
  let n = 0;
  while (n < events.length && events[events.length - 1 - n].ts === ts) n++;
  return n;
}
