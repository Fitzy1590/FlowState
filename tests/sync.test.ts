import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_VALUE, otherAccount, sanitizeState } from "../lib/cloudState";
import { crossSite } from "../lib/server/origin";
import { adjustTaste, revertTaste } from "../lib/swipeEngine";

test("cross-site writes are refused; reads and same-origin writes pass", () => {
  const h = (origin?: string) => new Headers({ host: "app.example", ...(origin ? { origin } : {}) });
  assert.equal(crossSite("POST", h("https://evil.example")), true);
  assert.equal(crossSite("PUT", h("null")), true);
  assert.equal(crossSite("POST", h("https://app.example")), false);
  assert.equal(crossSite("DELETE", h()), false);
  assert.equal(crossSite("GET", h("https://evil.example")), false);
});

test("another account's browser data is never uploaded; a new or same account keeps it", () => {
  assert.equal(otherAccount("a@x.io", "b@x.io"), true);
  assert.equal(otherAccount("a@x.io", "a@x.io"), false);
  assert.equal(otherAccount(null, "a@x.io"), false);
});

test("large item caches survive sync and oversize values are dropped", () => {
  const state = sanitizeState({ updatedAt: 1, keys: { "fs-items": "x".repeat(300_000), "fs-swipes": "x".repeat(MAX_VALUE + 1) } });
  assert.deepEqual(Object.keys(state!.keys), ["fs-items"]);
});

test("undo reverses a saved rating without in-memory history", () => {
  const after = adjustTaste({}, ["sci-fi"], "like", "movies");
  assert.ok(Object.values(revertTaste(after, ["sci-fi"], "like", "movies")).every((v) => v === 0));
});
