"use client";
import { useEffect, useMemo, useReducer, useState } from "react";
import type { MockItem } from "./mockCatalog";
import type { PillarId } from "./pillars";
import { ranked, sections, type Section } from "./mockRank";
import { rememberItems } from "./useCatalog";
import { shuffle } from "./rowMix";
import { SWIPE_STORAGE, type SwipeEvent } from "./swipeEngine";
import { TASTE_EVENT } from "./reactions";
import { useRelated } from "./useRelated";

type Sec = { pages: MockItem[][]; next: number; done: boolean; started: boolean; busy: boolean; empty: number; fails: number; skipping: boolean };
const stores = new Map<PillarId, Record<Section, Sec>>();
const listeners = new Set<() => void>();
const ROW = 16; // titles shown per row
const LOW = 28; // fetch another page when fewer than this many unrated titles remain in a row
const POOL_LOW = 40;
const MAX_PAGE = 500; // same cap as /api/catalog
const MAX_EMPTY = 8; // a page can be empty because every title on it was filtered out, so one empty page is not the end
const RETRY = 10 * 60_000; // an exhausted section is tried again after this
const FAIL_RETRY = 60_000; // a failing one sooner: the server's rate limit window is a minute
const BATCH = 4; // pages fetched at once while a section has nothing unrated to show
const CURSOR_TTL = 3 * 86_400_000; // then start from page 1 again, to pick up new titles
const TIMEOUT = 25_000; // a request that hangs (phone asleep, slow upstream) must not block the section

const fresh = (): Record<Section, Sec> => ({
  Trending: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0, skipping: true },
  Popular: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0, skipping: true },
  Best: { pages: [], next: 1, done: false, started: false, busy: false, empty: 0, fails: 0, skipping: true },
});
const cursorKey = (p: PillarId, s: Section) => `fs-cursor:${p}:${s}`;
/** The first page that may still hold unrated titles, so a heavy rater does not crawl every rated page again on each visit. */
function readCursor(p: PillarId, s: Section): number {
  try {
    const [page, at] = (localStorage.getItem(cursorKey(p, s)) ?? "").split(":").map(Number);
    return page > 1 && page <= MAX_PAGE && Date.now() - at < CURSOR_TTL ? page : 1;
  } catch { return 1; }
}
const store = (p: PillarId) => {
  let s = stores.get(p);
  if (!s) { s = fresh(); for (const sec of sections) s[sec].next = readCursor(p, sec); stores.set(p, s); }
  return s;
};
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

async function fetchPage(pillar: PillarId, section: Section, page: number): Promise<MockItem[] | null> {
  try {
    const r = await fetch(`/api/catalog?${new URLSearchParams({ pillar, section, page: String(page) })}`, { signal: AbortSignal.timeout(TIMEOUT) });
    return r.ok ? ((await r.json()) as { items: MockItem[] }).items : null;
  } catch { return null; }
}

async function loadPage(pillar: PillarId, section: Section) {
  const sec = store(pillar)[section];
  if (sec.busy || sec.done) return;
  sec.busy = true; sec.started = true;
  const first = sec.next;
  const before = readRated();
  const dry = !sec.pages.some((p) => p.some((i) => !before.has(i.id)));
  const pages = Array.from({ length: dry ? Math.min(BATCH, MAX_PAGE - first + 1) : 1 }, (_, k) => first + k);
  const results = await Promise.all(pages.map((n) => fetchPage(pillar, section, n)));
  const revive = (ms: number) => setTimeout(() => { sec.done = false; sec.empty = 0; sec.fails = 0; emit(); }, ms);
  const rated = readRated();
  let failed = false;
  for (const [k, items] of results.entries()) {
    // Request failed (rate limit, network): stop here and ask for the same page again.
    if (items === null) { failed = true; break; }
    const page = pages[k];
    const have = new Set(Object.values(store(pillar)).flatMap((s) => s.pages.flat().map((i) => i.id)));
    const fresh_ = items.filter((i) => !have.has(i.id));
    sec.fails = 0;
    sec.empty = fresh_.length ? 0 : sec.empty + 1;
    if (fresh_.length) { rememberItems(fresh_); sec.pages.push(shuffle(fresh_, page * 7919 + section.length)); }
    sec.next = page + 1;
    sec.skipping &&= items.every((i) => rated.has(i.id));
    if (sec.skipping) try { localStorage.setItem(cursorKey(pillar, section), `${sec.next}:${Date.now()}`); } catch {}
    if (page >= MAX_PAGE) { // end of the source: start over later
      sec.done = true; sec.next = 1;
      try { localStorage.removeItem(cursorKey(pillar, section)); } catch {}
      revive(RETRY); break;
    }
    if (sec.empty >= MAX_EMPTY) { sec.done = true; revive(RETRY); break; }
  }
  if (failed && !sec.done) {
    sec.fails++;
    if (sec.fails >= 5) { sec.done = true; revive(FAIL_RETRY); }
    else await new Promise((res) => setTimeout(res, 2000 * 2 ** (sec.fails - 1)));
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

  const related = useRelated(pillar);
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
    const pool = [...related.items, ...sections.flatMap((s) => (st[s].pages.length ? st[s].pages.flat() : st[s].done ? ranked(pillar, s) : []))]
      .filter((i) => !rated.has(i.id) && !seen.has(i.id) && seen.add(i.id));
    const loading = sections.some((s) => !st[s].started || (st[s].busy && st[s].pages.length === 0));
    const busy = sections.some((s) => st[s].busy || !st[s].done);
    return { rows, avail, live, pool, loading, busy, because: related.because };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pillar, top, rated, related, st[sections[0]].pages.length, st[sections[1]].pages.length, st[sections[2]].pages.length, st.Trending.done, st.Popular.done, st.Best.done, st.Trending.busy, st.Popular.busy, st.Best.busy]);

  useEffect(() => {
    for (const s of sections) {
      const sec = st[s];
      if (!sec.started) { void loadPage(pillar, s); continue; }
      if (!sec.done && (view.avail[s] < LOW || view.pool.length < POOL_LOW)) void loadPage(pillar, s);
    }
  });
  return view;
}
