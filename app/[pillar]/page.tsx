import { notFound } from "next/navigation";
import { pillars } from "@/lib/pillars";
import SwipeDeck from "@/components/SwipeDeck";
import MediaSectionGrid from "@/components/MediaSectionGrid";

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
      <MediaSectionGrid pillar={p.id} />
      <p className="text-sm text-[var(--muted)]">Shelves: {p.shelves.join(" / ")}</p>
    </section>
  );
}
