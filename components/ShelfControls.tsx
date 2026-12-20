"use client";
import { useEffect, useState } from "react";
import { SHELF_EVENT, readShelves, shelfLabels, writeShelves } from "@/lib/shelves";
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
    <select
      aria-label={`Shelf for ${item.title}`}
      value={current ?? ""}
      onChange={(e) => {
        const v = e.target.value;
        const s = readShelves();
        if (v === "") delete s[item.id];
        else s[item.id] = v;
        writeShelves(s);
      }}
      className={`min-h-11 w-full rounded-[var(--radius)] border bg-[var(--surface)] px-2 text-xs ${current ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}
    >
      <option value="">Add to shelf</option>
      {shelfLabels(item.pillar).map((l) => (<option key={l} value={l}>{l}</option>))}
    </select>
  );
}
