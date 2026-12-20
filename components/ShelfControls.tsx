"use client";
import { useEffect, useState } from "react";
import { SHELF_EVENT, readShelves, setShelf, shelfLabels, writeShelves } from "@/lib/shelves";
import type { MockItem } from "@/lib/mockCatalog";

export default function ShelfControls({ item }: { item: MockItem }) {
  const [current, setCurrent] = useState<string | undefined>();
  useEffect(() => {
    const sync = () => setCurrent(readShelves()[item.id]);
    sync();
    window.addEventListener(SHELF_EVENT, sync);
    return () => window.removeEventListener(SHELF_EVENT, sync);
  }, [item.id]);
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={`Shelf for ${item.title}`}>
      {shelfLabels(item.pillar).map((l) => (
        <button
          key={l}
          aria-pressed={current === l}
          onClick={() => writeShelves(setShelf(readShelves(), item.id, l))}
          className={`min-h-11 rounded-[var(--radius)] border px-2 text-xs ${current === l ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
