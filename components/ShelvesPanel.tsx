"use client";
import { useEffect, useState } from "react";
import { mockCatalog } from "@/lib/mockCatalog";
import type { PillarId } from "@/lib/pillars";
import { SHELF_EVENT, readShelves, shelfLabels, type Shelves } from "@/lib/shelves";

export default function ShelvesPanel({ pillar }: { pillar: PillarId }) {
  const [shelves, setShelves] = useState<Shelves>({});
  useEffect(() => {
    const sync = () => setShelves(readShelves());
    sync();
    window.addEventListener(SHELF_EVENT, sync);
    return () => window.removeEventListener(SHELF_EVENT, sync);
  }, []);
  const items = mockCatalog.filter((i) => i.pillar === pillar);
  return (
    <section aria-label="Shelves" className="mb-8 grid gap-3 sm:grid-cols-3">
      {shelfLabels(pillar).map((l) => {
        const here = items.filter((i) => shelves[i.id] === l);
        return (
          <div key={l} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <h2 className="mb-1 text-sm font-medium">{l} <span className="font-metric text-[var(--muted)]">{here.length}</span></h2>
            <ul className="text-sm text-[var(--muted)]">
              {here.length === 0 ? <li>Empty</li> : here.map((i) => <li key={i.id}>{i.title}</li>)}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
