import type { MockItem } from "./mockCatalog";
import { STORAGE } from "./onboardingEngine";
import { readTaste } from "./tasteStore";
import { SWIPE_STORAGE, adjustTaste, revertTaste, type SwipeEvent } from "./swipeEngine";

export type Reaction = "like" | "pass" | null;
export const TASTE_EVENT = "fs-taste-changed";

let parsed: { raw: string | null; events: SwipeEvent[] } = { raw: null, events: [] };
/** Every tile asks for its reaction, so the history is parsed only when it changes. Treat the array as read-only. */
function history(): SwipeEvent[] {
  try {
    const raw = localStorage.getItem(SWIPE_STORAGE);
    if (raw !== parsed.raw) parsed = { raw, events: raw ? (JSON.parse(raw) as SwipeEvent[]) : [] };
    return parsed.events;
  } catch { return []; }
}

/** Latest like/pass recorded for an item, or null. */
export function getReaction(itemId: string): Reaction {
  const ev = history().filter((e) => e.itemId === itemId && e.action !== "preview").pop();
  return ev ? (ev.action as Reaction) : null;
}

/** Set or clear a like/dislike. Replaces any earlier reaction to the same item. Pressing the same state again clears it. */
export function toggleReaction(item: Pick<MockItem, "id" | "tags" | "pillar"> & { title?: string }, want: "like" | "pass"): Reaction {
  let taste = readTaste() ?? {}; // a first like starts the profile
  let events = history();
  const prev = getReaction(item.id);
  if (prev) {
    const old = events.find((e) => e.itemId === item.id && e.action === prev);
    taste = revertTaste(taste, old?.tags ?? item.tags, prev, item.pillar);
    events = events.filter((e) => e.itemId !== item.id);
  }
  const next: Reaction = prev === want ? null : want;
  if (next) {
    taste = adjustTaste(taste, item.tags, next, item.pillar);
    events = [...events, { itemId: item.id, action: next, ts: Date.now(), title: item.title, tags: item.tags, pillar: item.pillar }];
  }
  localStorage.setItem(STORAGE.taste, JSON.stringify(taste));
  localStorage.setItem(SWIPE_STORAGE, JSON.stringify(events));
  window.dispatchEvent(new Event(TASTE_EVENT));
  return next;
}

/** Record many likes at once (library imports). Skips items already reacted to. Starts a profile when none exists. */
export function likeMany(items: (Pick<MockItem, "id" | "tags" | "pillar"> & { title?: string })[]): number {
  let taste = readTaste() ?? {};
  const events = [...history()];
  const done = new Set(events.map((e) => e.itemId));
  let n = 0;
  for (const it of items) {
    if (done.has(it.id) || it.tags.length === 0) continue;
    taste = adjustTaste(taste, it.tags, "like", it.pillar);
    events.push({ itemId: it.id, action: "like", ts: Date.now(), title: it.title, tags: it.tags, pillar: it.pillar });
    done.add(it.id);
    n++;
  }
  if (n) {
    localStorage.setItem(STORAGE.taste, JSON.stringify(taste));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(events));
    window.dispatchEvent(new Event(TASTE_EVENT));
  }
  return n;
}
