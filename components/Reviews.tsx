"use client";
import { useState } from "react";
import { tmdbIdOf } from "@/lib/media/useScores";
import { rtSearchUrl } from "@/lib/links";
import type { MockItem } from "@/lib/mockCatalog";
import type { UserReview } from "@/lib/media/tmdb";

const link = "inline-flex min-h-11 items-center text-[var(--accent)] underline";

/** Button that loads the top 3 user reviews (AniList for anime, else TMDB). No licensed critic-review source exists, so critics stay a link-out. */
export default function Reviews({ item }: { item: MockItem }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<UserReview[] | "error" | null>(null);
  if (!["movies", "shows", "anime", "documentaries"].includes(item.pillar)) return null;
  const [source, setSource] = useState("TMDB");
  async function toggle() {
    setOpen(!open);
    if (open || Array.isArray(list)) return;
    setList(null);
    const q = new URLSearchParams({ pillar: item.pillar, title: item.title, tmdb: tmdbIdOf(item.id) ?? "", year: String(item.meta?.year ?? "") });
    const j = await fetch(`/api/reviews?${q}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    setSource(j?.source ?? "TMDB");
    setList(j?.reviews ?? "error");
  }
  return (
    <div className="mb-2 text-sm">
      <button onClick={toggle} aria-expanded={open} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[var(--radius)] border border-[var(--border)] px-2 text-xs text-[var(--muted)]">
        <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round"><path d="M3 4h14v10H9l-4 3v-3H3zM6.5 8h7M6.5 11h4" /></svg>
        Top reviews
      </button>
      {open && (
        <div className="mt-2" aria-live="polite">
          <p className="text-xs text-[var(--muted)]">Viewer reviews from {source}, not professional critics.</p>
          {list === null && <p className="mt-2">Loading.</p>}
          {list === "error" && <p className="mt-2">Could not load reviews. Close and try again.</p>}
          {Array.isArray(list) && list.length === 0 && <p className="mt-2">No viewer reviews for this title yet.</p>}
          {Array.isArray(list) && list.map((r, i) => (
            <article key={i} className="mt-2 rounded-[var(--radius)] border border-[var(--border)] p-3">
              <p className="font-medium">{r.author}{r.rating ? <span className="font-metric text-[var(--muted)]"> · {r.rating}/10</span> : null}</p>
              <p className="mt-1 line-clamp-6 whitespace-pre-line text-[var(--muted)]">{r.text}</p>
              {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer" className={link}>Read on {source}</a>}
            </article>
          ))}
          <a href={rtSearchUrl(item.title)} target="_blank" rel="noopener noreferrer" className={link}>Critic reviews on Rotten Tomatoes</a>
        </div>
      )}
    </div>
  );
}
