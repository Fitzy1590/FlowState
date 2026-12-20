"use client";
import { useEffect, useState } from "react";
import type { MockItem } from "@/lib/mockCatalog";

type St = "idle" | "busy" | "done" | "error";

/** Adds a movie or show to the user's Trakt watchlist, which Nuvio's Trakt integration reads. Renders nothing for other pillars. */
export default function AddToNuvioButton({ item, className = "" }: { item: Pick<MockItem, "id" | "pillar" | "title">; className?: string }) {
  const [status, setStatus] = useState<{ configured: boolean; connected: boolean; signedIn?: boolean } | null>(null);
  const [st, setSt] = useState<St>("idle");
  const m = /^tmdb-(movies|shows)-(\d+)$/.exec(item.id);
  useEffect(() => { setSt("idle"); }, [item.id]);
  useEffect(() => {
    if (!m) return;
    fetch("/api/trakt/watchlist", { cache: "no-store" }).then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
  }, [m?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!m || !status?.configured) return null;
  const cls = "inline-flex min-h-11 items-center rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 text-sm hover:border-[var(--accent)]";
  if (!status.connected) {
    return <a className={`${cls} ${className}`} href={status.signedIn ? "/api/trakt/connect" : "/profile"}>{status.signedIn ? "Connect Trakt for Nuvio" : "Sign in to add to Nuvio"}</a>;
  }
  const add = async () => {
    setSt("busy");
    const r = await fetch("/api/trakt/watchlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pillar: m[1], tmdbId: Number(m[2]) }) }).catch(() => null);
    setSt(r?.ok ? "done" : "error");
  };
  return (
    <button type="button" className={`${cls} ${className}`} disabled={st === "busy" || st === "done"} onClick={add} aria-label={`Add ${item.title} to Nuvio library`}>
      {st === "done" ? "Added to Nuvio library" : st === "busy" ? "Adding…" : st === "error" ? "Failed, retry" : "Add to Nuvio library"}
    </button>
  );
}
