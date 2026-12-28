"use client";
import { useEffect, useRef, useState } from "react";
import { previewKind } from "@/lib/preview/previewSource";
import { useMeta } from "@/lib/media/useMeta";
import type { PreviewSource } from "@/lib/media/preview";
import YouTubePlayer from "./YouTubePlayer";
import Credits from "./Credits";
import ReactionButtons from "./ReactionButtons";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import Reviews from "./Reviews";
import { tmdbIdOf } from "@/lib/media/useScores";
import SaveToSpotify from "./SaveToSpotify";
import ReviewScoreBar from "./ReviewScoreBar";
import { itunesPodcastId, pocketCastsUrl } from "@/lib/links";
import type { MockItem } from "@/lib/mockCatalog";

const label = { trailer: "Trailer", track: "Track preview", excerpt: "Summary", narration: "Narrator sample", episode: "Episode sample" } as const;

export default function PreviewPlayer({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const [src, setSrc] = useState<PreviewSource | null>(null);
  const root = useRef<HTMLDivElement>(null);
  // On narrow screens the panel opens below the visible area: bring it into view. Never on wide screens, and not when it is already on screen.
  useEffect(() => {
    const el = root.current;
    if (!el || window.innerWidth >= 1024) return;
    if (el.getBoundingClientRect().top > window.innerHeight - 120) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [item.id]);
  useEffect(() => {
    let live = true;
    setSrc(null);
    fetch(`/api/preview?${new URLSearchParams({ pillar: item.pillar, title: item.title, tmdb: tmdbIdOf(item.id) ?? "", itunes: itunesPodcastId(item.id) ?? "" })}`)
      .then((r) => (r.ok ? r.json() : { kind: "none" }))
      .then((j) => live && setSrc(j))
      .catch(() => live && setSrc({ kind: "none" }));
    return () => { live = false; };
  }, [item.pillar, item.title, item.id]);

  const podcastId = itunesPodcastId(item.id);
  const kind = src?.kind === "none" ? "excerpt" : previewKind[item.pillar];
  const facts = [meta?.year, meta?.rating ? `${meta.rating}/10` : null].filter(Boolean).join("  ·  ");
  return (
    <div ref={root} role="dialog" aria-label={`${label[kind]} for ${item.title}`} className="fs-preview mt-4 lg:mx-auto lg:max-w-4xl overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
      {src?.kind === "youtube" && (
        <YouTubePlayer id={src.id} title={`Trailer for ${item.title}`} />
      )}
      <div className="p-4">
        <h3 className="mb-1 text-lg font-semibold">{item.title}</h3>
        {item.pillar === "music" && <SaveToSpotify title={item.title} />}
        {facts && <p className="font-metric mb-2 text-sm text-[var(--muted)]">{facts}</p>}
        {src?.kind === "spotify" && src.url.startsWith("https://open.spotify.com/embed/show/") && (
          <iframe src={src.url} title={`Episodes of ${item.title}`} height={152} loading="lazy" allow="encrypted-media" className="mb-3 w-full rounded-[var(--radius)] border-0" />
        )}
        {src?.kind === "audio" && (
          <>
            {src.title && <p className="mb-1 text-sm">Latest episode: {src.title}</p>}
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <audio className="mb-3 w-full" controls autoPlay loop={!src.clip} src={src.url} onTimeUpdate={(e) => { if (src.clip && e.currentTarget.currentTime >= src.clip) { e.currentTarget.pause(); e.currentTarget.currentTime = 0; } }} />
          </>
        )}
        <div className="mb-3"><ReviewScoreBar item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} /></div>
        <Reviews key={item.id} item={item} />
        <Credits pillar={item.pillar} title={item.title} id={item.id} />
        <p className="mb-3 mt-2 text-sm text-[var(--muted)]">{meta?.summary ?? (meta ? "No summary available." : "Loading summary.")}</p>
        <ReactionButtons item={item} className="mb-3" />
        <div className="mb-3 max-w-48"><NuvioButton item={item} /><StremioButton item={item} /></div>
        {podcastId && <a href={pocketCastsUrl(podcastId)} target="_blank" rel="noopener noreferrer" className="mb-3 flex min-h-11 max-w-48 items-center justify-center rounded-[var(--radius)] border border-[var(--border)] px-2 text-xs">Open in Pocket Casts</a>}
        <button className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
