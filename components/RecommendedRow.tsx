"use client";
import { useEffect, useMemo, useState } from "react";
import { useDeckItems, knownItems } from "@/lib/useCatalog";
import { STORAGE, type TasteVector } from "@/lib/onboardingEngine";
import { SWIPE_STORAGE, type SwipeEvent } from "@/lib/swipeEngine";
import { recommend } from "@/lib/recommendations/forYou";
import type { PillarId } from "@/lib/pillars";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import Poster from "./Poster";
import ReactionButtons from "./ReactionButtons";
import { TASTE_EVENT } from "@/lib/reactions";

export default function RecommendedRow({ pillar }: { pillar: PillarId }) {
  const { items, loading } = useDeckItems(pillar);
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        const t = localStorage.getItem(STORAGE.taste);
        setTaste(t ? JSON.parse(t) : null);
        setEvents(JSON.parse(localStorage.getItem(SWIPE_STORAGE) ?? "[]"));
      } catch {}
    };
    read();
    window.addEventListener(TASTE_EVENT, read);
    return () => window.removeEventListener(TASTE_EVENT, read);
  }, []);
  const recs = useMemo(() => (taste && !loading ? recommend(items, taste, events, knownItems(pillar)) : []), [items, taste, events, loading, pillar]);
  if (!taste || recs.length === 0) return null;
  return (
    <section className="mb-8" aria-labelledby={`${pillar}-foryou`}>
      <h2 id={`${pillar}-foryou`} className="mb-1 text-lg font-medium">Recommended for you</h2>
      <p className="mb-2 text-xs text-[var(--muted)]">Ranked by match with your likes. Updates as you swipe.</p>
      <ul className="flex gap-4 overflow-x-auto pb-3">
        {recs.map(({ item, score, reason }) => (
          <li key={item.id} className="flex w-44 shrink-0 flex-col gap-2">
            <SimilarTrigger item={item} className="group block text-left">
              <span className="relative block">
                <Poster item={item} className="transition-transform group-hover:-translate-y-0.5" />
                <span className="font-metric absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-xs text-white">{score}% match</span>
              </span>
              <span className="mt-2 block text-sm font-medium leading-snug group-hover:text-[var(--accent)]">{item.title}</span>
              <span className="block text-xs text-[var(--muted)]">{reason}</span>
            </SimilarTrigger>
            <div className="flex gap-2"><ReactionButtons item={item} /><div className="min-w-0 flex-1"><ShelfControls item={item} /></div></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
