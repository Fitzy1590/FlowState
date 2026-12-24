import { test } from "node:test";
import assert from "node:assert/strict";
import { paletteFrom, type ArtPalette } from "../lib/artPalette";
import { allowedArt, artSize } from "../lib/artUrl";

const lum = (h: string) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const solid = (...cs: number[][]) => cs.flatMap((c) => Array.from({ length: 50 }, () => [...c, 255]).flat());

test("artwork palettes meet AA contrast for any colours", () => {
  const steps = [0, 85, 170, 255];
  for (const r of steps) for (const g of steps) for (const b of steps) for (const other of [[0, 0, 0], [255, 255, 255], [20, 60, 90]]) {
    const p = paletteFrom(solid([r, g, b], other)) as ArtPalette;
    for (const [a, z] of [["text", "bg"], ["text", "surface"], ["text", "border"], ["muted", "bg"], ["muted", "surface"], ["accent", "bg"], ["accent2", "bg"]] as const) {
      assert.ok(ratio(p[a], p[z]) >= 4.5, `${a}/${z} ${ratio(p[a], p[z]).toFixed(2)} for ${[r, g, b]} + ${other}`);
    }
  }
});

test("palette follows the artwork hue, stays neutral for black and white, and is null with no pixels", () => {
  const ch = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r, , b] = ch((paletteFrom(solid([230, 90, 40], [30, 10, 10])) as ArtPalette).accent);
  assert.ok(r > b + 60, "orange art gives a warm accent");
  const [r2, , b2] = ch((paletteFrom(solid([40, 110, 230], [5, 10, 40])) as ArtPalette).accent);
  assert.ok(b2 > r2 + 60, "blue art gives a cool accent");
  const grey = ch((paletteFrom(solid([200, 200, 200], [10, 10, 10])) as ArtPalette).accent);
  assert.ok(Math.max(...grey) - Math.min(...grey) < 16);
  assert.equal(paletteFrom([]), null);
});

test("art proxy only accepts https URLs on known artwork hosts", () => {
  assert.ok(allowedArt("https://image.tmdb.org/t/p/w92/a.jpg"));
  assert.ok(allowedArt("https://is1-ssl.mzstatic.com/a/100x100bb.jpg"));
  for (const bad of [null, "", "http://image.tmdb.org/a.jpg", "https://image.tmdb.org.evil.com/a.jpg", "https://evil.com/?image.tmdb.org", "https://image.tmdb.org@evil.com/a.jpg", "https://a@image.tmdb.org/a.jpg", "https://image.tmdb.org:8443/a.jpg", "https://169.254.169.254/latest", "https://x.evil.mzstatic.com.co/a.jpg"]) assert.equal(allowedArt(bad), null, String(bad));
});

test("artSize swaps only the size part of known artwork URLs", () => {
  assert.equal(artSize("https://image.tmdb.org/t/p/w342/a.jpg", "small"), "https://image.tmdb.org/t/p/w92/a.jpg");
  assert.equal(artSize("https://images.igdb.com/igdb/image/upload/t_cover_big/co1.jpg", "large"), "https://images.igdb.com/igdb/image/upload/t_720p/co1.jpg");
  assert.equal(artSize("https://is1-ssl.mzstatic.com/a/b/300x300bb.jpg", "large"), "https://is1-ssl.mzstatic.com/a/b/900x900bb.jpg");
  assert.equal(artSize("https://i.scdn.co/image/ab67", "large"), "https://i.scdn.co/image/ab67");
});
