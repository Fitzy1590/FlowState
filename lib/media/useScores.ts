"use client";
import { useEffect, useState } from "react";
import type { PillarId } from "../pillars";
import type { Score } from "./scores";

const cache = new Map<string, Promise<Score[]>>();

function fetchScores(pillar: PillarId, title: string, year: number | null, tmdbId: number | null): Promise<Score[]> {
  const key = `${pillar}:${title}:${year ?? ""}:${tmdbId ?? ""}`;
  let p = cache.get(key);
  if (!p) {
    const q = new URLSearchParams({ pillar, title });
    if (year) q.set("year", String(year));
    if (tmdbId) q.set("tmdb", String(tmdbId));
    p = fetch(`/api/scores?${q}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ scores: Score[] }>).then((j) => j.scores) : []))
      .catch(() => []);
    cache.set(key, p);
  }
  return p;
}

/** Real review scores for a title, or [] when none (null while loading). Request starts only when `enabled`. */
export function useScores(pillar: PillarId, title: string, year: number | null, enabled: boolean, tmdbId: number | null = null): Score[] | null {
  const [scores, setScores] = useState<Score[] | null>(null);
  useEffect(() => {
    if (!enabled || (pillar !== "movies" && pillar !== "shows" && pillar !== "anime" && pillar !== "documentaries" && pillar !== "games")) return;
    let live = true;
    fetchScores(pillar, title, year, tmdbId).then((s) => live && setScores(s));
    return () => { live = false; };
  }, [pillar, title, year, enabled, tmdbId]);
  return scores ?? (pillar === "movies" || pillar === "shows" || pillar === "anime" || pillar === "documentaries" || pillar === "games" ? null : []);
}

/** TMDB id from an item id such as "tmdb-movies-278", or null. */
export function tmdbIdOf(id: string): number | null {
  const m = /^tmdb-(?:movies|shows|anime|documentaries)-(\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}
