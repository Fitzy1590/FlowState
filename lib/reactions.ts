import type { MockItem } from "./mockCatalog";
import { STORAGE, type TasteVector } from "./onboardingEngine";
import { SWIPE_STORAGE, adjustTaste, type SwipeEvent } from "./swipeEngine";

export type Reaction = "like" | "pass" | null;
export const TASTE_EVENT = "fs-taste-changed";

const read = <T,>(key: string, fallback: T): T => {
  try { const v = localStorage.getItem(key); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; }
};

/** Latest like/pass recorded for an item, or null. */
export function getReaction(itemId: string): Reaction {
  const ev = read<SwipeEvent[]>(SWIPE_STORAGE, []).filter((e) => e.itemId === itemId && e.action !== "preview").pop();
  return ev ? (ev.action as Reaction) : null;
}

/** Undo an earlier action's pull on the taste vector (approximate: the vector is re-normalised after each step). */
function undoTaste(taste: TasteVector, tags: string[], action: "like" | "pass"): TasteVector {
  return adjustTaste(taste, tags, action === "like" ? "pass" : "like");
}

/** Set or clear a like/dislike. Replaces any earlier reaction to the same item. Pressing the same state again clears it. */
export function toggleReaction(item: Pick<MockItem, "id" | "tags">, want: "like" | "pass"): Reaction {
  let taste = read<TasteVector | null>(STORAGE.taste, null);
  if (!taste) return getReaction(item.id);
  let events = read<SwipeEvent[]>(SWIPE_STORAGE, []);
  const prev = getReaction(item.id);
  if (prev) {
    taste = undoTaste(taste, item.tags, prev);
    events = events.filter((e) => e.itemId !== item.id);
  }
  const next: Reaction = prev === want ? null : want;
  if (next) {
    taste = adjustTaste(taste, item.tags, next);
    events = [...events, { itemId: item.id, action: next, ts: Date.now() }];
  }
  localStorage.setItem(STORAGE.taste, JSON.stringify(taste));
  localStorage.setItem(SWIPE_STORAGE, JSON.stringify(events));
  window.dispatchEvent(new Event(TASTE_EVENT));
  return next;
}
