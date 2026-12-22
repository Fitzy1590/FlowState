"use client";
import { useEffect, useState } from "react";
import { TASTE_EVENT, getReaction, toggleReaction, type Reaction } from "@/lib/reactions";
import type { MockItem } from "@/lib/mockCatalog";

const base = "flex min-h-11 min-w-11 items-center justify-center rounded-[var(--radius)] border transition-colors";
const on = "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]";
const off = "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)]";

function Thumb({ down }: { down?: boolean }) {
  return (
    <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={down ? { transform: "rotate(180deg)" } : undefined}>
      <path d="M6 9v8H3.5V9H6zm0 0l3-6c1.2 0 2 .8 2 1.9V8h4.2a1.6 1.6 0 011.6 1.9l-.9 5.2A1.8 1.8 0 0113.1 16.6H6" />
    </svg>
  );
}

export default function ReactionButtons({ item, className = "" }: { item: Pick<MockItem, "id" | "tags" | "title" | "pillar">; className?: string }) {
  const [r, setR] = useState<Reaction>(null);
  useEffect(() => {
    const sync = () => setR(getReaction(item.id));
    sync();
    window.addEventListener(TASTE_EVENT, sync);
    return () => window.removeEventListener(TASTE_EVENT, sync);
  }, [item.id]);
  return (
    <div className={`flex gap-2 ${className}`} role="group" aria-label={`Rate ${item.title}`}>
      <button type="button" aria-pressed={r === "like"} aria-label={r === "like" ? `Remove like for ${item.title}` : `Like ${item.title}`} className={`${base} ${r === "like" ? on : off}`} onClick={() => setR(toggleReaction(item, "like"))}><Thumb /></button>
      <button type="button" aria-pressed={r === "pass"} aria-label={r === "pass" ? `Remove dislike for ${item.title}` : `Dislike ${item.title}`} className={`${base} ${r === "pass" ? on : off}`} onClick={() => setR(toggleReaction(item, "pass"))}><Thumb down /></button>
    </div>
  );
}
