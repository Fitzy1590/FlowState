"use client";
import { useEffect, useMemo, useReducer, useState } from "react";
import type { MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { ranked, sections, type Section } from "./mockRank";
import { rememberItems } from "./useCatalog";
import { shuffle } from "./rowMix";
import { SWIPE_STORAGE, type SwipeEvent } from "./swipeEngine";
import { TASTE_EVENT } from "./reactions";

type Sec = { pages: MockItem[][]; next: number; done: boolean; started: boolean; busy: boolean; empty: number; fails: number };
const stores = new Map<PillarId, Record<Section, Sec>>();
const listeners = new Set<() => void>();
const ROW = 16; // titles shown per row
const LOW = 28; // fetch another page when fewer than this many unrated titles remain in a row
const POOL_LOW = 40;
const MAX_PAGE = 100; // same cap as /api/catalog
const MAX_EMPTY = 8; // a page can be empty because every title on it was filtered out, so one empty page is not the end
const RETRY = 10 * 60_000; // an exhausted or failing section is tried again after this

const fresh = (): Record<Section, Sec> => ({
  Trending: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0 },
  Popular: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0 },
  Best: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0 },
});
const store = (p: PillarId) => { let s = stores.get(p); if (!s) { s = fresh(); stores.set(p, s); } return s; };
const emit = () => listeners.forEach((l) => l());

/** The title each pillar's Top match block showed this visit. It is left out of the deck and every row afterwards. */
export type Featured = { item: MockItem; score: number; reason: string };
const featured = new Map<PillarId, Featured>();
export const featuredFor = (p: PillarId) => featured.get(p);
export function feature(p: PillarId, pick: Featured) {
  if (featured.has(p)) return;
  featured.set(p, pick);
  emit();
}

async function loadPage(pillar: PillarId, section: Section) {
  const sec = store(pillar)[section];
  if (sec.busy || sec.done) return;
  sec.busy = true; sec.started = true;
  const page = sec.next;
  let items: MockItem[] | null = null;
  try {
    const r = await fetch(`/api/catalog?${new URLSearchParams({ pillar, section, page: String(page) })}`);
    if (r.ok) items = ((await r.json()) as { items: MockItem[] }).items;
  } catch {}
  const revive = () => setTimeout(() => { sec.done = false; sec.empty = 0; sec.fails = 0; emit(); }, RETRY);
  if (items === null) {
    // Request failed (rate limit, network): keep the same page and back off.
    sec.fails++;
    if (sec.fails >= 5) { sec.done = true; revive(); }
    else await new Promise((res) => setTimeout(res, 2000 * 2 ** (sec.fails - 1)));
  } else {
    sec.fails = 0;
    const have = new Set(Object.values(store(pillar)).flatMap((s) => s.pages.flat().map((i) => i.id)));
    const fresh_ = items.filter((i) => !have.has(i.id));
    sec.empty = fresh_.length ? 0 : sec.empty + 1;
    if (fresh_.length) { rememberItems(fresh_); sec.pages.push(shuffle(fresh_, page * 7919 + section.length)); }
    sec.next = page + 1;
    if (sec.empty >= MAX_EMPTY || page >= MAX_PAGE) { sec.done = true; if (page < MAX_PAGE) revive(); }
  }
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
  const top = featured.get(pillar)?.item.id;
  const view = useMemo(() => {
    const used = new Set<string>(top ? [top] : []);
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
    const seen = new Set<string>(top ? [top] : []);
    const pool = sections.flatMap((s) => (st[s].pages.length ? st[s].pages.flat() : st[s].done ? ranked(pillar, s) : []))
      .filter((i) => !rated.has(i.id) && !seen.has(i.id) && seen.add(i.id));
    const loading = sections.some((s) => !st[s].started || (st[s].busy && st[s].pages.length === 0));
    const busy = sections.some((s) => st[s].busy || !st[s].done);
    return { rows, avail, live, pool, loading, busy };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillar, top, rated, st[sections[0]].pages.length, st[sections[1]].pages.length, st[sections[2]].pages.length, st.Trending.done, st.Popular.done, st.Best.done, st.Trending.busy, st.Popular.busy, st.Best.busy]);

  useEffect(() => {
    for (const s of sections) {
      const sec = st[s];
      if (!sec.started) { void loadPage(pillar, s); continue; }
      if (!sec.done && (view.avail[s] < LOW || view.pool.length < POOL_LOW)) void loadPage(pillar, s);
    }
  });
  return view;
}
