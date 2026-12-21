import type { MockItem } from "./mockCatalog";
import { matchScore, type TasteVector } from "./onboardingEngine";

export type SwipeAction = "like" | "pass" | "preview";
export type SwipeEvent = { itemId: string; action: SwipeAction; ts: number };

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
export function adjustTaste(taste: TasteVector, tags: string[], action: SwipeAction): TasteVector {
  const w = WEIGHT[action];
  if (w === 0) return taste;
  const next: TasteVector = { ...taste };
  for (const t of tags) next[t] = (next[t] ?? 0) + w;
  return next;
}

/** Rebuild a taste vector from full history: base plus every like/pass whose item tags are known. Pure. */
export function rebuildTaste(base: TasteVector, events: SwipeEvent[], tagsById: Map<string, string[]>): TasteVector {
  const last = new Map<string, SwipeAction>();
  for (const e of events) if (e.action !== "preview") last.set(e.itemId, e.action);
  let t = { ...base };
  for (const [id, action] of last) t = adjustTaste(t, tagsById.get(id) ?? [], action);
  return t;
}

/** Unswiped items, best match first. */
export function queue(items: MockItem[], taste: TasteVector, seen: Set<string>): MockItem[] {
  return items
    .filter((i) => !seen.has(i.id))
    .map((i) => ({ i, s: matchScore(taste, i) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.i);
}

export const SWIPE_STORAGE = "fs-swipes";
