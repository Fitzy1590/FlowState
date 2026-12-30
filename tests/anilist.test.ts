import { test } from "node:test";
import assert from "node:assert/strict";
import { anilistReviews, anilistScore } from "../lib/media/anilist";
import { findScores } from "../lib/media/scores";

const media = [
  { title: { english: "Frieren: Beyond Journey's End Mini", romaji: "x" }, seasonYear: 2023, averageScore: 50 },
  { title: { english: "Frieren: Beyond Journey's End", romaji: "Sousou no Frieren" }, seasonYear: 2023, averageScore: 90,
    reviews: { nodes: [{ summary: "Great.", score: 95, siteUrl: "https://anilist.co/review/1", user: { name: "a" } }, { summary: "Bad link.", score: 40, siteUrl: "https://evil.example", user: { name: "b" } }] } },
];
const f = (async () => new Response(JSON.stringify({ data: { Page: { media } } }))) as unknown as typeof fetch;

test("AniList scores the exact title and year only", async () => {
  assert.deepEqual(await anilistScore("Frieren: Beyond Journey's End", 2023, f), { name: "AniList", value: "90%" });
  assert.equal(await anilistScore("Frieren", 2023, f), null);
  assert.equal(await anilistScore("Frieren: Beyond Journey's End", 2001, f), null);
});

test("AniList reviews keep only anilist.co links", async () => {
  const r = await anilistReviews("Frieren: Beyond Journey's End", 2023, f);
  assert.deepEqual(r.map((x) => [x.rating, x.url]), [[9.5, "https://anilist.co/review/1"], [4, null]]);
});

test("findScores adds AniList for anime only", async () => {
  const title = "Frieren: Beyond Journey's End";
  assert.deepEqual((await findScores("anime", title, 2023, {}, f)).map((s) => s.name), ["AniList"]);
  assert.deepEqual(await findScores("shows", title, 2023, {}, f), []);
});
