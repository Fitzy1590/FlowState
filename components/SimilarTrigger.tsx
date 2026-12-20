"use client";
import { useState } from "react";
import SimilarMediaDrawer from "./SimilarMediaDrawer";
import type { MockItem } from "@/lib/mockCatalog";

export default function SimilarTrigger({ item, children, className }: { item: MockItem; children?: React.ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className={className ?? "min-h-11 text-left font-medium hover:text-[var(--accent)]"} aria-haspopup="dialog" aria-label={children ? `Details for ${item.title}` : undefined}>
        {children ?? item.title}
      </button>
      {open && <SimilarMediaDrawer item={item} onClose={() => setOpen(false)} />}
    </>
  );
}
