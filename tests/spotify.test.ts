import { test } from "node:test";
import assert from "node:assert/strict";
import { seedTaste, splitTitle } from "../lib/spotifyTaste";
import { decrypt, encrypt, pkceChallenge } from "../lib/server/spotifyAuth";
import { saveToSpotify } from "../lib/server/spotifySave";

test("seedTaste adds a fixed weight, shared by tag, on the swipe scale", () => {
  const t = seedTaste(null, { "music:rock": 3, "music:pop": 1 });
  assert.ok(t["music:rock"] > t["music:pop"]);
  assert.ok(Math.abs(Object.values(t).reduce((n, x) => n + x, 0) - 2) < 1e-9);
  assert.deepEqual(seedTaste({ a: 1 }, {}), { a: 1 });
});
test("splitTitle", () => {
  assert.deepEqual(splitTitle("Radiohead - OK Computer"), { artist: "Radiohead", album: "OK Computer" });
  assert.equal(splitTitle("nodash"), null);
});
test("token encryption round-trips and rejects tampering", () => {
  process.env.SPOTIFY_CLIENT_SECRET = "unit-test-secret";
  const e = encrypt("refresh-abc");
  assert.notEqual(e, "refresh-abc");
  assert.equal(decrypt(e), "refresh-abc");
  assert.equal(decrypt(e.slice(0, -2) + "xx"), null);
});
test("PKCE S256 matches RFC 7636 vector", () => {
  assert.equal(pkceChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});

test("artist title follows the artist; old scope asks to reconnect; refusal is surfaced", async () => {
  const calls: string[] = [];
  const ok = (async (url: string) => { calls.push(url); return url.includes("/search") ? Response.json({ artists: { items: [{ id: "a1", name: "James Taylor" }] } }) : new Response(""); }) as typeof fetch;
  assert.equal((await saveToSpotify("t", "user-follow-modify", "James Taylor", ok)).body.saved, "artist");
  assert.match(calls[1], /uris=spotify%3Aartist%3Aa1/);
  assert.equal((await saveToSpotify("t", "user-library-modify", "James Taylor", ok)).body.reconnect, true);
  const no = (async () => Response.json({ error: { message: "User not registered" } }, { status: 403 })) as typeof fetch;
  assert.match((await saveToSpotify("t", "user-follow-modify", "James Taylor", no)).body.error!, /403: User not registered/);
});
