import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Two siblings with one key make React keep stale copies: a new "Add to Nuvio" button on every swipe.
test("no line of JSX gives two elements the same key", () => {
  for (const file of readdirSync("components").filter((f) => f.endsWith(".tsx"))) {
    readFileSync(`components/${file}`, "utf8").split("\n").forEach((line, i) => {
      const keys = line.match(/\bkey=\{[^{}]*(\$\{[^{}]*\}[^{}]*)*\}/g) ?? [];
      assert.equal(new Set(keys).size, keys.length, `${file}:${i + 1} repeats a key`);
    });
  }
});
