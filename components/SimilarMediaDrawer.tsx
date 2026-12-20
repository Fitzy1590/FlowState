"use client";
import { useEffect, useState } from "react";
import { pillars, type PillarId } from "@/lib/pillars";
import { similarIn } from "@/lib/recommendations/crossMediaEngine";
import type { MockItem } from "@/lib/mockCatalog";

export default function SimilarMediaDrawer({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const [tab, setTab] = useState<PillarId>(pillars[0].id);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const results = similarIn(item, tab);
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Similar to ${item.title}`}
        className="h-full w-full max-w-md overflow-y-auto border-l border-[var(--border)] bg-[var(--bg)] p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <h2 className="text-lg font-semibold">Similar to {item.title}</h2>
          <button className="min-h-11 min-w-11 rounded-[var(--radius)] border border-[var(--border)]" onClick={onClose} aria-label="Close">Close</button>
        </div>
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
        <ul role="tabpanel" className="space-y-2">
          {results.length === 0 && <li className="text-[var(--muted)]">No matches in sample data.</li>}
          {results.map((r) => (
            <li key={r.id} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="font-medium">{r.title}</div>
              <div className="text-xs text-[var(--muted)]">{r.tags.join(", ")}</div>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-[var(--muted)]">Sample data. Matching is by shared tags.</p>
      </aside>
    </div>
  );
}
