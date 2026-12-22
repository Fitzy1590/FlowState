import { test } from "node:test";
import assert from "node:assert/strict";
import { podcastSection, tagsFor } from "../lib/media/podcastCatalog";
import { findPreview } from "../lib/media/preview";

const row = (id: number, name: string, genre = "True Crime") => ({ collectionId: id, collectionName: name, artistName: "Host", artworkUrl600: `https://is1-ssl.mzstatic.com/image/x/600x600bb.jpg`, primaryGenreName: genre, releaseDate: "2025-01-02T00:00:00Z" });
const fake = ((url: string) => Promise.resolve(new Response(JSON.stringify(String(url).includes("rss.marketing") ? { feed: { results: [] } } : { results: [row(1, "Alpha"), row(1, "Alpha"), row(2, "ベータ"), row(3, "Gamma", "Comedy")] }), { status: 200 }))) as unknown as typeof fetch;

test("podcasts: unique, English-only, art required, genre tags", async () => {
  const items = await podcastSection("Popular", 1, fake);
  assert.deepEqual([...new Set(items.map((i) => i.title))].sort(), ["Alpha", "Gamma"]);
  assert.ok(items.every((i) => i.pillar === "podcasts" && i.meta?.poster && i.id.startsWith("itunes-podcasts-")));
  assert.deepEqual(tagsFor("True Crime"), ["crime", "thriller", "true crime"]);
});

test("podcast preview: none without Spotify keys", async () => {
  assert.deepEqual(await findPreview("podcasts", "Serial", {}, fake), { kind: "none" });
});

test("podcast preview: latest episode by Apple id, https audio only", async () => {
  const f = (() => Promise.resolve(new Response(JSON.stringify({ results: [{ wrapperType: "track" }, { wrapperType: "podcastEpisode", episodeUrl: "http://x.example/a.mp3" }, { wrapperType: "podcastEpisode", episodeUrl: "https://x.example/b.mp3", trackName: "Ep 2" }] })))) as unknown as typeof fetch;
  assert.deepEqual(await findPreview("podcasts", "Serial", {}, f, null, "123"), { kind: "audio", url: "https://x.example/b.mp3", title: "Ep 2", clip: 60 });
});
