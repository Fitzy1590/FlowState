"use client";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { catalogFor, STORAGE, matchScore, type TasteVector } from "@/lib/onboardingEngine";
import { SWIPE_STORAGE, adjustTaste, decide, queue, type SwipeAction, type SwipeEvent } from "@/lib/swipeEngine";
import type { PillarId } from "@/lib/pillars";

const spring = { type: "spring", stiffness: 400, damping: 30 } as const;
const btn = "min-h-11 min-w-11 rounded-[var(--radius)] border border-[var(--border)] px-4 text-[var(--text)] disabled:opacity-40";

export default function SwipeDeck({ pillar }: { pillar: PillarId }) {
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  const [tasteHistory, setTasteHistory] = useState<TasteVector[]>([]);
  const [previewing, setPreviewing] = useState(false);

  useEffect(() => {
    try {
      const t = localStorage.getItem(STORAGE.taste);
      if (t) setTaste(JSON.parse(t));
      const e = localStorage.getItem(SWIPE_STORAGE);
      if (e) setEvents(JSON.parse(e));
    } catch {}
  }, []);

  const items = useMemo(() => catalogFor(pillar), [pillar]);
  const seen = useMemo(() => new Set(events.map((e) => e.itemId)), [events]);
  const deck = useMemo(() => (taste ? queue(items, taste, seen) : []), [items, taste, seen]);
  const top = deck[0];

  function commit(action: SwipeAction) {
    if (!top || !taste) return;
    if (action === "preview") { setPreviewing(true); return; }
    const ev: SwipeEvent = { itemId: top.id, action, ts: Date.now() };
    const nextTaste = adjustTaste(taste, top.tags, action);
    const nextEvents = [...events, ev];
    setTasteHistory((h) => [...h, taste]);
    setTaste(nextTaste);
    setEvents(nextEvents);
    localStorage.setItem(STORAGE.taste, JSON.stringify(nextTaste));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(nextEvents));
  }
  function undo() {
    const prev = tasteHistory[tasteHistory.length - 1];
    if (!prev || events.length === 0) return;
    const nextEvents = events.slice(0, -1);
    setTaste(prev);
    setTasteHistory((h) => h.slice(0, -1));
    setEvents(nextEvents);
    localStorage.setItem(STORAGE.taste, JSON.stringify(prev));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(nextEvents));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") commit("like");
      else if (e.key === "ArrowLeft") commit("pass");
      else if (e.key === "ArrowUp") commit("preview");
      else if (e.key === "Escape") setPreviewing(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!taste) return <p className="text-[var(--muted)]">Finish onboarding on the home page to unlock the deck.</p>;
  if (!top) return <p className="text-[var(--muted)]">Deck empty. Sample data only has 12 items per pillar.</p>;

  return (
    <div>
      <div className="relative mx-auto h-64 max-w-sm touch-none select-none">
        {deck[1] && <div aria-hidden className="absolute inset-0 scale-95 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] opacity-60" />}
        <Card key={top.id} title={top.title} tags={top.tags} score={matchScore(taste, top)} onRelease={commit} />
      </div>
      <div className="mt-4 flex justify-center gap-2">
        <button className={btn} onClick={() => commit("pass")} aria-label="Pass (left arrow)">Pass</button>
        <button className={btn} onClick={() => commit("preview")} aria-label="Preview (up arrow)">Preview</button>
        <button className={btn} onClick={() => commit("like")} aria-label="Like (right arrow)">Like</button>
        <button className={btn} onClick={undo} disabled={events.length === 0} aria-label="Undo last swipe">Undo</button>
      </div>
      <p className="mt-2 text-center text-sm text-[var(--muted)]">Drag or use arrow keys: right like, left pass, up preview.</p>
      {previewing && (
        <div role="dialog" aria-label="Preview" className="mt-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 text-center">
          <p className="mb-2">30s preview for {top.title} arrives with the preview pipeline.</p>
          <button className={btn} onClick={() => setPreviewing(false)}>Close</button>
        </div>
      )}
    </div>
  );
}

function Card({ title, tags, score, onRelease }: { title: string; tags: string[]; score: number; onRelease: (a: SwipeAction) => void }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-12, 12]);
  return (
    <motion.div
      drag
      dragSnapToOrigin
      dragElastic={0.6}
      style={{ x, y, rotate }}
      onDragEnd={(_, i) => {
        const a = decide(i.offset.x, i.offset.y, i.velocity.x, i.velocity.y);
        if (a) onRelease(a);
        else { animate(x, 0, spring); animate(y, 0, spring); }
      }}
      className="absolute inset-0 flex cursor-grab flex-col justify-between rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5 active:cursor-grabbing"
    >
      <div className="font-metric text-sm text-[var(--accent)]">{score}% match</div>
      <h2 className="text-2xl font-semibold">{title}</h2>
      <ul className="flex flex-wrap gap-2 text-sm text-[var(--muted)]">{tags.map((t) => <li key={t} className="rounded-full border border-[var(--border)] px-2">{t}</li>)}</ul>
    </motion.div>
  );
}
