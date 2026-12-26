import test from "node:test";
import assert from "node:assert/strict";
import { decrypt, encrypt } from "../lib/server/spotifyAuth";

test("Spotify refresh tokens round-trip and reject tampering", () => {
  process.env.SPOTIFY_TOKEN_KEY = "test-key";
  const blob = encrypt("refresh-123");
  assert.ok(!blob.includes("refresh-123"));
  assert.equal(decrypt(blob), "refresh-123");
  const [iv, tag, body] = blob.split(".");
  assert.equal(decrypt([iv, tag, `${body[0] === "A" ? "B" : "A"}${body.slice(1)}`].join(".")), null);
  process.env.SPOTIFY_TOKEN_KEY = "other-key";
  assert.equal(decrypt(blob), null);
  delete process.env.SPOTIFY_TOKEN_KEY;
});
