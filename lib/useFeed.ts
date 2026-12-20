"use client";
import { useEffect, useMemo, useReducer, useState } from "react";
import type { MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { ranked, sections, type Section } from "./mockRank";
import { rememberItems } from "./useCatalog";
import { shuffle } from "./rowMix";
import { SWIPE_STORAGE, type SwipeEvent } from "./swipeEngine";
import { TASTE_EVENT } from "./reactions";

type Sec = { pages: MockItem[][]; next: number; done: boolean; started: boolean; busy: boolean };
const stores = new Map<PillarId, Record<Section, Sec>>();
const listeners = new Set<() => void>();
const ROW = 16; // titles shown per row
const LOW = 28; // fetch another page when fewer than this many unrated titles remain in a row
const POOL_LOW = 40;

const fresh = (): Record<Section, Sec> => ({
  Trending: { pages: [], next: 1, done: false, started: false, busy: false },
  Popular: { pages: [], next: 1, done: false, started: false, busy: false },
  Best: { pages: [], next: 1, done: false, started: false, busy: false },
});
const store = (p: PillarId) => { let s = stores.get(p); if (!s) { s = fresh(); stores.set(p, s); } return s; };
const emit = () => listeners.forEach((l) => l());

async function loadPage(pillar: PillarId, section: Section) {
  const sec = store(pillar)[section];
  if (sec.busy || sec.done) return;
  sec.busy = true; sec.started = true;
  const page = sec.next;
  let items: MockItem[] = [];
  try {
    const r = await fetch(`/api/catalog?${new URLSearchParams({ pillar, section, page: String(page) })}`);
    items = r.ok ? ((await r.json()) as { items: MockItem[] }).items : [];
  } catch {}
  const have = new Set(Object.values(store(pillar)).flatMap((s) => s.pages.flat().map((i) => i.id)));
  const fresh_ = items.filter((i) => !have.has(i.id));
  if (items.length === 0 || page >= 30) sec.done = true;
  if (fresh_.length) { rememberItems(fresh_); sec.pages.push(shuffle(fresh_, page * 7919 + section.length)); }
  sec.next = page + 1;
  sec.busy = false;
  emit();
}

function readRated(): Set<string> {
  try {
    const ev = JSON.parse(localStorage.getItem(SWIPE_STORAGE) ?? "[]") as SwipeEvent[];
    return new Set(ev.filter((e) => e.action !== "preview").map((e) => e.itemId));
  } catch { return new Set(); }
}

/** Endless, profile-aware supply of titles for a pillar. Rated titles are hidden everywhere and replaced by the next page of live titles. */
export function useFeed(pillar: PillarId) {
  const [, force] = useReducer((n: number) => n + 1, 0);
  const [rated, setRated] = useState<Set<string>>(new Set());
  useEffect(() => {
    const sync = () => setRated(readRated());
    sync();
    listeners.add(force);
    window.addEventListener(TASTE_EVENT, sync);
    return () => { listeners.delete(force); window.removeEventListener(TASTE_EVENT, sync); };
  }, []);

  const st = store(pillar);
  const view = useMemo(() => {
    const used = new Set<string>();
    const rows = {} as Record<Section, MockItem[]>;
    const avail = {} as Record<Section, number>;
    const live = {} as Record<Section, boolean>;
    for (const s of sections) {
      const sec = st[s];
      const isLive = sec.pages.length > 0;
      live[s] = isLive;
      const list = isLive ? sec.pages.flat() : sec.done ? ranked(pillar, s) : [];
      const open = list.filter((i) => !rated.has(i.id) && !used.has(i.id));
      avail[s] = open.length;
      rows[s] = open.slice(0, ROW);
      for (const i of rows[s]) used.add(i.id);
    }
    const seen = new Set<string>();
    const pool = sections.flatMap((s) => (st[s].pages.length ? st[s].pages.flat() : st[s].done ? ranked(pillar, s) : []))
      .filter((i) => !rated.has(i.id) && !seen.has(i.id) && seen.add(i.id));
    const loading = sections.some((s) => !st[s].started || (st[s].busy && st[s].pages.length === 0));
    const busy = sections.some((s) => st[s].busy || (st[s].pages.length > 0 && !st[s].done));
    return { rows, avail, live, pool, loading, busy };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillar, rated, st[sections[0]].pages.length, st[sections[1]].pages.length, st[sections[2]].pages.length, st.Trending.done, st.Popular.done, st.Best.done, st.Trending.busy, st.Popular.busy, st.Best.busy]);

  useEffect(() => {
    for (const s of sections) {
      const sec = st[s];
      if (!sec.started) { void loadPage(pillar, s); continue; }
      if (sec.pages.length > 0 && !sec.done && (view.avail[s] < LOW || view.pool.length < POOL_LOW)) void loadPage(pillar, s);
    }
  });
  return view;
}
