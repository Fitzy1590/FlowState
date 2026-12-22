"use client";
import { useState } from "react";
import { useNuvio } from "./NuvioPanel";
import type { MockItem } from "@/lib/mockCatalog";
import { tmdbIdOf } from "@/lib/media/useScores";
import { getReaction, toggleReaction } from "@/lib/reactions";

export default function NuvioButton({ item }: { item: MockItem }) {
  const st = useNuvio();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  if (!["movies", "shows", "anime", "documentaries"].includes(item.pillar)) return null;
  async function add() {
    if (!st) { setErr("Sign in to your FlowState account first, then connect Nuvio."); setState("error"); return; }
    if (!st.available) { setErr("Nuvio sync is not switched on for this site yet. The site owner must add NUVIO_TOKEN_KEY in Vercel and redeploy."); setState("error"); return; }
    if (!st.connected) { setErr("Nuvio is not connected. Paste your Nuvio session in the Nuvio panel in the sidebar, then try again."); setState("error"); return; }
    setState("busy"); setErr("");
    const r = await fetch("/api/nuvio/add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pillar: item.pillar, title: item.title, tmdb: tmdbIdOf(item.id) }) }).catch(() => null);
    if (r?.ok) {
      if (getReaction(item.id) !== "like") toggleReaction(item, "like"); // adding to Nuvio counts as a like
      setState("done"); navigator.vibrate?.(15); return;
    }
    setErr(((await r?.json().catch(() => ({}))) as { error?: string } | undefined)?.error ?? "Failed");
    setState("error");
  }
  return (
    <div>
      <button onClick={add} disabled={state === "busy" || state === "done"} className={`min-h-11 w-full rounded-[var(--radius)] border px-2 text-xs ${state === "done" ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)] text-[var(--muted)]"}`}>
        {state === "done" ? "In Nuvio library" : state === "busy" ? "Adding…" : "+ Add to Nuvio"}
      </button>
      {state === "error" && <p role="alert" className="mt-1 text-xs text-[var(--accent)]">{err}</p>}
    </div>
  );
}
