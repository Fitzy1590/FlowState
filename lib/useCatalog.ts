"use client";
import { useEffect, useMemo, useState } from "react";
import { mockCatalog, type MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { ranked, sections, type Section } from "./mockRank";
import { keepItem } from "./media/language";

const live = new Map<string, Promise<MockItem[]>>();
const ITEMS_KEY = "fs-items";

function fetchSection(pillar: PillarId, section: Section): Promise<MockItem[]> {
  const key = `${pillar}:${section}`;
  let p = live.get(key);
  if (!p) {
    p = fetch(`/api/catalog?${new URLSearchParams({ pillar, section })}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ items: MockItem[] }>) : { items: [] }))
      .then((j) => { rememberItems(j.items); return j.items; })
      .catch(() => []);
    live.set(key, p);
  }
  return p;
}

/** Live items are remembered locally so shelves can show titles for ids that are not in the sample catalogue. */
export function rememberItems(items: MockItem[]) {
  if (!items.length) return;
  try {
    const all: Record<string, MockItem> = JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "{}");
    for (const i of items) if (keepItem(i)) all[i.id] = i;
    const ids = Object.keys(all);
    for (const id of ids.slice(0, Math.max(0, ids.length - 400))) delete all[id];
    localStorage.setItem(ITEMS_KEY, JSON.stringify(all));
  } catch {}
}

export function knownItems(pillar: PillarId): MockItem[] {
  let stored: MockItem[] = [];
  try { stored = Object.values(JSON.parse(localStorage.getItem(ITEMS_KEY) ?? "{}") as Record<string, MockItem>); } catch {}
  return [...mockCatalog, ...stored].filter((i) => i.pillar === pillar && keepItem(i));
}

/** One carousel: live items when a source is configured and answers, else the labelled sample ranking. */
export function useSection(pillar: PillarId, section: Section): { items: MockItem[]; isLive: boolean } {
  const [liveItems, setLive] = useState<MockItem[] | null>(null);
  useEffect(() => {
    let on = true;
    setLive(null);
    fetchSection(pillar, section).then((i) => on && setLive(i));
    return () => { on = false; };
  }, [pillar, section]);
  const sample = useMemo(() => ranked(pillar, section), [pillar, section]);
  return liveItems && liveItems.length ? { items: liveItems, isLive: true } : { items: sample, isLive: false };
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
