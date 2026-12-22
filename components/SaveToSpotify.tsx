"use client";
import { useEffect, useState } from "react";

/** Shown on music items only when the account has Spotify connected. */
export default function SaveToSpotify({ title }: { title: string }) {
  const [on, setOn] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "done" | "fail">("idle");
  useEffect(() => { fetch("/api/spotify/status").then((r) => r.json()).then((j: { connected?: boolean }) => setOn(Boolean(j.connected))).catch(() => undefined); }, []);
  const [fail, setFail] = useState<{ error: string; reconnect?: boolean }>({ error: "" });
  if (!on) return null;
  const artist = !title.includes(" - ");
  async function save() {
    setState("busy");
    const r = await fetch("/api/spotify/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) }).catch(() => null);
    if (r?.ok) return setState("done");
    const j = (await r?.json().catch(() => null)) as { error?: string; reconnect?: boolean } | null;
    setFail({ error: j?.error ?? "Couldn't reach FlowState. Try again.", reconnect: j?.reconnect });
    setState("fail");
  }
  const idle = artist ? "Follow on Spotify" : "Save to Spotify";
  return (
    <div className="mb-3">
      <button onClick={save} disabled={state === "busy" || state === "done"} className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4 text-sm disabled:opacity-60">
        {state === "done" ? (artist ? "Following on Spotify" : "Saved to Spotify") : state === "busy" ? "Saving…" : state === "fail" ? "Not saved. Try again" : idle}
      </button>
      {state === "fail" && (
        <p role="alert" className="mt-2 text-sm text-[var(--muted)]">
          {fail.error} {fail.reconnect && <a href="/api/spotify/login" className="underline">Reconnect Spotify</a>}
        </p>
      )}
    </div>
  );
}
