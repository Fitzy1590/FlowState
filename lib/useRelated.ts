"use client";
import { useEffect, useState } from "react";
import type { MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { knownItems, rememberItems } from "./useCatalog";
import { keepItem } from "./media/language";
import { SEEDS_KEY, seedsFor, type Seed } from "./seeds";
import { SWIPE_STORAGE, type SwipeEvent } from "./swipeEngine";
import { TASTE_EVENT } from "./reactions";

export type Related = { items: MockItem[]; because: Map<string, string> };
const NONE: Related = { items: [], because: new Map() };
const cache = new Map<string, Promise<MockItem[]>>();

function fetchRelated(s: Seed): Promise<MockItem[]> {
  let p = cache.get(s.id);
  if (!p) {
    const q = new URLSearchParams({ pillar: s.pillar, id: s.id, title: s.title, by: s.by ?? "", genre: s.tags[s.tags.length - 1] ?? "" });
    p = fetch(`/api/related?${q}`, { signal: AbortSignal.timeout(25_000) })
      .then((r) => (r.ok ? (r.json() as Promise<{ items: MockItem[] }>) : Promise.reject(new Error(String(r.status)))))
      .then((j) => j.items.filter(keepItem))
      .catch(() => { cache.delete(s.id); return []; });
    cache.set(s.id, p);
  }
  return p;
}

/** One from each liked title in turn, so a single like never fills the deck. */
export function mergeRelated(seeds: Pick<Seed, "id" | "title">[], lists: MockItem[][]): Related {
  const items: MockItem[] = [], because = new Map<string, string>(), own = new Set(seeds.map((s) => s.id));
  for (let k = 0; lists.some((l) => k < l.length); k++)
    lists.forEach((l, n) => {
      const i = l[k];
      if (i && !own.has(i.id) && !because.has(i.id)) { items.push(i); because.set(i.id, seeds[n].title); }
    });
  return { items, because };
}

export function useRelated(pillar: PillarId): Related {
  const [out, setOut] = useState<Related>(NONE);
  useEffect(() => {
    let on = true, last = "";
    const load = () => {
      let seeds: Seed[] = [];
      try {
        seeds = seedsFor(pillar, JSON.parse(localStorage.getItem(SWIPE_STORAGE) ?? "[]") as SwipeEvent[], JSON.parse(localStorage.getItem(SEEDS_KEY) ?? "[]") as Seed[], knownItems(pillar));
      } catch {}
      const key = seeds.map((s) => s.id).join("|");
      if (key === last) return;
      last = key;
      void Promise.all(seeds.map(fetchRelated)).then((lists) => {
        if (!on || key !== last) return;
        rememberItems(lists.flatMap((l) => l.slice(0, 6)));
        setOut(mergeRelated(seeds, lists));
      });
    };
    setOut(NONE);
    load();
    window.addEventListener(TASTE_EVENT, load);
    return () => { on = false; window.removeEventListener(TASTE_EVENT, load); };
  }, [pillar]);
  return out;
}
