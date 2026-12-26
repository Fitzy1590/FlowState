"use client";
import { useEffect, useState } from "react";
import { rememberItems } from "@/lib/useCatalog";
import { likeMany } from "@/lib/reactions";
import type { MockItem } from "@/lib/mockCatalog";

export const NUVIO_EVENT = "fs-nuvio-change";
type Status = { available: boolean; connected: boolean; reason?: string | null } | null;
let cached: Promise<Status> | null = null;
export const nuvioStatus = (force = false): Promise<Status> => {
  if (force || !cached) cached = fetch("/api/nuvio/connect").then((r) => (r.ok ? (r.json() as Promise<Status>) : null)).catch(() => null);
  return cached;
};
export function useNuvio(): Status | undefined {
  const [s, setS] = useState<Status>(); // undefined while loading, null when the check failed
  useEffect(() => {
    const load = (force = false) => void nuvioStatus(force).then(setS);
    load();
    const on = () => load(true);
    window.addEventListener(NUVIO_EVENT, on);
    return () => window.removeEventListener(NUVIO_EVENT, on);
  }, []);
  return s;
}

export default function NuvioPanel() {
  const st = useNuvio();
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  if (st === undefined) return null;
  if (!st) return <details className="fs-nuvio mt-6 text-xs"><summary className="min-h-11 cursor-pointer py-3 text-[var(--text)]">Nuvio</summary><p className="text-[var(--muted)]">Could not check Nuvio status. Reload the page.</p></details>;
  const change = () => window.dispatchEvent(new Event(NUVIO_EVENT));
  async function connect(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg("");
    const r = await fetch("/api/nuvio/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session: text }) }).catch(() => null);
    const j = ((await r?.json().catch(() => null)) ?? {}) as { error?: string };
    setBusy(false);
    if (!r?.ok) { setMsg(j.error ?? "Could not connect."); return; }
    setText(""); change();
  }
  async function importLibrary() {
    setBusy(true); setMsg("");
    const seen = (JSON.parse(localStorage.getItem("fs-swipes") ?? "[]") as { itemId: string }[]).map((e) => e.itemId);
    const r = await fetch("/api/nuvio/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ exclude: seen }) }).catch(() => null);
    const j = ((await r?.json().catch(() => null)) ?? {}) as { error?: string; items?: MockItem[]; total?: number };
    setBusy(false);
    if (!r?.ok || !j.items) { setMsg(j.error ?? "Import failed."); return; }
    rememberItems(j.items);
    const n = likeMany(j.items);
    setMsg(n ? `Added ${n} of your Nuvio titles to your taste profile.` : `Nothing new to add (${j.total ?? 0} in your Nuvio library).`);
  }
  async function disconnect() { await fetch("/api/nuvio/connect", { method: "DELETE" }).catch(() => null); change(); }
  const box = "min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]";
  if (!st.available) return <details className="fs-nuvio mt-6 text-xs"><summary className="min-h-11 cursor-pointer py-3 text-[var(--text)]">Nuvio (not ready)</summary><p className="text-[var(--muted)]">{st.reason ?? "Nuvio is not set up on this site."}</p></details>;
  return (
    <details className="fs-nuvio mt-6 text-xs">
      <summary className="min-h-11 cursor-pointer py-3 text-[var(--text)]">Nuvio {st.connected ? "(connected)" : st.reason ? "(sign in to connect)" : ""}</summary>
      {!st.connected && st.reason && <p className="mb-2 text-[var(--muted)]">{st.reason}</p>}
      {st.connected ? (
        <div className="space-y-2">
          <p className="text-[var(--muted)]">Connected. Use “Add to Nuvio” on any movie or show.</p>
          {msg && <p role="status" className="text-[var(--accent)]">{msg}</p>}
          <button disabled={busy} onClick={importLibrary} className="min-h-11 w-full rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-medium text-[var(--bg)] disabled:opacity-50">Import my Nuvio library as likes</button>
          <button onClick={disconnect} className="min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm">Disconnect and delete tokens</button>
        </div>
      ) : (
        <form onSubmit={connect} className="space-y-2">
          <p className="text-[var(--muted)]">Unofficial. Nuvio has no token page, so you paste your own session. Nuvio’s terms may not allow this, and the session can expire. Never share these tokens elsewhere.</p>
          <label className="block"><span className="mb-1 block text-[var(--muted)]">Nuvio session text</span>
            <textarea className={`${box} py-2`} rows={4} required value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} /></label>
          {msg && <p role="alert" className="text-[var(--accent)]">{msg}</p>}
          <button disabled={busy} className="min-h-11 w-full rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-medium text-[var(--bg)] disabled:opacity-50">Test connection and save</button>
        </form>
      )}
    </details>
  );
}
