import test from "node:test";
import assert from "node:assert/strict";
import { createIgdbProvider } from "../lib/media/igdb";

const game = (id: number, extra: object = {}) => ({ id, name: `Game ${id}`, total_rating: 87, first_release_date: 1_600_000_000, cover: { image_id: "abc123" }, genres: [{ name: "Shooter" }], ...extra });
const fake = (body: unknown, sent: string[] = []) => (async (url: string, init?: RequestInit) => {
  if (url.startsWith("https://id.twitch.tv")) return Response.json({ access_token: "t", expires_in: 3600 });
  sent.push(String(init?.body));
  return Response.json(body);
}) as typeof fetch;
const provider = (f: typeof fetch) => createIgdbProvider({ clientId: "id", clientSecret: "secret", fetch: f });

test("IGDB list maps a row and pages by 20", async () => {
  const sent: string[] = [];
  const [item] = await provider(fake([game(1)], sent)).list("Popular", 3);
  assert.equal(item.id, "igdb-games-1");
  assert.deepEqual(item.tags, ["action"]);
  assert.equal(item.meta?.rating, 8.7);
  assert.equal(item.meta?.year, 2020);
  assert.match(item.meta?.poster ?? "", /abc123\.jpg$/);
  assert.match(sent[0], /offset 40;/);
});

test("IGDB drops an unsafe cover id and nameless rows", async () => {
  const items = await provider(fake([game(1, { cover: { image_id: "../x" } }), { id: 2 }])).list("Best");
  assert.equal(items.length, 1);
  assert.equal(items[0].meta?.poster, null);
});

test("IGDB similar keeps only well-rated-by-many games", async () => {
  const rows = [{ similar_games: [game(2, { total_rating_count: 80 }), game(3, { total_rating_count: 5 })] }];
  assert.deepEqual((await provider(fake(rows)).similar(1)).map((i) => i.id), ["igdb-games-2"]);
});

test("IGDB critic score strips query syntax from the title", async () => {
  const sent: string[] = [];
  await provider(fake([], sent)).criticScore('a"; fields *;');
  assert.doesNotMatch(sent[0].split("; fields name")[0], /"a"|;/);
});

test("IGDB returns nothing when the token request fails", async () => {
  assert.deepEqual(await provider((async () => new Response(null, { status: 401 })) as typeof fetch).list("Trending"), []);
});
