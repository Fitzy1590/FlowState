"use client";
import { useState } from "react";
import { useStremio } from "./StremioPanel";
import type { MockItem } from "@/lib/mockCatalog";
import { tmdbIdOf } from "@/lib/media/useScores";
import { getReaction, toggleReaction } from "@/lib/reactions";

/** Renders nothing until a Stremio account is connected. */
export default function StremioButton({ item }: { item: MockItem }) {
  const st = useStremio();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  if (!st?.connected || !["movies", "shows", "anime", "documentaries"].includes(item.pillar)) return null;
  async function add() {
    setState("busy"); setErr("");
    const r = await fetch("/api/stremio/add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pillar: item.pillar, title: item.title, tmdb: tmdbIdOf(item.id) }) }).catch(() => null);
    if (r?.ok) {
      if (getReaction(item.id) !== "like") toggleReaction(item, "like"); // same as Add to Nuvio
      setState("done"); navigator.vibrate?.(15); return;
    }
    setErr(((await r?.json().catch(() => ({}))) as { error?: string } | undefined)?.error ?? "Failed");
    setState("error");
  }
  return (
    <div className="fs-stremio mt-1">
      <button type="button" onClick={add} disabled={state === "busy" || state === "done"} className={`min-h-11 w-full rounded-[var(--radius)] border px-2 text-xs ${state === "done" ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}>
        {state === "done" ? "In Stremio library" : state === "busy" ? "Adding…" : "+ Add to Stremio"}
      </button>
      {state === "error" && <p role="alert" className="mt-1 text-xs text-[var(--accent)]">{err}</p>}
    </div>
  );
}
