"use client";
import { useEffect, useState } from "react";
import { PREVIEW_SECONDS, previewKind } from "@/lib/preview/previewSource";
import { useMeta } from "@/lib/media/useMeta";
import type { PreviewSource } from "@/lib/media/preview";
import ReactionButtons from "./ReactionButtons";
import ReviewScoreBar from "./ReviewScoreBar";
import AddToNuvioButton from "./AddToNuvioButton";
import type { MockItem } from "@/lib/mockCatalog";

const label = { trailer: "Trailer", track: "Track preview", excerpt: "Summary", narration: "Narrator sample" } as const;

export default function PreviewPlayer({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const [src, setSrc] = useState<PreviewSource | null>(null);
  useEffect(() => {
    let live = true;
    setSrc(null);
    fetch(`/api/preview?${new URLSearchParams({ pillar: item.pillar, title: item.title })}`)
      .then((r) => (r.ok ? r.json() : { kind: "none" }))
      .then((j) => live && setSrc(j))
      .catch(() => live && setSrc({ kind: "none" }));
    return () => { live = false; };
  }, [item.pillar, item.title]);

  const kind = src?.kind === "none" ? "excerpt" : previewKind[item.pillar];
  const facts = [meta?.year, meta?.rating ? `${meta.rating}/10` : null].filter(Boolean).join("  ·  ");
  return (
    <div role="dialog" aria-label={`${label[kind]} for ${item.title}`} className="mt-4 overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
      {src?.kind === "youtube" && (
        <div className="aspect-video w-full bg-black">
          <iframe
            title={`Trailer for ${item.title}`}
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${src.id}?start=0&end=${PREVIEW_SECONDS}&autoplay=1&playsinline=1&rel=0&modestbranding=1`}
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      )}
      <div className="p-4">
        <h3 className="mb-1 text-lg font-semibold">{item.title}</h3>
        {facts && <p className="font-metric mb-2 text-sm text-[var(--muted)]">{facts}</p>}
        {src?.kind === "audio" && (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <audio className="mb-3 w-full" controls autoPlay loop src={src.url} />
        )}
        <div className="mb-3"><ReviewScoreBar item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} /></div>
        <p className="mb-3 text-sm text-[var(--muted)]">{meta?.summary ?? (meta ? "No summary available." : "Loading summary.")}</p>
        <ReactionButtons item={item} className="mb-3" />
        <AddToNuvioButton item={item} className="mb-3 mr-2" />
        <button className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
