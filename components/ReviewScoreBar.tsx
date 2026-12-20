import { reviewSources } from "@/lib/reviewLinks";
import type { MockItem } from "@/lib/mockCatalog";

export default function ReviewScoreBar({ item }: { item: Pick<MockItem, "pillar" | "title"> }) {
  const sources = reviewSources[item.pillar];
  if (sources.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label={`Reviews for ${item.title}`}>
      {sources.map((s) => (
        <li key={s.name}>
          <a
            href={s.url(item.title)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-6 items-center rounded-full border border-[var(--border)] px-2 text-xs text-[var(--muted)] hover:text-[var(--accent)]"
          >
            {s.name}
          </a>
        </li>
      ))}
    </ul>
  );
}
