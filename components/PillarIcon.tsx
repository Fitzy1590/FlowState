import type { PillarId } from "@/lib/pillars";

const paths: Record<PillarId, React.ReactNode> = {
  movies: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m10 9.5 5 2.5-5 2.5z" /></>,
  shows: <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  documentaries: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="12" cy="12" r="3.5" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21" /></>,
  anime: <><path d="M12 3l2.4 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16.4 7.1 19l1.3-5.8L4 9.3l5.6-.7z" /></>,
  music: <><path d="M9 18V6l10-2v12" /><circle cx="7" cy="18" r="2.5" /><circle cx="17" cy="16" r="2.5" /></>,
  games: <><rect x="2.5" y="8" width="19" height="9" rx="4.5" /><path d="M7.5 10.5v4M5.5 12.5h4M16 11.5h.01M18 13.5h.01" /></>,
  books: <><path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h10" /></>,
  audiobooks: <><path d="M4 15v-3a8 8 0 0 1 16 0v3" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></>,
  podcasts: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6" /></>,
};

export default function PillarIcon({ id }: { id: PillarId }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      {paths[id]}
    </svg>
  );
}
