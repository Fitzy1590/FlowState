"use client";
import { mockQuality, sections, type Section } from "@/lib/mockRank";
import { useSection } from "@/lib/useCatalog";
import type { PillarId } from "@/lib/pillars";
import StreamBadge from "./StreamBadge";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import Poster from "./Poster";

function SectionRow({ pillar, s }: { pillar: PillarId; s: Section }) {
  const { items, isLive } = useSection(pillar, s);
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
                  <ShelfControls item={item} />
                </li>
              );
            })}
          </ul>
        </section>
  );
}

export default function MediaSectionGrid({ pillar }: { pillar: PillarId }) {
  return (
    <div>
      {sections.map((s) => <SectionRow key={s} pillar={pillar} s={s} />)}
      <p className="text-xs text-[var(--muted)]">Rows marked sample use placeholder data. Live rows come from TMDB (movies and shows) and IGDB (games). Stream quality is not shown until a real source is connected.</p>
    </div>
  );
}
