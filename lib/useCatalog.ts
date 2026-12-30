"use client";
import { useEffect, useMemo, useState } from "react";
import { mockCatalog, type MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { sections, type Section } from "./mockRank";
import { keepItem } from "./media/language";

const live = new Map<string, Promise<MockItem[]>>();
const ITEMS_KEY = "fs-items";

function fetchSection(pillar: PillarId, section: Section): Promise<MockItem[]> {
  const key = `${pillar}:${section}`;
  let p = live.get(key);
  if (!p) {
    p = fetch(`/api/catalog?${new URLSearchParams({ pillar, section })}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ items: MockItem[] }>) : Promise.reject(new Error(String(r.status)))))
      .then((j) => { rememberItems(j.items); return j.items; })
      .catch(() => { live.delete(key); return []; });
    live.set(key, p);
  }
  return p;
}

/** Oldest first beyond the cap, never a rated title: Your taste and related picks look those up here. Pure. */
export const evictable = (ids: string[], keep: Set<string>, cap = 400) => ids.filter((id) => !keep.has(id)).slice(0, Math.max(0, ids.length - cap));
const ratedIds = () => new Set((JSON.parse(localStorage.getItem("fs-swipes") ?? "[]") as { itemId: string }[]).map((e) => e.itemId));

/** Live items are remembered locally so shelves can show titles for ids that are not in the sample catalogue. */
export function rememberItems(items: MockItem[]) {
  if (!items.length) return;
  try {
    const all: Record<string, MockItem> = JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "{}");
    for (const i of items) if (keepItem(i)) all[i.id] = i;
    for (const id of evictable(Object.keys(all), ratedIds())) delete all[id];
    localStorage.setItem(ITEMS_KEY, JSON.stringify(all));
  } catch {}
}

// Parsing hundreds of cached items once per tile is wasteful, so the result is kept until the stored text changes.
let parsed: { raw: string; items: MockItem[] } = { raw: "{}", items: [] };

export function knownItems(pillar: PillarId): MockItem[] {
  let stored: MockItem[] = [];
  try {
    const raw = localStorage.getItem(ITEMS_KEY) ?? "{}";
    if (raw !== parsed.raw) parsed = { raw, items: Object.values(JSON.parse(raw) as Record<string, MockItem>) };
    stored = parsed.items;
  } catch {}
  return [...mockCatalog, ...stored].filter((i) => i.pillar === pillar && keepItem(i));
}

/** Swipe pool: all three live sections merged and de-duplicated, else the sample catalogue for the pillar. */
export function useDeckItems(pillar: PillarId): { items: MockItem[]; loading: boolean } {
  const [liveItems, setLive] = useState<MockItem[] | null>(null);
  useEffect(() => {
    let on = true;
    setLive(null);
    Promise.all(sections.map((s) => fetchSection(pillar, s))).then((lists) => {
      const seen = new Set<string>();
      const merged = lists.flat().filter((i) => !seen.has(i.id) && seen.add(i.id));
      if (on) setLive(merged);
    });
    return () => { on = false; };
  }, [pillar]);
  const sample = useMemo(() => mockCatalog.filter((i) => i.pillar === pillar), [pillar]);
  if (liveItems === null) return { items: [], loading: true };
  return { items: liveItems.length ? liveItems : sample, loading: false };
}
