import test from "node:test";
import assert from "node:assert/strict";
import { getReaction, likeMany, toggleReaction } from "../lib/reactions";
import { knownItems } from "../lib/useCatalog";
import { seal, open } from "../lib/sync/nuvio/vault";

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  window: new EventTarget(),
});
const item = { id: "movies-0", pillar: "movies" as const, title: "The Matrix", tags: ["scifi"] };
const taste = () => JSON.parse(store.get("fs-taste") ?? "{}") as Record<string, number>;

test("a reaction can be set, switched and cleared without leaving taste behind", () => {
  store.clear();
  assert.equal(toggleReaction(item, "like"), "like");
  assert.equal(getReaction(item.id), "like");
  assert.equal(toggleReaction(item, "pass"), "pass");
  assert.ok(taste()["movies:scifi"] < 0);
  assert.equal(toggleReaction(item, "pass"), null);
  assert.equal(getReaction(item.id), null);
  assert.ok(Math.abs(taste()["movies:scifi"]) < 1e-9);
});

test("bulk likes skip titles already rated, and the cached history follows outside writes", () => {
  store.clear();
  assert.equal(likeMany([item, item]), 1);
  assert.equal(likeMany([item]), 0);
  store.set("fs-swipes", "[]"); // a cloud pull or another tab
  assert.equal(getReaction(item.id), null);
});

test("cached items are re-read when storage changes", () => {
  store.clear();
  const n = knownItems("movies").length;
  store.set("fs-items", JSON.stringify({ x: { ...item, id: "x" } }));
  assert.equal(knownItems("movies").length, n + 1);
  store.delete("fs-items");
  assert.equal(knownItems("movies").length, n);
});

test("Nuvio tokens are sealed and reject the wrong key", () => {
  const key = Buffer.alloc(32, 1), box = seal({ access: "a.b.c", refresh: "refresh" }, key);
  assert.ok(!box.enc.includes("refresh"));
  assert.deepEqual(open(box, key), { access: "a.b.c", refresh: "refresh" });
  assert.throws(() => open(box, Buffer.alloc(32, 2)));
});
