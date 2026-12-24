"use client";
import { useEffect, useState } from "react";
import type { PillarId } from "../pillars";
import type { Score } from "./scores";

const cache = new Map<string, Promise<Score[]>>();

function fetchScores(pillar: PillarId, title: string, year: number | null, tmdbRef: string | null): Promise<Score[]> {
  const key = `${pillar}:${title}:${year ?? ""}:${tmdbRef ?? ""}`;
  let p = cache.get(key);
  if (!p) {
    const q = new URLSearchParams({ pillar, title });
    if (year) q.set("year", String(year));
    if (tmdbRef) q.set("tmdb", tmdbRef);
    p = fetch(`/api/scores?${q}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ scores: Score[] }>).then((j) => j.scores) : Promise.reject(new Error(String(r.status)))))
      .then((s) => { if (!s.length) cache.delete(key); return s; })
      .catch(() => { cache.delete(key); return []; });
    cache.set(key, p);
  }
  return p;
}

/** Real review scores for a title, or [] when none (null while loading). Request starts only when `enabled`. */
export function useScores(pillar: PillarId, title: string, year: number | null, enabled: boolean, tmdbRef: string | null = null): Score[] | null {
  const [scores, setScores] = useState<Score[] | null>(null);
  useEffect(() => {
    if (!enabled || (pillar !== "movies" && pillar !== "shows" && pillar !== "anime" && pillar !== "documentaries" && pillar !== "games")) return;
    let live = true;
    fetchScores(pillar, title, year, tmdbRef).then((s) => live && setScores(s));
    return () => { live = false; };
  }, [pillar, title, year, enabled, tmdbRef]);
  return scores ?? (pillar === "movies" || pillar === "shows" || pillar === "anime" || pillar === "documentaries" || pillar === "games" ? null : []);
}

/** TMDB reference "movie:278" or "tv:123" from an item id such as "tmdb-movies-278" or "tmdb-documentaries-tv-123", or null. */
export function tmdbIdOf(id: string): string | null {
  const m = /^tmdb-(movies|shows|anime|documentaries)-(tv-)?(\d+)$/.exec(id);
  if (!m) return null;
  const kind = m[1] === "movies" || (m[1] === "documentaries" && !m[2]) ? "movie" : "tv";
  return `${kind}:${m[3]}`;
}
