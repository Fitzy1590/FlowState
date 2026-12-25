import type { SwipeEvent } from "./swipeEngine";
import { eventsFor } from "./tasteScope";
import type { MockItem } from "./mockCatalog";

/** A liked title that related picks are built from. */
export type Seed = { id: string; pillar: string; title: string; tags: string[]; by?: string };
export const SEEDS_KEY = "fs-seeds";
export const MAX_SEEDS = 12;

const byline = (i?: MockItem) => i?.meta?.summary?.match(/\bby (.+?)\.?$/i)?.[1];

/** Onboarding picks and Spotify artists are not swipe events, so they are kept here. */
export function addSeeds(items: (Pick<MockItem, "id" | "title" | "tags"> & { pillar: string; meta?: MockItem["meta"] })[]) {
  try {
    const all = new Map((JSON.parse(localStorage.getItem(SEEDS_KEY) ?? "[]") as Seed[]).map((s) => [s.id, s]));
    for (const i of items) all.set(i.id, { id: i.id, pillar: i.pillar, title: i.title, tags: i.tags, by: byline(i as MockItem) });
    localStorage.setItem(SEEDS_KEY, JSON.stringify([...all.values()].slice(-100)));
  } catch {}
}

/** Newest likes first, then stored seeds. A title you have since passed on is dropped. Pure. */
export function seedsFor(pillar: string, events: SwipeEvent[], stored: Seed[], known: MockItem[]): Seed[] {
  const items = new Map(known.map((i) => [i.id, i]));
  const mine = eventsFor(events, pillar);
  const passed = new Set(mine.filter((e) => e.action === "pass").map((e) => e.itemId));
  const liked = mine.filter((e) => e.action === "like").reverse().flatMap((e): Seed[] => {
    const i = items.get(e.itemId), title = e.title ?? i?.title;
    return title ? [{ id: e.itemId, pillar, title, tags: e.tags ?? i?.tags ?? [], by: byline(i) }] : [];
  });
  const out = new Map<string, Seed>();
  for (const s of [...liked, ...[...stored].reverse().filter((s) => s.pillar === pillar)]) if (!passed.has(s.id) && !out.has(s.id)) out.set(s.id, s);
  return [...out.values()].slice(0, MAX_SEEDS);
}
