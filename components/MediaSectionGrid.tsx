"use client";
import { useEffect, useState } from "react";
import { mockQuality, sections, type Section } from "@/lib/mockRank";
import { useFeed, featuredFor } from "@/lib/useFeed";
import type { MockItem } from "@/lib/mockCatalog";
import type { PillarId } from "@/lib/pillars";
import StreamBadge from "./StreamBadge";
import SimilarTrigger from "./SimilarTrigger";
import ShelfControls from "./ShelfControls";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import Poster from "./Poster";
import ReactionButtons from "./ReactionButtons";
import ReviewScoreBar from "./ReviewScoreBar";

function SectionRow({ pillar, s, items, isLive }: { pillar: PillarId; s: Section | string; items: MockItem[]; isLive: boolean }) {
  return (
        <section className="mb-8" aria-labelledby={`${pillar}-${s}`}>
          <h2 id={`${pillar}-${s}`} className="fs-row-title mb-2 text-lg font-medium">{s}{!isLive && <span className="ml-2 text-xs font-normal text-[var(--muted)]">sample</span>}</h2>
          <ul className="fs-row fs-strip flex gap-4 overflow-x-auto pb-3">
            {items.map((item) => {
              const q = isLive ? null : mockQuality(item);
              return (
                <li key={item.id} className="fs-card fs-tile flex w-44 shrink-0 flex-col gap-2">
                  <SimilarTrigger item={item} className="group block text-left">
                    <span className="relative block">
                      <Poster item={item} className="transition-transform group-hover:-translate-y-0.5" />
                      {q && <span className="absolute left-2 top-2"><StreamBadge quality={q} /></span>}
                      {item.meta?.rating ? <span className="font-metric absolute bottom-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-xs text-white">{item.meta.rating.toFixed(1)}</span> : null}
                    </span>
                    <span className="mt-2 block text-sm font-medium leading-snug group-hover:text-[var(--accent)]">{item.title}</span>
                    {item.meta?.year ? <span className="font-metric block text-xs text-[var(--muted)]">{item.meta.year}</span> : null}
                  </SimilarTrigger>
                  <div className="fs-tile-extra"><ReviewScoreBar item={item} compact /></div>
                  <div className="flex gap-2"><ReactionButtons item={item} /><div className="min-w-0 flex-1"><ShelfControls item={item} /></div></div>
                  <div className="fs-tile-extra"><NuvioButton item={item} /><StremioButton item={item} /></div>
                </li>
              );
            })}
          </ul>
        </section>
  );
}

const SUBJECTS = ["True Crime", "Sports", "Nature & Science", "Pop Culture & Music"];

/** Documentary subject rows: each subject is a TMDB keyword search, loaded from /api/catalog?subject=. */
function SubjectRows({ pillar }: { pillar: PillarId }) {
  const [rowsBySubject, setRows] = useState<Record<string, MockItem[]>>({});
  useEffect(() => {
    let on = true;
    for (const subject of SUBJECTS) {
      fetch(`/api/catalog?${new URLSearchParams({ pillar, subject })}`)
        .then((r) => (r.ok ? (r.json() as Promise<{ items: MockItem[] }>) : { items: [] }))
        .then((j) => on && setRows((prev) => ({ ...prev, [subject]: j.items })))
        .catch(() => {});
    }
    return () => { on = false; };
  }, [pillar]);
  return (
    <>
      {SUBJECTS.map((subject) => (rowsBySubject[subject]?.length ? <SectionRow key={subject} pillar={pillar} s={subject} items={rowsBySubject[subject].filter((i) => i.id !== featuredFor(pillar)?.item.id)} isLive /> : null))}
    </>
  );
}

export default function MediaSectionGrid({ pillar }: { pillar: PillarId }) {
  const { rows, live, loading } = useFeed(pillar);
  return (
    <div>
      {sections.map((s) => (rows[s].length ? <SectionRow key={s} pillar={pillar} s={s} items={rows[s]} isLive={live[s]} /> : null))}
      {pillar === "documentaries" && <SubjectRows pillar={pillar} />}
      {loading && <p className="mb-4 text-sm text-[var(--muted)]">Loading titles.</p>}
      <p className="text-xs text-[var(--muted)]">Rows refill with fresh titles as you like or dislike. Rows marked sample use placeholder data. Stream quality is not shown until a real source is connected.</p>
    </div>
  );
}
