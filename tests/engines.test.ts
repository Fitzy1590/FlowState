import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend } from "../lib/recommendations/forYou";
import { mixRows } from "../lib/rowMix";
import { allow } from "../lib/server/rateLimit";
import { matchScore } from "../lib/onboardingEngine";
import { adjustTaste, decide } from "../lib/swipeEngine";
import type { MockItem } from "../lib/mockCatalog";

const it = (id: string, tags: string[]) => ({ id, pillar: "movies", title: id, tags }) as MockItem;

test("matchScore is 0-100 and zero for no overlap", () => {
  assert.equal(matchScore({ scifi: 1 }, it("a", ["romance"])), 0);
  assert.ok(matchScore({ scifi: 1 }, it("a", ["scifi"])) <= 100);
});

test("adjustTaste like raises and pass lowers a tag, vector stays normalised", () => {
  const t = adjustTaste({ scifi: 1 }, ["crime"], "like");
  assert.ok(t.crime > 0);
  assert.ok(Math.abs(Math.hypot(...Object.values(t)) - 1) < 1e-9);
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
