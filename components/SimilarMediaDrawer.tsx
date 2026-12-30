"use client";
import { useEffect, useState } from "react";
import { pillars, type PillarId } from "@/lib/pillars";
import { knownItems } from "@/lib/useCatalog";
import { similarIn } from "@/lib/recommendations/crossMediaEngine";
import type { MockItem } from "@/lib/mockCatalog";
import ReviewScoreBar from "./ReviewScoreBar";
import { useMeta } from "@/lib/media/useMeta";
import { paletteVars, useArtPalette, useHouseLights } from "@/lib/useArtPalette";
import Poster from "./Poster";
import Credits from "./Credits";
import ReactionButtons from "./ReactionButtons";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";

export default function SimilarMediaDrawer({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const [tab, setTab] = useState<PillarId>(item.pillar);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Read during the first render: autoFocus has already moved focus by the time an effect runs.
  const [from] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => () => from?.focus(), [from]);
  const results = similarIn(item, tab, 5, knownItems(tab));
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const pal = useArtPalette(meta ? meta.poster : undefined, useHouseLights());
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Similar to ${item.title}`}
        style={pal ? paletteVars(pal) : undefined}
        className="fs-drawer h-full w-full max-w-md overflow-y-auto border-l border-[var(--border)] bg-[var(--bg)] p-4 text-[var(--text)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">Similar to {item.title}</h2>
          <button className="min-h-11 min-w-11 rounded-[var(--radius)] border border-[var(--border)]" onClick={onClose} aria-label="Close" autoFocus>Close</button>
        </div>
        <div className="mb-5 flex gap-4">
          <Poster item={item} className="w-28 shrink-0" />
          <div className="min-w-0">
            <ReactionButtons item={item} className="mb-2" />
            <div className="mb-2 max-w-48"><NuvioButton item={item} /><StremioButton item={item} /></div>
            <p className="font-metric text-sm text-[var(--muted)]">
              {[meta?.year, meta?.rating ? `${meta.rating}/10` : null].filter(Boolean).join(" · ")}
            </p>
            <p className="mt-1 text-sm leading-relaxed">
              {meta === null
                ? "Loading summary."
                : meta.summary ?? (item.pillar === "movies" || item.pillar === "shows"
                    ? "No summary available. Add a TMDB key to load posters and summaries."
                    : item.pillar === "games"
                      ? "No summary available. Add IGDB or RAWG keys to load game art and summaries."
                      : "No summary available for this title.")}
            </p>
            <Credits pillar={item.pillar} title={item.title} id={item.id} />
            {meta && meta.source !== "none" && (
              <p className="mt-2 text-xs text-[var(--muted)]">
                Data:{" "}
                {meta.source === "rawg" ? <a className="underline" href="https://rawg.io" target="_blank" rel="noopener noreferrer">RAWG</a> : { tmdb: "TMDB", igdb: "IGDB", spotify: "Spotify", itunes: "Apple iTunes Search", googlebooks: "Google Books" }[meta.source]}
              </p>
            )}
          </div>
        </div>
        <div className="mb-5"><ReviewScoreBar item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} /></div>
        <h3 className="mb-1 text-sm font-medium text-[var(--muted)]">Similar across media</h3>
        <p className="mb-2 text-xs text-[var(--muted)]">Matched by shared themes against titles you have seen on this device plus our samples.</p>
        <div role="tablist" className="mb-3 flex flex-wrap gap-1">
          {pillars.map((p) => (
            <button
              key={p.id}
              role="tab"
              aria-selected={tab === p.id}
              onClick={() => setTab(p.id)}
              className={`min-h-11 rounded-[var(--radius)] px-3 text-sm ${tab === p.id ? "bg-[var(--accent)] text-[var(--bg)]" : "border border-[var(--border)] text-[var(--text)]"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
        <ul className="space-y-2">
          {results.length === 0 && <li className="text-[var(--muted)]">No matches yet.</li>}
          {results.map((r) => (
            <li key={r.id} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="font-medium">{r.title}</div>
              <div className="text-xs text-[var(--muted)]">{r.tags.join(", ")}</div>
            </li>
          ))}
        </ul>
        </div>
      </div>
    </div>
  );
}
