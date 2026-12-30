import { test } from "node:test";
import { tmdbSection } from "../lib/media/catalog";
import assert from "node:assert/strict";
import { mergeKeys, needsReload } from "../lib/cloudState";
import { MIN_PICKS, emptyPicks, initialState, reducer, type State } from "../lib/onboardingEngine";
import { evictable } from "../lib/useCatalog";

const ev = (itemId: string, action: string, ts: number) => ({ itemId, action, ts });
const swipes = (...e: unknown[]) => ({ "fs-swipes": JSON.stringify(e) });
const ids = (k: Record<string, string>) => (JSON.parse(k["fs-swipes"]) as { itemId: string; action: string }[]).map((e) => `${e.itemId}:${e.action}`);

test("sync merge: ratings from both devices are kept, an undo stays undone", () => {
  const base = swipes(ev("a", "like", 1), ev("b", "like", 2));
  const local = swipes(ev("a", "like", 1), ev("c", "pass", 4)); // undid b, rated c
  const remote = swipes(ev("a", "like", 1), ev("b", "like", 2), ev("d", "like", 3));
  assert.deepEqual(ids(mergeKeys(base, local, remote)), ["a:like", "d:like", "c:pass"]);
});

test("sync merge: first sign-in unions, taste deltas add, one-sided change wins", () => {
  assert.deepEqual(ids(mergeKeys({}, swipes(ev("a", "like", 2)), swipes(ev("b", "like", 1)))), ["b:like", "a:like"]);
  const t = (v: number) => ({ "fs-taste": JSON.stringify({ x: v }) });
  assert.equal(JSON.parse(mergeKeys(t(1), t(1.25), t(0.85))["fs-taste"]).x.toFixed(2), "1.10");
  assert.deepEqual(mergeKeys({ "fs-theme": "a" }, { "fs-theme": "a" }, { "fs-theme": "b" }), { "fs-theme": "b" });
});

test("onboarding: can move on without picks, can start at three", () => {
  let s: State = reducer(initialState, { type: "next" });
  s = reducer(s, { type: "next" });
  assert.equal(s.pillarIndex, 1);
  assert.equal(reducer(s, { type: "finish" }).step, "seed");
  const picks = { ...emptyPicks(), movies: Array.from({ length: MIN_PICKS }, (_, i) => `m${i}`) };
  assert.equal(reducer({ ...s, picks }, { type: "finish" }).step, "done");
});

test("title cache never evicts a rated title", () => {
  assert.deepEqual(evictable(["a", "b", "c", "d"], new Set(["a"]), 2), ["b", "c"]);
});

test("sync reload: only for a real change, not cached titles or key order", () => {
  assert.equal(needsReload({ "fs-taste": '{"a":1,"b":2}', "fs-items": "{}" }, { "fs-taste": '{"b":2,"a":1}' }), false);
  assert.equal(needsReload({ "fs-shelves": '{"a":"x"}' }, {}), true);
});

test("Tomatometer rule: not applied to TV shows or anime", async () => {
  const real = globalThis.fetch, key = process.env.MDBLIST_API_KEY;
  process.env.MDBLIST_API_KEY = "test";
  globalThis.fetch = (async (u: string | URL) => Response.json(String(u).includes("mdblist") ? { ratings: [] }
    : String(u).includes("/genre/") ? { genres: [] }
    : { results: [{ id: 987654, name: "No Score", title: "No Score", original_language: String(u).includes("discover") ? "ja" : "en", vote_count: 500, first_air_date: "2020-01-01", release_date: "2020-01-01" }] })) as typeof fetch;
  try {
    assert.equal((await tmdbSection("t", "shows", "Popular")).length, 1);
    assert.equal((await tmdbSection("t", "anime", "Popular")).length, 1);
    assert.equal((await tmdbSection("t", "movies", "Popular")).length, 0);
  } finally {
    globalThis.fetch = real;
    if (key === undefined) delete process.env.MDBLIST_API_KEY; else process.env.MDBLIST_API_KEY = key;
  }
});

test("TV Shows: one page reads four TMDB pages, keeps the filters, never repeats a title", async () => {
  const real = globalThis.fetch, asked: string[] = [];
  globalThis.fetch = (async (u: string | URL) => {
    const url = new URL(String(u));
    if (url.pathname.includes("/genre/")) return Response.json({ genres: [] });
    const n = url.searchParams.get("page")!;
    asked.push(n);
    const row = (id: number, original_language: string) => ({ id, name: `t${id}`, original_language, vote_count: 500 });
    return Response.json({ results: [row(1, "en"), row(Number(n) + 10, "en"), row(Number(n) + 100, "es")] });
  }) as typeof fetch;
  try {
    const items = await tmdbSection("t", "shows", "Popular", 2);
    assert.deepEqual(asked.sort(), ["5", "6", "7", "8"]);
    assert.equal(items.length, 5);
  } finally { globalThis.fetch = real; }
});
