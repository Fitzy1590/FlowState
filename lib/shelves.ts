import { pillars, type PillarId } from "./pillars";

export const SHELF_STORAGE = "fs-shelves";
export const SHELF_EVENT = "fs-shelves-change";
export type Shelves = Record<string, string>; // itemId -> shelf label

export function shelfLabels(pillar: PillarId): readonly string[] {
  return pillars.find((p) => p.id === pillar)!.shelves;
}

/** Assign item to a shelf; assigning the same shelf again clears it. Pure. */
export function setShelf(s: Shelves, itemId: string, shelf: string): Shelves {
  const next = { ...s };
  if (next[itemId] === shelf) delete next[itemId];
  else next[itemId] = shelf;
  return next;
}

export function readShelves(): Shelves {
  try { return JSON.parse(localStorage.getItem(SHELF_STORAGE) ?? "{}"); } catch { return {}; }
}

export function writeShelves(s: Shelves) {
  localStorage.setItem(SHELF_STORAGE, JSON.stringify(s));
  window.dispatchEvent(new Event(SHELF_EVENT));
}
