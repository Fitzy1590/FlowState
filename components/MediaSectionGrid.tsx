"use client";
import { mockQuality, sections, type Section } from "@/lib/mockRank";
import { useSection } from "@/lib/useCatalog";
import type { PillarId } from "@/lib/pillars";
import ReviewScoreBar from "./ReviewScoreBar";
import StreamBadge from "./StreamBadge";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import Poster from "./Poster";

function SectionRow({ pillar, s }: { pillar: PillarId; s: Section }) {
  const { items, isLive } = useSection(pillar, s);
  return (
        <section className="mb-8" aria-labelledby={`${pillar}-${s}`}>
          <h2 id={`${pillar}-${s}`} className="mb-2 text-lg font-medium">{s}{!isLive && <span className="ml-2 text-xs font-normal text-[var(--muted)]">sample</span>}</h2>
          <ul className="flex gap-3 overflow-x-auto pb-2">
            {items.map((item) => {
              const q = isLive ? null : mockQuality(item);
              return (
                <li key={item.id} className="flex w-52 shrink-0 flex-col justify-between gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
                  <Poster item={item} />
                  <div>
                    <h3><SimilarTrigger item={item} /></h3>
                    {q && <div className="mt-1"><StreamBadge quality={q} /></div>}
                  </div>
                  <ReviewScoreBar item={item} />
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
