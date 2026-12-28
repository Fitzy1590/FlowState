"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { knownItems } from "@/lib/useCatalog";
import { useFeed } from "@/lib/useFeed";
import { holdOrder } from "@/lib/rowMix";
import { vocabOf, type TasteVector } from "@/lib/onboardingEngine";
import { SWIPE_STORAGE, type SwipeEvent } from "@/lib/swipeEngine";
import { recommend } from "@/lib/recommendations/forYou";
import { readTaste } from "@/lib/tasteStore";
import { scopeTaste, eventsFor } from "@/lib/tasteScope";
import { matchLabel } from "@/lib/matchLabel";
import { TASTE_EVENT } from "@/lib/reactions";
import type { PillarId } from "@/lib/pillars";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import ReactionButtons from "./ReactionButtons";
import ReviewScoreBar from "./ReviewScoreBar";
import Poster from "./Poster";

const box = "fs-rec mb-8 rounded-[var(--radius)] border border-[var(--accent)] bg-[var(--surface)] p-4";

export default function RecommendedRow({ pillar }: { pillar: PillarId }) {
  const { pool, loading, busy, because } = useFeed(pillar);
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  const [ready, setReady] = useState(false);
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
  const recs = useMemo(() => (taste && !loading ? recommend(pool, scopeTaste(taste, pillar), eventsFor(events, pillar), knownItems(pillar), 20, vocabOf([...pool, ...knownItems(pillar)]), because) : []), [pool, taste, events, loading, pillar, because]);
  // Nothing overlaps the profile: still show unrated titles rather than an empty row.
  const held = useRef<string[]>([]);
  const ordered = holdOrder(held.current, recs, (r) => r.item.id);
  held.current = ordered.map((r) => r.item.id);
  const shown = ordered.length || !taste || loading ? ordered : pool.slice(0, 12).map((item) => ({ item, score: 0, explore: true, reason: "Something new to try" }));
  const rated = eventsFor(events, pillar).filter((e) => e.action !== "preview").length;

  const head = (
    <>
      <h2 id={`${pillar}-foryou`} className="mb-1 text-xl font-semibold">Recommended for you</h2>
      <p className="mb-3 text-xs text-[var(--muted)]">
        Built from your profile{rated ? ` and ${rated} rating${rated === 1 ? "" : "s"}` : ""}. Like or dislike a title and it is replaced by a fresh pick.
      </p>
    </>
  );
  if (!ready) return <section className={box} aria-labelledby={`${pillar}-foryou`}>{head}<p className="text-sm text-[var(--muted)]">Loading your picks.</p></section>;
  if (!taste) return (
    <section className={box} aria-labelledby={`${pillar}-foryou`}>
      {head}
      <p className="mb-3 text-sm">Your profile is empty. Pick a few favourites and we will start recommending.</p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-[var(--accent)] px-4 font-medium text-[var(--bg)]">Set up my profile</Link>
    </section>
  );
  if (loading) return <section className={box} aria-labelledby={`${pillar}-foryou`}>{head}<p className="text-sm text-[var(--muted)]">Finding titles for you.</p></section>;
  if (shown.length === 0) return <section className={box} aria-labelledby={`${pillar}-foryou`}>{head}<p className="text-sm text-[var(--muted)]">{busy ? "Finding more titles for you." : "You have rated everything we could find here. Check back soon for more."}</p></section>;
  return (
    <section className={box} aria-labelledby={`${pillar}-foryou`}>
      {head}
      <ul className="fs-strip flex gap-4 overflow-x-auto pb-3">
        {shown.map(({ item, score, reason, explore }) => (
          <li key={item.id} className="fs-tile flex w-44 shrink-0 flex-col gap-2">
            <SimilarTrigger item={item} className="group block text-left">
              <span className="relative block">
                <Poster item={item} className="transition-transform group-hover:-translate-y-0.5" />
                <span className="font-metric absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-xs text-white">{explore ? "Exploring" : matchLabel(score)}</span>
              </span>
              <span className="mt-2 block text-sm font-medium leading-snug group-hover:text-[var(--accent)]">{item.title}</span>
              <span className="block text-xs text-[var(--muted)]">{reason}</span>
            </SimilarTrigger>
            <div className="fs-tile-extra"><ReviewScoreBar item={item} compact /></div>
            <div className="flex gap-2"><ReactionButtons item={item} /><div className="min-w-0 flex-1"><ShelfControls item={item} /></div></div>
            <div className="fs-tile-extra"><NuvioButton item={item} /><StremioButton item={item} /></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
