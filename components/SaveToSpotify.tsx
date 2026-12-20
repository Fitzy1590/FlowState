"use client";
import { useEffect, useState } from "react";

/** Shown on music items only when the account has Spotify connected. */
export default function SaveToSpotify({ title }: { title: string }) {
  const [on, setOn] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "fail">("idle");
  useEffect(() => { fetch("/api/spotify/status").then((r) => r.json()).then((j: { connected?: boolean }) => setOn(Boolean(j.connected))).catch(() => undefined); }, []);
  if (!on) return null;
  async function save() {
    setState("busy");
    const r = await fetch("/api/spotify/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }).catch(() => null);
    setState(r?.ok ? "done" : "fail");
  }
  return (
    <button onClick={save} disabled={state === "busy" || state === "done"} className="mb-3 min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4 text-sm disabled:opacity-60">
      {state === "done" ? "Saved to Spotify" : state === "busy" ? "Saving…" : state === "fail" ? "Not saved. Try again" : "Save to Spotify"}
    </button>
  );
}
