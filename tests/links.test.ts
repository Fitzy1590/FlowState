import { test } from "node:test";
import assert from "node:assert/strict";
import { rtSearchUrl, splitMusicTitle } from "../lib/links";
import { resolveSpotifyLinks } from "../lib/media/spotifyLinks";

test("rtSearchUrl encodes the name", () => {
  assert.equal(rtSearchUrl("Zoë Kravitz & Co"), "https://www.rottentomatoes.com/search?search=Zo%C3%AB%20Kravitz%20%26%20Co");
});

test("splitMusicTitle", () => {
  assert.deepEqual(splitMusicTitle("itunes-music-1", "Adele - 30 - Deluxe"), { artist: "Adele", album: "30 - Deluxe" });
  assert.deepEqual(splitMusicTitle("itunes-artist-9", "Adele"), { artist: "Adele", album: null });
});

test("resolveSpotifyLinks falls back to search URLs without keys", async () => {
  const l = await resolveSpotifyLinks("Adele", "30", {});
  assert.equal(l.artist, "https://open.spotify.com/search/Adele");
  assert.equal(l.album, "https://open.spotify.com/search/Adele%2030");
});

test("resolveSpotifyLinks uses exact URLs and ignores non-Spotify hosts", async () => {
  const f = (async (u: string) => {
    if (u.includes("/api/token")) return new Response(JSON.stringify({ access_token: "t", expires_in: 3600 }));
    const type = new URL(u).searchParams.get("type");
    return new Response(JSON.stringify(type === "artist"
      ? { artists: { items: [{ name: "Adele", external_urls: { spotify: "https://open.spotify.com/artist/abc" } }] } }
      : { albums: { items: [{ name: "30", external_urls: { spotify: "https://evil.example/x" } }] } }));
  }) as unknown as typeof fetch;
  const l = await resolveSpotifyLinks("Adele", "30", { id: "i", secret: "s" }, f);
  assert.equal(l.artist, "https://open.spotify.com/artist/abc");
  assert.equal(l.album, "https://open.spotify.com/search/Adele%2030");
});
