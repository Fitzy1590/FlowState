"use client";
import { useEffect, useState } from "react";
import { PREVIEW_SECONDS, loopPosition, mockPreviewProvider, type Preview } from "@/lib/preview/previewSource";
import type { MockItem } from "@/lib/mockCatalog";

const label = { trailer: "Trailer", track: "Track preview", excerpt: "Sample excerpt", narration: "Narrator sample" } as const;

export default function PreviewPlayer({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [pos, setPos] = useState(0);
  useEffect(() => { mockPreviewProvider.get(item).then(setPreview); }, [item]);
  useEffect(() => {
    if (!preview) return;
    const t0 = Date.now();
    const id = setInterval(() => setPos(loopPosition(Date.now() - t0, preview.seconds)), 250);
    return () => clearInterval(id); // stop on unmount
  }, [preview]);
  if (!preview) return null;
  return (
    <div role="dialog" aria-label={`${label[preview.kind]} for ${item.title}`} className="mt-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <p className="mb-2">{label[preview.kind]}: {item.title}</p>
      {preview.url === null && <p className="mb-2 text-sm text-[var(--muted)]">No media connected yet. Showing the 30s loop timer only.</p>}
      <div role="progressbar" aria-valuemin={0} aria-valuemax={PREVIEW_SECONDS} aria-valuenow={Math.floor(pos)} className="mb-3 h-2 rounded bg-[var(--border)]">
        <div className="h-2 rounded bg-[var(--accent)]" style={{ width: `${(pos / PREVIEW_SECONDS) * 100}%` }} />
      </div>
      <button className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4" onClick={onClose}>Close</button>
    </div>
  );
}
