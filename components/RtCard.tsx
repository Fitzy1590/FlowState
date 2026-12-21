"use client";
import { useScores, tmdbIdOf } from "@/lib/media/useScores";
import { rtSearchUrl } from "@/lib/links";
import type { MockItem } from "@/lib/mockCatalog";

// Own drawn icons in the RT style: a tomato (fresh = red, rotten = green splat) and a popcorn bucket (hot = full, spilled = empty).
// Not RT's artwork or logo.
function TomatoIcon({ fresh }: { fresh: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-12 w-12 shrink-0">
      {fresh ? (
        <>
          <path d="M24 14c-9 0-16 6-16 15 0 8 6 13 16 13s16-5 16-13c0-9-7-15-16-15Z" fill="#E5484D" />
          <path d="M24 14c-3-3-7-4-10-2 3 1 5 3 6 5 1-1 3-2 4-3Zm0 0c3-3 7-4 10-2-3 1-5 3-6 5-1-1-3-2-4-3Z" fill="#10B981" />
        </>
      ) : (
        <path d="M24 6l4 6 7-2-2 7 6 4-6 3 3 7-7-1-3 6-3-6-7 1 3-7-6-3 6-4-2-7 7 2Z" fill="#10B981" />
      )}
    </svg>
  );
}

function PopcornIcon({ hot }: { hot: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 48 48" className="h-12 w-12 shrink-0">
      {hot ? (
        <>
          <circle cx="17" cy="16" r="5" fill="#F8FAFC" /><circle cx="26" cy="13" r="5" fill="#F8FAFC" /><circle cx="33" cy="18" r="5" fill="#F8FAFC" /><circle cx="22" cy="21" r="5" fill="#F8FAFC" />
        </>
      ) : (
        <path d="M14 22l4-5 5 3 4-4 4 4 5-3 4 5-3 3H17Z" fill="#F8FAFC" />
      )}
      <path d="M12 24h24l-3 17H15Z" fill="#F59E0B" /><path d="M18 24v17M24 24v17M30 24v17" stroke="#0F172A" strokeWidth="2" opacity="0.5" />
    </svg>
  );
}

/** Rotten Tomatoes-style card. Tomatometer and Popcornmeter come from MDBList when its key is set, else OMDb (Tomatometer only). Missing values show as unavailable with a link-out. */
export default function RtCard({ item }: { item: Pick<MockItem, "id" | "pillar" | "title" | "meta"> }) {
  const scores = useScores(item.pillar, item.title, item.meta?.year ?? null, true, tmdbIdOf(item.id));
  if (item.pillar !== "movies" && item.pillar !== "shows" && item.pillar !== "anime" && item.pillar !== "documentaries") return null;
  const find = (name: string) => scores?.find((s) => s.name === name)?.value ?? null;
  const tomato = find("Rotten Tomatoes");
  const popcorn = find("Popcornmeter");
  const critics = find("Critic reviews");
  const audience = find("Audience ratings");
  const tomatoNum = tomato ? parseInt(tomato, 10) : null;
  const popNum = popcorn ? parseInt(popcorn, 10) : null;
  return (
    <a href={rtSearchUrl(item.title)} target="_blank" rel="noopener noreferrer" aria-label={`Rotten Tomatoes for ${item.title}`}
      className="mb-4 flex min-h-11 flex-col gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] p-4 hover:border-[var(--accent)]">
      <span className="flex items-center gap-3">
        {tomatoNum !== null ? <TomatoIcon fresh={tomatoNum >= 60} /> : <span aria-hidden className="h-12 w-12 shrink-0 rounded-full border border-[var(--muted)]" />}
        <span className="flex-1">
          <span className="font-metric block text-2xl font-semibold text-[var(--text)]">{tomato ?? "No score"}</span>
          <span className="block text-xs text-[var(--muted)]">Tomatometer{critics ? ` · ${critics} reviews` : ""}</span>
        </span>
      </span>
      <span className="flex items-center justify-end gap-3 text-right">
        <span className="flex-1">
          <span className="font-metric block text-2xl font-semibold text-[var(--text)]">{popcorn ?? "n/a"}</span>
          <span className="block text-xs text-[var(--muted)]">Popcornmeter{audience ? ` · ${audience} ratings` : ""}</span>
        </span>
        {popNum !== null ? <PopcornIcon hot={popNum >= 60} /> : <span aria-hidden className="h-12 w-12 shrink-0 rounded-full border border-[var(--muted)]" />}
      </span>
      <span className="text-xs text-[var(--muted)]">Open on Rotten Tomatoes for full reviews</span>
    </a>
  );
}
