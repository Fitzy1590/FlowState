"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { paletteFrom, type ArtPalette } from "./artPalette";
import { allowedArt, artSize } from "./artUrl";

const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => o.disconnect();
};
/** True while the named theme is active. Follows the theme picker without a reload. */
export const useThemeIs = (id: string) =>
  useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === id, () => false);
export const useHouseLights = () => useThemeIs("house-lights");

const cache = new Map<string, Promise<ArtPalette | null>>();

/** Reads a small same-origin copy of the artwork, because a canvas cannot read pixels from another host. */
export function loadPalette(poster: string): Promise<ArtPalette | null> {
  let p = cache.get(poster);
  if (!p) {
    p = (async () => {
      if (!allowedArt(poster)) return null;
      const img = new Image();
      img.src = `/api/art?${new URLSearchParams({ src: artSize(poster, "small") })}`;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 32; c.height = 48;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return null;
      g.drawImage(img, 0, 0, 32, 48);
      return paletteFrom(g.getImageData(0, 0, 32, 48).data);
    })().catch(() => { cache.delete(poster); return null; });
    cache.set(poster, p);
  }
  return p;
}

/** `undefined` while the colours are loading, `null` when there are none to use. */
export function useArtPalette(poster: string | null | undefined, enabled: boolean): ArtPalette | null | undefined {
  const [got, setGot] = useState<{ poster: string; pal: ArtPalette | null }>();
  useEffect(() => {
    if (!enabled || !poster) return;
    let live = true;
    void loadPalette(poster).then((pal) => live && setGot({ poster, pal }));
    return () => { live = false; };
  }, [poster, enabled]);
  if (!enabled || poster === null) return null;
  return got && got.poster === poster ? got.pal : undefined;
}

export const paletteVars = (p: ArtPalette) => Object.fromEntries(Object.entries(p).map(([k, v]) => [`--${k}`, v])) as React.CSSProperties;
