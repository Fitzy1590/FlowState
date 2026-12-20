import { mockQuality, ranked, sections } from "@/lib/mockRank";
import type { PillarId } from "@/lib/pillars";
import ReviewScoreBar from "./ReviewScoreBar";
import StreamBadge from "./StreamBadge";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import Poster from "./Poster";

export default function MediaSectionGrid({ pillar }: { pillar: PillarId }) {
  return (
    <div>
      {sections.map((s) => (
        <section key={s} className="mb-8" aria-labelledby={`${pillar}-${s}`}>
          <h2 id={`${pillar}-${s}`} className="mb-2 text-lg font-medium">{s}</h2>
          <ul className="flex gap-3 overflow-x-auto pb-2">
            {ranked(pillar, s).map((item) => {
              const q = mockQuality(item);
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
      ))}
      <p className="text-xs text-[var(--muted)]">Sample data. Ranking and stream quality are placeholders until real sources are connected.</p>
    </div>
  );
}
