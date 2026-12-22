import { test } from "node:test";
import assert from "node:assert/strict";
import { seedTaste, splitTitle } from "../lib/spotifyTaste";
import { decrypt, encrypt, pkceChallenge } from "../lib/server/spotifyAuth";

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
