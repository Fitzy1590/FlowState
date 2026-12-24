"use client";
import { useEffect, useRef, useState } from "react";
import { useMeta } from "@/lib/media/useMeta";
import type { MockItem } from "@/lib/mockCatalog";

function useNearViewport() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return [ref, near] as const;
}

export default function Poster({ item, className = "" }: { item: Pick<MockItem, "pillar" | "title" | "meta">; className?: string }) {
  const [ref, near] = useNearViewport();
  const meta = useMeta(item.pillar, item.title, near, item.meta as never);
  const [failed, setFailed] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<string | null>(null);
  const src = meta?.poster && meta.poster !== failed ? meta.poster : null;
  return (
    <div ref={ref} className={`relative aspect-[2/3] overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={`Poster for ${item.title}`} loading="lazy" decoding="async" ref={(el) => { if (el?.complete && el.naturalWidth) setLoaded(src); }} onLoad={() => setLoaded(src)} onError={() => setFailed(src)} className={`h-full w-full object-cover transition-opacity duration-300 ${loaded === src ? "opacity-100" : "opacity-0"}`} />
      ) : (
        <div className="flex h-full items-end p-3" role="img" aria-label={`No poster for ${item.title}`}>
          <span className="text-balance text-sm font-medium leading-tight text-[var(--muted)]">{item.title}</span>
        </div>
      )}
    </div>
  );
}
