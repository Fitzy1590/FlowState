import { notFound } from "next/navigation";
import { pillars } from "@/lib/pillars";
import SwipeDeck from "@/components/SwipeDeck";
import ShelvesPanel from "@/components/ShelvesPanel";
import PillarHero from "@/components/PillarHero";
import RecommendedRow from "@/components/RecommendedRow";
import MediaSectionGrid from "@/components/MediaSectionGrid";

export function generateStaticParams() {
  return pillars.map((p) => ({ pillar: p.id }));
}

export default async function PillarPage({ params }: { params: Promise<{ pillar: string }> }) {
  const { pillar } = await params;
  const p = pillars.find((x) => x.id === pillar);
  if (!p) notFound();
  return (
    <section className="fs-page">
      <h1 className="fs-page-title mb-6 text-2xl font-semibold">{p.label}</h1>
      <PillarHero key={p.id} pillar={p.id} />
      <div className="fs-deck mb-8"><SwipeDeck pillar={p.id} /></div>
      <RecommendedRow pillar={p.id} />
      <ShelvesPanel pillar={p.id} />
      <MediaSectionGrid pillar={p.id} />
    </section>
  );
}
