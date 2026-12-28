import { test } from "node:test";
import assert from "node:assert/strict";
import { imdbId, libraryChange } from "../lib/sync/stremio/contract";

const i = { imdb: "tt0137523", type: "movie" as const, title: "Fight Club" };

test("a new title is written with a full empty watch state", () => {
  const c = libraryChange(i, null, "2026-01-01T00:00:00.000Z")!;
  assert.equal(c._id, "tt0137523");
  assert.equal(c.removed, false);
  assert.equal(c.state.timeOffset, 0);
});

test("an existing title is never overwritten; a removed one is restored with its progress", () => {
  const have = { ...libraryChange(i, null)!, state: { timeOffset: 5000 } };
  assert.equal(libraryChange(i, have), null);
  const back = libraryChange(i, { ...have, removed: true })!;
  assert.equal(back.removed, false);
  assert.equal(back.state.timeOffset, 5000);
});

test("only IMDb ids are accepted", () => {
  assert.equal(imdbId("tt0137523"), "tt0137523");
  for (const bad of ["", "nm0000093", "tt1", null, 550]) assert.equal(imdbId(bad), null);
});
