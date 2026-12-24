"use client";
import { useEffect, useState } from "react";
import type { PillarId } from "../pillars";
import { NO_META, type MediaMeta } from "./metadata";

const cache = new Map<string, Promise<MediaMeta>>();

export function fetchMeta(pillar: PillarId, title: string): Promise<MediaMeta> {
  const key = `${pillar}:${title}`;
  let p = cache.get(key);
  if (!p) {
    p = fetch(`/api/meta?${new URLSearchParams({ pillar, title })}`)
      .then((r) => (r.ok ? (r.json() as Promise<MediaMeta>) : Promise.reject(new Error(String(r.status)))))
      .catch(() => { cache.delete(key); return NO_META; });
    cache.set(key, p);
  }
  return p;
}

/** `meta` is null while loading. Pass `enabled=false` to defer the request (e.g. until visible). */
export function useMeta(pillar: PillarId, title: string, enabled = true, known?: MediaMeta): MediaMeta | null {
  const key = `${pillar}:${title}`;
  const [got, setGot] = useState<{ key: string; meta: MediaMeta }>(); // keyed, so one title's art never shows on another
  useEffect(() => {
    if (!enabled || known) return;
    let live = true;
    fetchMeta(pillar, title).then((m) => live && setGot({ key: `${pillar}:${title}`, meta: m }));
    return () => { live = false; };
  }, [pillar, title, enabled, known]);
  return known ?? (got?.key === key ? got.meta : null);
}
