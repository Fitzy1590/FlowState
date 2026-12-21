"use client";
import { useScores } from "@/lib/media/useScores";
import { rtSearchUrl } from "@/lib/links";
import type { MockItem } from "@/lib/mockCatalog";

/** Rotten Tomatoes-style card. Tomatometer comes from OMDb. Audience score and review counts are not in any permitted source here, so they are shown as unavailable with a link-out. */
export default function RtCard({ item }: { item: Pick<MockItem, "pillar" | "title" | "meta"> }) {
  const scores = useScores(item.pillar, item.title, item.meta?.year ?? null, true);
  if (item.pillar !== "movies" && item.pillar !== "shows") return null;
  const tomato = scores?.find((s) => s.name === "Rotten Tomatoes")?.value ?? null;
  return (
    <a href={rtSearchUrl(item.title)} target="_blank" rel="noopener noreferrer" aria-label={`Rotten Tomatoes for ${item.title}`}
      className="mb-4 flex min-h-11 items-center gap-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] p-3 hover:border-[var(--accent)]">
      <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${tomato ? "bg-[var(--accent)]" : "border border-[var(--muted)]"}`} />
      <span className="flex-1">
        <span className="font-metric block text-xl font-semibold text-[var(--text)]">{tomato ?? "No score"}</span>
        <span className="block text-xs text-[var(--muted)]">Tomatometer</span>
      </span>
      <span className="text-right text-xs text-[var(--muted)]">
        Audience score and review count<br />not available here. Open on Rotten Tomatoes
      </span>
    </a>
  );
}
