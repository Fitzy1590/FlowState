import test from "node:test";
import assert from "node:assert/strict";
import { applyEvents, deepLink, deltaBody, expiresAt, headers, libraryItem, parseSession, pushItemsBody, type LibraryEvent } from "../lib/sync/nuvio/contract";
import { open, seal } from "../lib/sync/nuvio/vault";

const jwt = (exp: number) => `h.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.s`;

test("headers: bearer, apikey, json; no Prefer", () => {
  const h = headers("abc");
  assert.equal(h.Authorization, "Bearer abc");
  assert.match(h.apikey, /^sb_publishable_/);
  assert.equal(h["Content-Type"], "application/json");
  assert.equal("Prefer" in h, false);
});

test("libraryItem uses tmdb: ids and movie|series only", () => {
  const m = libraryItem({ tmdbId: 550, pillar: "movies", title: "Fight Club", year: 1999 }, 5)!;
  assert.deepEqual([m.content_id, m.content_type, m.release_info, m.added_at], ["tmdb:550", "movie", "1999", 5]);
  assert.equal(libraryItem({ tmdbId: 1396, pillar: "shows", title: "BB" })!.content_type, "series");
  assert.equal(libraryItem({ tmdbId: 1, pillar: "games", title: "x" }), null);
  assert.equal(libraryItem({ tmdbId: 0, pillar: "movies", title: "x" }), null);
});

test("push body shape and 500 cap", () => {
  const items = Array.from({ length: 600 }, (_, i) => libraryItem({ tmdbId: i + 1, pillar: "movies", title: "t" })!);
  const b = pushItemsBody(items, "o");
  assert.equal(b.p_profile_id, 1);
  assert.equal(b.p_origin_client_id, "o");
  assert.equal(b.p_items.length, 500);
  assert.deepEqual(Object.keys(deltaBody(3, 5000)), ["p_profile_id", "p_since_event_id", "p_limit"]);
  assert.equal(deltaBody(3, 5000).p_limit, 1000);
});

test("applyEvents: ascending order, delete wins when later, cursor is max", () => {
  const ev = (event_id: number, operation: "upsert" | "delete", id = "tmdb:1"): LibraryEvent => ({ event_id, operation, content_id: id, content_type: "movie", name: `n${event_id}` });
  const r = applyEvents(new Map(), [ev(3, "delete"), ev(1, "upsert"), ev(2, "upsert", "tmdb:2")], 0);
  assert.deepEqual([...r.state.keys()], ["movie:tmdb:2"]);
  assert.equal(r.cursor, 3);
  assert.equal(applyEvents(new Map(), [], 7).cursor, 7);
});

test("parseSession: pasted JSON, nested, plain, junk", () => {
  const a = jwt(1);
  assert.deepEqual(parseSession(JSON.stringify({ access_token: a, refresh_token: "refresh123" })), { access: a, refresh: "refresh123" });
  assert.deepEqual(parseSession(JSON.stringify({ currentSession: { access_token: a, refresh_token: "refresh123" } })), { access: a, refresh: "refresh123" });
  assert.deepEqual(parseSession(a, "refresh123"), { access: a, refresh: "refresh123" });
  assert.equal(parseSession("nope", "x"), null);
  assert.equal(parseSession("{bad"), null);
});

test("expiresAt reads jwt exp in ms", () => {
  assert.equal(expiresAt(jwt(100)), 100000);
  assert.equal(expiresAt("garbage"), null);
});

test("deepLink", () => assert.equal(deepLink(550, "movie"), "nuvio://tmdb/movie/550"));

test("vault round-trips and rejects tampering", () => {
  const k = Buffer.alloc(32, 7);
  const s = seal({ access: "a", refresh: "r" }, k);
  assert.deepEqual(open(s, k), { access: "a", refresh: "r" });
  assert.throws(() => open({ ...s, tag: Buffer.alloc(16).toString("base64") }, k));
});
