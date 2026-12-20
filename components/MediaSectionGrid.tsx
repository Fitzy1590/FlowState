"use client";
import { mockQuality, sections, type Section } from "@/lib/mockRank";
import { useSection } from "@/lib/useCatalog";
import { mixRows } from "@/lib/rowMix";
import { mockCatalog, type MockItem } from "@/lib/mockCatalog";
import { useMemo, useState } from "react";
import type { PillarId } from "@/lib/pillars";
import StreamBadge from "./StreamBadge";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import Poster from "./Poster";
import ReactionButtons from "./ReactionButtons";

function SectionRow({ pillar, s, items, isLive }: { pillar: PillarId; s: Section; items: MockItem[]; isLive: boolean }) {
  return (
        <section className="mb-8" aria-labelledby={`${pillar}-${s}`}>
          <h2 id={`${pillar}-${s}`} className="mb-2 text-lg font-medium">{s}{!isLive && <span className="ml-2 text-xs font-normal text-[var(--muted)]">sample</span>}</h2>
          <ul className="flex gap-4 overflow-x-auto pb-3">
            {items.map((item) => {
              const q = isLive ? null : mockQuality(item);
              return (
                <li key={item.id} className="flex w-44 shrink-0 flex-col gap-2">
                  <SimilarTrigger item={item} className="group block text-left">
                    <span className="relative block">
                      <Poster item={item} className="transition-transform group-hover:-translate-y-0.5" />
                      {q && <span className="absolute left-2 top-2"><StreamBadge quality={q} /></span>}
                      {item.meta?.rating ? <span className="font-metric absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-xs text-white">{item.meta.rating.toFixed(1)}</span> : null}
                    </span>
                    <span className="mt-2 block text-sm font-medium leading-snug group-hover:text-[var(--accent)]">{item.title}</span>
                    {item.meta?.year ? <span className="font-metric block text-xs text-[var(--muted)]">{item.meta.year}</span> : null}
                  </SimilarTrigger>
                  <div className="flex gap-2"><ReactionButtons item={item} /><div className="min-w-0 flex-1"><ShelfControls item={item} /></div></div>
                </li>
              );
            })}
          </ul>
        </section>
  );
}

export default function MediaSectionGrid({ pillar }: { pillar: PillarId }) {
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const a = useSection(pillar, sections[0]), b = useSection(pillar, sections[1]), c = useSection(pillar, sections[2]);
  const rows = useMemo(
    () => mixRows([a, b, c], mockCatalog.filter((i) => i.pillar === pillar), seed),
    [a, b, c, pillar, seed],
  );
  const lives = [a.isLive, b.isLive, c.isLive];
  return (
    <div>
      {sections.map((s, k) => <SectionRow key={s} pillar={pillar} s={s} items={rows[k]} isLive={lives[k]} />)}
      <p className="text-xs text-[var(--muted)]">Rows marked sample use placeholder data. Live rows come from TMDB (movies and shows) and IGDB (games). Stream quality is not shown until a real source is connected.</p>
    </div>
  );
}
