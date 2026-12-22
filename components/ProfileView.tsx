"use client";
import { useEffect, useMemo, useState } from "react";
import { pillars } from "@/lib/pillars";
import { type TasteVector } from "@/lib/onboardingEngine";
import { SWIPE_STORAGE, type SwipeEvent } from "@/lib/swipeEngine";
import { knownItems } from "@/lib/useCatalog";
import { readTaste } from "@/lib/tasteStore";
import { TASTE_EVENT } from "@/lib/reactions";
import Poster from "./Poster";
import ReactionButtons from "./ReactionButtons";

export default function ProfileView() {
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        setTaste(readTaste());
        setEvents(JSON.parse(localStorage.getItem(SWIPE_STORAGE) ?? "[]"));
      } catch {}
    };
    read();
    window.addEventListener(TASTE_EVENT, read);
    return () => window.removeEventListener(TASTE_EVENT, read);
  }, []);
  const known = useMemo(() => new Map(pillars.flatMap((p) => knownItems(p.id)).map((i) => [i.id, i])), [events.length]);
  // Taste is kept per section: show each section's own strongest themes, labelled by section.
  const tags = useMemo(() => Object.entries(taste ?? {}).filter(([, v]) => v > 0.02).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]): [string, number] => {
    const [p, ...rest] = k.split(":");
    const label = pillars.find((x) => x.id === p)?.label;
    return [rest.length && label ? `${rest.join(":")} (${label})` : k, v];
  }), [taste]);
  const rated = useMemo(() => events.filter((e) => e.action !== "preview").reverse().map((e) => ({ e, item: known.get(e.itemId) })).filter((x) => x.item), [events, known]);
  if (!taste) return <p className="text-[var(--muted)]">No profile yet. Finish onboarding on the home page.</p>;
  const likes = rated.filter((x) => x.e.action === "like"), passes = rated.filter((x) => x.e.action === "pass");
  const max = tags[0]?.[1] ?? 1;
  const list = (title: string, rows: typeof rated) => (
    <section className="mb-8" aria-label={title}>
      <h2 className="mb-2 text-lg font-medium">{title} <span className="font-metric text-sm text-[var(--muted)]">{rows.length}</span></h2>
      {rows.length === 0 ? <p className="text-sm text-[var(--muted)]">None yet.</p> : (
        <ul className="flex gap-4 overflow-x-auto pb-3">
          {rows.slice(0, 40).map(({ item }) => (
            <li key={item!.id} className="flex w-32 shrink-0 flex-col gap-2">
              <Poster item={item!} />
              <span className="text-xs leading-snug">{item!.title}</span>
              <ReactionButtons item={item!} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <div>
      <section className="mb-8" aria-label="Top themes">
        <h2 className="mb-2 text-lg font-medium">Your strongest themes</h2>
        <ul className="space-y-2">
          {tags.map(([t, v]) => (
            <li key={t} className="flex items-center gap-3 text-sm">
              <span className="w-40 shrink-0">{t}</span>
              <span className="h-2 flex-1 rounded bg-[var(--border)]"><span className="block h-2 rounded bg-[var(--accent)]" style={{ width: `${Math.round((v / max) * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
      </section>
      {list("Liked", likes)}
      {list("Disliked", passes)}
    </div>
  );
}
