"use client";
import { useEffect, useState } from "react";
import { STORAGE } from "@/lib/onboardingEngine";
import { readTaste } from "@/lib/tasteStore";
import { seedTaste } from "@/lib/spotifyTaste";
import { addSeeds } from "@/lib/seeds";
import { TASTE_EVENT } from "@/lib/reactions";

type Status = { enabled: boolean; signedIn: boolean; connected: boolean; redirectUri?: string };
const NOTE: Record<string, string> = {
  connected: "Spotify connected.", denied: "Spotify access was declined.", error: "Spotify connection failed. Try again.",
  signin: "Sign in to FlowState first, then connect Spotify.", unconfigured: "Spotify is not set up on this site yet.",
};

export default function SpotifyPanel() {
  const [s, setS] = useState<Status | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const r = new URLSearchParams(location.search).get("spotify");
    if (r) setMsg(NOTE[r] ?? "");
    fetch("/api/spotify/status").then((x) => x.json()).then(setS).catch(() => setS(null));
  }, []);

  async function importTaste() {
    setBusy(true); setMsg("");
    const res = await fetch("/api/spotify/import", { method: "POST" }).catch(() => null);
    const j = ((await res?.json().catch(() => null)) ?? {}) as { error?: string; artists?: number; matched?: number; tags?: Record<string, number>; names?: string[] };
    setBusy(false);
    if (!res?.ok) { setMsg(j.error === "not connected" ? "Spotify link expired. Connect again." : "Import failed. Try again later."); return; }
    if (!j.matched) { setMsg("Spotify returned no artists to learn from."); return; }
    const cur = readTaste(); // Spotify teaches the Music section only
    localStorage.setItem(STORAGE.taste, JSON.stringify(seedTaste(cur, Object.fromEntries(Object.entries(j.tags ?? {}).map(([t, w]) => [`music:${t}`, w])))));
    addSeeds((j.names ?? []).map((n) => ({ id: `spotify-${n}`, title: n, pillar: "music", tags: [] })));
    window.dispatchEvent(new Event(TASTE_EVENT));
    setMsg(`Added ${j.matched} of ${j.artists} artists to your taste.`);
  }

  async function disconnect() {
    setBusy(true);
    const res = await fetch("/api/spotify/disconnect", { method: "POST" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) { setMsg("Could not disconnect. Check your connection and try again."); return; }
    setS((p) => (p ? { ...p, connected: false } : p));
    setMsg("Disconnected. To revoke access fully, remove FlowState at spotify.com/account/apps.");
  }

  if (!s?.enabled) return msg ? <p className="mt-6 text-sm text-[var(--muted)]">{msg}</p> : null;
  const btn = "min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4 text-sm disabled:opacity-50";
  return (
    <div className="mt-8 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
      <h2 className="mb-1 text-lg font-semibold">Spotify</h2>
      <p className="mb-3 text-sm text-[var(--muted)]">Log in on Spotify&apos;s own page to import your top artists and saved music into your taste, and save albums from FlowState. FlowState never sees your Spotify password.</p>
      <div className="flex flex-wrap gap-2">
        {!s.signedIn && <p className="text-sm text-[var(--muted)]">Sign in to FlowState first (sidebar).</p>}
        {s.signedIn && !s.connected && <a href="/api/spotify/login" className={`${btn} inline-flex items-center bg-[var(--accent)] font-medium text-[var(--bg)]`}>Connect Spotify</a>}
        {s.connected && <>
          <button disabled={busy} onClick={importTaste} className={`${btn} bg-[var(--accent)] font-medium text-[var(--bg)]`}>Import my taste</button>
          <button disabled={busy} onClick={disconnect} className={btn}>Disconnect</button>
        </>}
      </div>
      {s.signedIn && !s.connected && s.redirectUri && <p className="mt-3 text-xs text-[var(--muted)]">If Spotify says &quot;redirect_uri: Not matching configuration&quot;, add exactly this Redirect URI in your Spotify app settings: <code className="font-metric break-all text-[var(--text)]">{s.redirectUri}</code></p>}
      {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}
    </div>
  );
}
