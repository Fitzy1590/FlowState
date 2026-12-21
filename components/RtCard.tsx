"use client";
import { useScores, tmdbIdOf } from "@/lib/media/useScores";
import { rtSearchUrl } from "@/lib/links";
import type { MockItem } from "@/lib/mockCatalog";

/** Rotten Tomatoes-style card. Tomatometer and Popcornmeter come from MDBList when its key is set, else OMDb (Tomatometer only). Missing values show as unavailable with a link-out. */
export default function RtCard({ item }: { item: Pick<MockItem, "id" | "pillar" | "title" | "meta"> }) {
  const scores = useScores(item.pillar, item.title, item.meta?.year ?? null, true, tmdbIdOf(item.id));
  if (item.pillar !== "movies" && item.pillar !== "shows" && item.pillar !== "anime") return null;
  const find = (name: string) => scores?.find((s) => s.name === name)?.value ?? null;
  const tomato = find("Rotten Tomatoes");
  const popcorn = find("Popcornmeter");
  const critics = find("Critic reviews");
  const audience = find("Audience ratings");
  return (
    <a href={rtSearchUrl(item.title)} target="_blank" rel="noopener noreferrer" aria-label={`Rotten Tomatoes for ${item.title}`}
      className="mb-4 flex min-h-11 flex-col gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] p-3 hover:border-[var(--accent)]">
      <span className="flex items-center gap-4">
        <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${tomato ? "bg-[var(--accent)]" : "border border-[var(--muted)]"}`} />
        <span className="flex-1">
          <span className="font-metric block text-xl font-semibold text-[var(--text)]">{tomato ?? "No score"}</span>
          <span className="block text-xs text-[var(--muted)]">Tomatometer{critics ? ` · ${critics} reviews` : ""}</span>
        </span>
        <span className="flex-1 text-right">
          <span className="font-metric block text-xl font-semibold text-[var(--text)]">{popcorn ?? "n/a"}</span>
          <span className="block text-xs text-[var(--muted)]">Popcornmeter{audience ? ` · ${audience} ratings` : ""}</span>
        </span>
      </span>
      <span className="text-xs text-[var(--muted)]">Open on Rotten Tomatoes for full reviews</span>
    </a>
  );
}
