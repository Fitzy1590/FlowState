"use client";
import { useEffect, useMemo, useState } from "react";
import { useFeed, feature, featuredFor } from "@/lib/useFeed";
import { matchScore, vocabOf, type TasteVector } from "@/lib/onboardingEngine";
import { SWIPE_STORAGE, type SwipeEvent } from "@/lib/swipeEngine";
import { curate, isEstablished } from "@/lib/recommendations/curate";
import { readTaste } from "@/lib/tasteStore";
import { scopeTaste, eventsFor } from "@/lib/tasteScope";
import { matchLabel } from "@/lib/matchLabel";
import { TASTE_EVENT } from "@/lib/reactions";
import { useMeta } from "@/lib/media/useMeta";
import type { PillarId } from "@/lib/pillars";
import { useHouseLights, useThemeIs } from "@/lib/useArtPalette";
import Poster from "./Poster";
import SimilarTrigger from "./SimilarTrigger";

/** Feature block for a pillar. Structure is shared; each theme lays it out differently (see lib/themes.ts). Shows the best unrated match once a profile exists, else the first trending title. Shown only on the first visit to a section; the title is then left out of the deck and rows. */
export default function PillarHero({ pillar }: { pillar: PillarId }) {
  const { pool, rows, loading, because } = useFeed(pillar);
  const [shownBefore] = useState(() => !!featuredFor(pillar));
  const house = useHouseLights(); // its deck already opens on the best match, full screen
  const sheet = useThemeIs("contact-sheet"); // posters first: no feature block above the sheet
  const [ready, setReady] = useState(false);
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        setTaste(readTaste());
        setEvents(JSON.parse(localStorage.getItem(SWIPE_STORAGE) ?? "[]"));
      } catch {}
      setReady(true);
    };
    read();
    window.addEventListener(TASTE_EVENT, read);
    return () => window.removeEventListener(TASTE_EVENT, read);
  }, []);
  const candidate = useMemo(() => {
    if (shownBefore || !ready || loading) return null;
    if (taste && pool.length) {
      const seen = new Set(events.map((e) => e.itemId));
      const st = scopeTaste(taste, pillar);
      const r = curate(pool, st, seen, isEstablished(eventsFor(events, pillar)), vocabOf(pool), because).find((x) => !x.explore && x.score > 0);
      if (r) return { item: r.item, score: r.score, reason: "Top match for you" };
    }
    const first = rows.Trending[0] ?? pool[0];
    return first ? { item: first, score: taste ? matchScore(scopeTaste(taste, pillar), first, vocabOf(pool)) : 0, reason: "Trending now" } : null;
  }, [taste, pool, rows, events, pillar, shownBefore, ready, loading, because]);
  useEffect(() => { if (candidate && !house && !sheet) feature(pillar, candidate); }, [candidate, pillar, house, sheet]);
  const pick = shownBefore ? null : featuredFor(pillar) ?? null;
  const meta = useMeta(pick?.item.pillar ?? pillar, pick?.item.title ?? "", !!pick, pick?.item.meta as never);
  if (house || sheet || !pick || events.some((e) => e.itemId === pick.item.id && e.action !== "preview")) return null;
  const { item, score, reason } = pick;
  return (
    <section className="fs-hero" aria-label="Featured">
      <div className="fs-hero-body">
        <p className="fs-hero-kicker mb-2 text-sm">{reason}</p>
        <h2 className="fs-hero-title">{item.title}</h2>
        {meta?.summary && <p className="fs-hero-sum mt-3 line-clamp-3 max-w-xl text-[var(--muted)]">{meta.summary}</p>}
        <div className="fs-hero-stats font-metric">
          {score > 0 && <span>{matchLabel(score)}</span>}
          {meta?.rating ? <span>{meta.rating.toFixed(1)}<small>rating</small></span> : null}
          {meta?.year ? <span>{meta.year}<small>year</small></span> : null}
          <span>{events.filter((e) => e.action !== "preview").length}<small>rated</small></span>
        </div>
        <div className="fs-hero-cta mt-5 flex">
          <SimilarTrigger item={item} className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--bg)]">Open details</SimilarTrigger>
        </div>
      </div>
      <div className="fs-hero-art"><Poster item={item} className="!aspect-auto h-full w-full" /></div>
    </section>
  );
}
