import { test } from "node:test";
import assert from "node:assert/strict";
import { holdOrder } from "../lib/rowMix";

test("titles on screen stay put; rated ones drop; new ones follow", () => {
  const id = (x: string) => x;
  assert.deepEqual(holdOrder(["a", "b"], ["new", "b", "a"], id), ["a", "b", "new"]);
  assert.deepEqual(holdOrder(["a", "b"], ["c", "b"], id), ["b", "c"]);
});
