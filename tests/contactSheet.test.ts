import { test } from "node:test";
import assert from "node:assert/strict";
import { fillSheet, nextMark } from "../lib/contactSheet";
import { lastGroup, type SwipeEvent } from "../lib/swipeEngine";

test("a tap cycles like, pass, clear", () => {
  assert.equal(nextMark(undefined), "like");
  assert.equal(nextMark("like"), "pass");
  assert.equal(nextMark("pass"), undefined);
});

test("rated titles are replaced in place and the rest do not move", () => {
  assert.deepEqual(fillSheet([], ["a", "b", "c", "d"], 3), ["a", "b", "c"]);
  assert.deepEqual(fillSheet(["a", "b", "c"], ["new", "a", "c", "d"], 3), ["a", "new", "c"]);
});

test("a short sheet fills up, shrinks and closes gaps", () => {
  assert.deepEqual(fillSheet(["a"], ["a", "b", "c"], 3), ["a", "b", "c"]);
  assert.deepEqual(fillSheet(["a", "b", "c"], ["a", "b", "c"], 2), ["a", "b"]);
  assert.deepEqual(fillSheet(["a", "b", "c"], ["a", "c"], 3), ["a", "c"]);
});

test("one undo takes back a whole save", () => {
  const ev = (itemId: string, ts: number): SwipeEvent => ({ itemId, action: "like", ts });
  assert.equal(lastGroup([]), 0);
  assert.equal(lastGroup([ev("a", 1), ev("b", 2), ev("c", 2)]), 2);
  assert.equal(lastGroup([ev("a", 1), ev("b", 2)]), 1);
});
