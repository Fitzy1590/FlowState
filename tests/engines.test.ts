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

import { curate, isEstablished, ESTABLISHED_AFTER, MIN_MATCH } from "../lib/recommendations/curate";
import { buildTaste, vocabOf, reducer, initialState, emptyPicks } from "../lib/onboardingEngine";
import { scopeTaste, migrateTaste, eventsFor, pillarOfId, CROSS_WEIGHT } from "../lib/tasteScope";
import { matchLabel } from "../lib/matchLabel";
import { queue, revertTaste } from "../lib/swipeEngine";
import { mockCatalog } from "../lib/mockCatalog";
import { pillars } from "../lib/pillars";

const likes = (n: number) => Array.from({ length: n }, (_, k) => ({ itemId: `l${k}`, action: "like" as const, ts: k }));

test("same profile gives the same ranking, whatever the input order", () => {
  const items = ["a", "b", "c", "d", "e", "f"].map((id, k) => it(id, k % 2 ? ["scifi"] : ["scifi", "mind"]));
  const t = { scifi: 1, mind: 0.5 };
  assert.deepEqual(queue(items, t, new Set()).map((i) => i.id), queue([...items].reverse(), t, new Set()).map((i) => i.id));
  assert.deepEqual(curate(items, t, new Set(), true).map((r) => r.item.id), curate([...items].reverse(), t, new Set(), true).map((r) => r.item.id));
});

test("liking a genre raises that genre's score; passing lowers it", () => {
  const base = { scifi: 0.5, horror: 0.25 }, h = it("h", ["horror"]);
  assert.ok(matchScore(adjustTaste(base, ["horror"], "like"), h) > matchScore(base, h));
  assert.ok(matchScore(adjustTaste(base, ["horror"], "pass"), h) < matchScore(base, h));
});

test("revertTaste exactly undoes a like or a pass", () => {
  for (const a of ["like", "pass"] as const) assert.ok(Math.abs(revertTaste(adjustTaste({ scifi: 1 }, ["scifi"], a), ["scifi"], a).scifi - 1) < 1e-9);
});

test("rebuildTaste uses tags saved on the rating when the item is no longer cached", () => {
  assert.ok(rebuildTaste({}, [{ itemId: "gone", action: "like", ts: 1, tags: ["scifi"] }], new Map()).scifi > 0);
});

test("seed picks and swipes share one scale: one like does not outweigh three seeds", () => {
  const seeds = buildTaste({ ...emptyPicks(), movies: ["movies-0", "movies-1", "movies-10"] });
  const after = adjustTaste(seeds, ["romance"], "like", "movies");
  const m = scopeTaste(after, "movies");
  assert.ok(m.scifi > m.romance);
});

test("pillar vocabulary: a podcast is judged against podcast taste, not movie taste", () => {
  const taste = { scifi: 2, thriller: 2, action: 2, drama: 2, crime: 2, interview: 0.25 };
  const pod = it("p", ["interview", "drama"]);
  const vocab = vocabOf([pod, it("p2", ["news"])]);
  assert.ok(matchScore(taste, pod, vocab) > matchScore(taste, pod) + 30);
});

test("built-up profile: only strong matches plus flagged exploration; young profile unfiltered", () => {
  const taste = { scifi: 2, mind: 1 };
  const items = [...Array.from({ length: 12 }, (_, k) => it(`s${k}`, ["scifi", "mind"])), ...Array.from({ length: 6 }, (_, k) => it(`w${k}`, ["romance"]))];
  assert.ok(isEstablished(likes(ESTABLISHED_AFTER)) && !isEstablished(likes(ESTABLISHED_AFTER - 1)));
  const first10 = curate(items, taste, new Set(), true).slice(0, 10);
  for (const x of first10) assert.ok(x.explore ? x.score < MIN_MATCH : x.score >= MIN_MATCH);
  assert.equal(first10.filter((x) => x.explore).length, 1);
  assert.equal(curate(items, taste, new Set(), false).length, items.length);
});

test("recommend: built-up profile never lists an unexplained 0% or a weak non-exploration pick", () => {
  const items = [it("a", ["scifi"]), it("b", ["scifi", "mind"]), it("c", ["romance"]), it("d", [])];
  const r = recommend(items, { scifi: 2, mind: 1 }, likes(ESTABLISHED_AFTER), []);
  assert.ok(r.length > 0 && r.every((x) => x.score > 0 && (x.explore || x.score >= MIN_MATCH)));
});

test("sample catalogue: every title has tags, so none is unscorable", () => {
  assert.deepEqual(mockCatalog.filter((i) => i.tags.length === 0).map((i) => i.id), []);
});

test("saved onboarding state from before Podcasts still restores", () => {
  assert.ok(pillars.some((p) => p.id === "podcasts"));
  const old = { ...initialState, picks: { movies: ["movies-0"] } } as never;
  assert.deepEqual(reducer(initialState, { type: "restore", state: old }).picks.podcasts, []);
});

test("taste is per section: a movie like does not rate a music title", () => {
  const t = adjustTaste({}, ["pop", "rock"], "like", "movies");
  assert.equal(matchScore(scopeTaste(t, "music"), it("m", ["pop"])), 0);
  assert.ok(matchScore(scopeTaste(t, "movies"), it("m", ["pop"])) > 0);
});

test("shared genres give a smaller bump across sections; own ratings stay the main signal", () => {
  let t = adjustTaste({}, ["scifi", "thriller"], "like", "movies");
  t = adjustTaste(t, ["scifi"], "like", "movies");
  const book = scopeTaste(t, "books");
  assert.ok(book.scifi > 0 && book.scifi < t["movies:scifi"]);
  assert.ok(Math.abs(book.scifi - CROSS_WEIGHT * t["movies:scifi"]) < 1e-9);
  assert.equal(book.pop, undefined); // non-shared tags never carry over
  const own = adjustTaste(t, ["scifi"], "like", "books");
  assert.ok(scopeTaste(own, "books").scifi > book.scifi * 1.5); // own like beats the bump
});

test("a section's own dislike beats the cross-section bump", () => {
  let t = adjustTaste({}, ["horror"], "like", "movies");
  t = adjustTaste(t, ["horror"], "pass", "books");
  const b = scopeTaste(t, "books");
  assert.equal(b.horror, -0.15);
  assert.equal(matchScore(b, it("h", ["horror"])), 0);
});

test("a section with no ratings of its own is scored through shared genres only", () => {
  const t = adjustTaste({}, ["crime", "thriller"], "like", "movies");
  const pod = scopeTaste(t, "podcasts");
  assert.ok(matchScore(pod, it("p", ["crime", "interview"])) > 0);
  assert.equal(matchScore(pod, it("p", ["interview"])), 0);
});

test("old shared profile migrates once into every section", () => {
  const m = migrateTaste({ scifi: 1 });
  assert.equal(m["music:scifi"], 1);
  assert.equal(migrateTaste(m), m);
  assert.equal(pillarOfId("tmdb-documentaries-tv-9"), "documentaries");
  assert.equal(pillarOfId("itunes-artist-5"), "music");
  assert.deepEqual(eventsFor([{ itemId: "movies-1" }, { itemId: "x", pillar: "books" }], "books").length, 1);
});

test("word labels replace percentages", () => {
  assert.equal(matchLabel(90), "Strong match");
  assert.equal(matchLabel(55), "Good match");
  assert.equal(matchLabel(40), "Fair match");
  assert.equal(matchLabel(10), "Loose match");
});
