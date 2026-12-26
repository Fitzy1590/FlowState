"use client";
import { useEffect, useRef, useState } from "react";
import { reviewSources } from "@/lib/reviewLinks";
import { tmdbIdOf, useScores } from "@/lib/media/useScores";
import type { MockItem } from "@/lib/mockCatalog";

const SOURCE_LABEL: Record<string, string> = { tmdb: "TMDB", igdb: "IGDB", googlebooks: "Google Books", rawg: "RAWG" };
const chip = "inline-flex min-h-6 items-center gap-1 rounded-full border px-2 text-xs";

/** Numeric scores from licensed or open APIs (OMDb, OpenCritic, IGDB, TMDB, Google Books). Sources with no legitimate number stay link-outs. */
export default function ReviewScoreBar({ item, compact = false }: { item: Pick<MockItem, "id" | "pillar" | "title" | "meta">; compact?: boolean }) {
  const ref = useRef<HTMLUListElement>(null);
  const [seen, setSeen] = useState(!compact);
  useEffect(() => {
    if (seen || !ref.current) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && (setSeen(true), io.disconnect()), { rootMargin: "200px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [seen]);
  const scores = useScores(item.pillar, item.title, item.meta?.year ?? null, seen, tmdbIdOf(item.id)) ?? [];
  const links = reviewSources[item.pillar];
  const base = item.meta?.rating && item.meta.source !== "none" && item.meta.source !== "itunes" && item.meta.source !== "spotify"
    ? { name: SOURCE_LABEL[item.meta.source] ?? item.meta.source, value: `${item.meta.rating.toFixed(1)}/10` }
    : null;
  // Rotten Tomatoes then Metacritic lead; vote counts are not scores (RtCard shows them).
  const rank = (n: string) => (n === "Rotten Tomatoes" ? 0 : n === "Metacritic" ? 1 : 2);
  const numeric = [...scores.filter((s) => s.name !== "Critic reviews" && s.name !== "Audience ratings"), ...(base ? [base] : [])].sort((a, b) => rank(a.name) - rank(b.name));
  const withNumbers = new Set(numeric.map((s) => s.name));
  const outs = compact ? [] : links.filter((s) => !withNumbers.has(s.name));
  if (numeric.length === 0 && outs.length === 0) return <ul ref={ref} />;
  return (
    <ul ref={ref} className="flex flex-wrap gap-1" aria-label={`Scores for ${item.title}`}>
      {numeric.slice(0, compact ? 3 : 6).map((s) => {
        const src = links.find((l) => l.name === s.name);
        const body = <><span className="text-[var(--muted)]">{s.name}</span><span className="font-metric font-medium text-[var(--text)]">{s.value}</span></>;
        return (
          <li key={s.name}>
            {src && !compact
              ? <a href={src.url(item.title)} target="_blank" rel="noopener noreferrer" className={`${chip} min-h-11 border-[var(--accent)] hover:text-[var(--accent)]`}>{body}</a>
              : <span className={`${chip} border-[var(--border)]`}>{body}</span>}
          </li>
        );
      })}
      {outs.map((s) => (
        <li key={s.name}>
          <a href={s.url(item.title)} target="_blank" rel="noopener noreferrer" className={`${chip} min-h-11 border-[var(--border)] text-[var(--muted)] hover:text-[var(--accent)]`}>{s.name}</a>
        </li>
      ))}
    </ul>
  );
}
