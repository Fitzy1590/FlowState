import test from "node:test";
import assert from "node:assert/strict";
import { curate } from "../lib/recommendations/curate";
import { seedsFor } from "../lib/seeds";
import { mergeRelated } from "../lib/useRelated";
import { relatedMusic } from "../lib/media/musicCatalog";
import type { MockItem } from "../lib/mockCatalog";

const it = (id: string, tags: string[]): MockItem => ({ id, pillar: "music", title: id, tags });

test("related titles come first and leftovers are not labelled exploration", () => {
  const items = [it("weak", ["romance"]), it("rel", ["folk"]), it("strong", ["rock"])];
  const r = curate(items, { rock: 1 }, new Set(), true, undefined, new Map([["rel", "Muse"]]));
  assert.equal(r[0].item.id, "rel");
  assert.ok(r.every((x) => !x.explore));
});

test("seeds: newest like first, passed titles dropped; merge alternates and skips the seeds", () => {
  const ev = [{ itemId: "a", action: "like" as const, ts: 1, title: "A", pillar: "music" }, { itemId: "b", action: "like" as const, ts: 2, title: "B", pillar: "music" }, { itemId: "c", action: "pass" as const, ts: 3, pillar: "music" }];
  const seeds = seedsFor("music", ev, [{ id: "c", pillar: "music", title: "C", tags: [] }], []);
  assert.deepEqual(seeds.map((s) => s.id), ["b", "a"]);
  const m = mergeRelated(seeds, [[it("x", []), it("a", [])], [it("y", [])]]);
  assert.deepEqual(m.items.map((i) => i.id), ["x", "y"]);
  assert.equal(m.because.get("y"), "A");
});

test("related music: popular related artists only, English genres only", async () => {
  const doFetch = (async (url: string) => {
    const u = new URL(url);
    const body = u.pathname.endsWith("/search/artist") ? { data: [{ id: 1, name: "Muse", nb_fan: 9e6 }] }
      : u.pathname.endsWith("/related") ? { data: [{ name: "Big", nb_fan: 5e5 }, { name: "Tiny", nb_fan: 10 }, { name: "Latino", nb_fan: 5e5 }] }
      : { results: [{ collectionId: u.searchParams.get("term")!.length, collectionName: "LP", artistName: u.searchParams.get("term"), primaryGenreName: u.searchParams.get("term") === "Latino" ? "Latin" : "Rock" }] };
    return new Response(JSON.stringify(body));
  }) as typeof fetch;
  const titles = (await relatedMusic("Muse", doFetch)).map((i) => i.title);
  assert.ok(titles.includes("Big - LP") && titles.includes("Muse - LP"));
  assert.ok(!titles.some((t) => /Tiny|Latino/.test(t)));
});
