"use client";
import { useState } from "react";
import { useNuvio } from "./NuvioPanel";
import type { MockItem } from "@/lib/mockCatalog";

export default function NuvioButton({ item }: { item: MockItem }) {
  const st = useNuvio();
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [err, setErr] = useState("");
  if ((item.pillar !== "movies" && item.pillar !== "shows") || !st?.connected) return null;
  async function add() {
    setState("busy"); setErr("");
    const r = await fetch("/api/nuvio/add", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pillar: item.pillar, title: item.title }) }).catch(() => null);
    if (r?.ok) { setState("done"); navigator.vibrate?.(15); return; }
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
