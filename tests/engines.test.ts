import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend } from "../lib/recommendations/forYou";
import { mixRows } from "../lib/rowMix";
import { allow } from "../lib/server/rateLimit";
import { matchScore } from "../lib/onboardingEngine";
import { adjustTaste, decide, rebuildTaste } from "../lib/swipeEngine";
import type { MockItem } from "../lib/mockCatalog";

const it = (id: string, tags: string[]) => ({ id, pillar: "movies", title: id, tags }) as MockItem;

test("matchScore is 0-100 and zero for no overlap", () => {
  assert.equal(matchScore({ scifi: 1 }, it("a", ["romance"])), 0);
  assert.ok(matchScore({ scifi: 1 }, it("a", ["scifi"])) <= 100);
});

test("matchScore: sharing your strongest tags scores high", () => {
  const t = { scifi: 4, fantasy: 4, drama: 4, romance: 1 };
  assert.equal(matchScore(t, it("a", ["scifi", "fantasy", "drama"])), 100);
  assert.equal(matchScore(t, it("a", ["scifi", "romance"])), 42);
  assert.equal(matchScore({ scifi: 4, horror: -3 }, it("a", ["horror"])), 0);
});

test("matchScore: any liked tag overlap is at least 1, never 0", () => {
  assert.equal(matchScore({ scifi: 100, drama: 1 }, it("a", ["drama", "x", "y", "z"])), 1);
});

test("recommend: no 0% titles", () => {
  const items = [it("a", ["scifi"]), it("b", ["romance"])];
  const r = recommend(items, { scifi: 2 }, [], [], 12);
  assert.deepEqual(r.map((x) => x.item.id), ["a"]);
});

test("adjustTaste accumulates, so old ratings are not forgotten", () => {
  let t = { scifi: 0 } as Record<string, number>;
  for (let i = 0; i < 50; i++) t = adjustTaste(t, ["scifi"], "like");
  for (let i = 0; i < 50; i++) t = adjustTaste(t, ["crime"], "pass");
  assert.ok(t.scifi > 10 && t.crime < 0);
});

test("rebuildTaste replays full history", () => {
  const ev = [{ itemId: "a", action: "like", ts: 1 }, { itemId: "b", action: "pass", ts: 2 }] as never;
  const t = rebuildTaste({}, ev, new Map([["a", ["scifi"]], ["b", ["crime"]]]));
  assert.ok(t.scifi > 0 && t.crime < 0);
});

test("decide maps drags to actions", () => {
  assert.equal(decide(150, 0), "like");
  assert.equal(decide(-150, 0), "pass");
  assert.equal(decide(0, -150), "preview");
  assert.equal(decide(10, 10), null);
});

test("recommend skips swiped items and explains the pick", () => {
  const all = [it("a", ["scifi", "mind"]), it("b", ["scifi", "action"]), it("c", ["romance"])];
  const r = recommend(all, { scifi: 0.8, mind: 0.6 }, [{ itemId: "a", action: "like", ts: 1 }], all);
  assert.equal(r[0].item.id, "b");
  assert.equal(r[0].reason, "Because you liked a");
  assert.ok(!r.some((x) => x.item.id === "a"));
});

test("mixRows keeps rows disjoint", () => {
  const pool = Array.from({ length: 11 }, (_, i) => it(`i${i}`, []));
  const rows = mixRows([{ items: [], isLive: false }, { items: [], isLive: false }, { items: [], isLive: false }], pool, 5);
  assert.equal(new Set(rows.flat().map((x) => x.id)).size, rows.flat().length);
  const live = mixRows([{ items: pool.slice(0, 5), isLive: true }, { items: pool.slice(3, 8), isLive: true }, { items: [], isLive: false }], pool, 9);
  assert.equal(new Set(live.flat().map((x) => x.id)).size, live.flat().length);
});

test("rate limiter blocks after max and recovers", () => {
  assert.ok(allow("k", 2, 1000, 0));
  assert.ok(allow("k", 2, 1000, 1));
  assert.equal(allow("k", 2, 1000, 2), false);
  assert.ok(allow("k", 2, 1000, 2000));
});

test("matchScore: tag count does not inflate the score, dislikes pull it down", () => {
  const t = { scifi: 4, fantasy: 3, drama: 2, horror: -3 };
  assert.equal(matchScore(t, it("a", ["scifi", "x", "y"])), Math.round((100 * 4) / 9));
  assert.ok(matchScore(t, it("a", ["scifi", "horror", "fantasy"])) < matchScore(t, it("a", ["scifi", "fantasy", "drama"])));
  assert.equal(matchScore(t, it("a", ["horror"])), 0);
});

test("built-up profile drops weak matches, keeps supply when too few strong", async () => {
  const { dropWeak } = await import("../lib/swipeEngine");
  const weak = Array.from({ length: 12 }, (_, k) => ({ s: k < 10 ? 60 : 5 }));
  assert.equal(dropWeak(weak, 5).length, 12);
  assert.equal(dropWeak(weak, 25).length, 10);
  assert.equal(dropWeak(weak.slice(5), 25).length, 7);
});
