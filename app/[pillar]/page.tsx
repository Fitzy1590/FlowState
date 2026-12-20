import { notFound } from "next/navigation";
import { pillars } from "@/lib/pillars";
import SwipeDeck from "@/components/SwipeDeck";

export function generateStaticParams() {
  return pillars.map((p) => ({ pillar: p.id }));
}

export default async function PillarPage({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = pillars.find((x) => x.id === pillar);
  if (!p) notFound();
  return (
    <section>
      <h1 className="mb-6 text-2xl font-semibold">{p.label}</h1>
      <div className="mb-8"><SwipeDeck pillar={p.id} /></div>
      {["Trending", "Popular", "Best"].map((c) => (
        <div key={c} className="mb-6">
          <h2 className="mb-2 text-sm text-[var(--muted)]">{c}</h2>
          <div className="rounded-[var(--radius)] border border-dashed border-[var(--border)] p-6 text-[var(--muted)]">
            Carousel placeholder. Data sources arrive in a later phase.
          </div>
        </div>
      ))}
      <p className="text-sm text-[var(--muted)]">Shelves: {p.shelves.join(" / ")}</p>
    </section>
  );
}
