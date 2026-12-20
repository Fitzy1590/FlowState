"use client";
import { useEffect, useState } from "react";
import type { PillarId } from "@/lib/pillars";
import type { Credits as C } from "@/lib/media/tmdb";

const cache = new Map<string, Promise<C | null>>();
function load(pillar: PillarId, title: string) {
  const k = `${pillar}:${title}`;
  let p = cache.get(k);
  if (!p) {
    p = fetch(`/api/credits?${new URLSearchParams({ pillar, title })}`).then((r) => (r.ok ? (r.json() as Promise<C>) : null)).catch(() => null);
    cache.set(k, p);
  }
  return p;
}

/** Director/creators and top-billed cast for movies and shows. Renders nothing for other pillars or when TMDB has none. */
export default function Credits({ pillar, title }: { pillar: PillarId; title: string }) {
  const [c, setC] = useState<C | null>(null);
  const on = pillar === "movies" || pillar === "shows";
  useEffect(() => {
    if (!on) return;
    let live = true;
    setC(null);
    load(pillar, title).then((v) => live && setC(v));
    return () => { live = false; };
  }, [on, pillar, title]);
  if (!c) return null;
  const lead = pillar === "movies" ? { label: "Director", names: c.directors } : { label: "Created by", names: c.creators };
  if (!lead.names.length && !c.cast.length) return null;
  return (
    <dl className="mt-2 space-y-1 text-sm">
      {lead.names.length > 0 && <div><dt className="inline text-[var(--muted)]">{lead.label}: </dt><dd className="inline">{lead.names.join(", ")}</dd></div>}
      {c.cast.length > 0 && <div><dt className="inline text-[var(--muted)]">Starring: </dt><dd className="inline">{c.cast.join(", ")}</dd></div>}
    </dl>
  );
}
