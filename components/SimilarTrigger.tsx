"use client";
import { useState } from "react";
import SimilarMediaDrawer from "./SimilarMediaDrawer";
import type { MockItem } from "@/lib/mockCatalog";

export default function SimilarTrigger({ item }: { item: MockItem }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="min-h-11 text-left font-medium hover:text-[var(--accent)]" aria-haspopup="dialog">
        {item.title}
      </button>
      {open && <SimilarMediaDrawer item={item} onClose={() => setOpen(false)} />}
    </>
  );
}
