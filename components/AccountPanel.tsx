"use client";
import { useCallback, useEffect, useState } from "react";
import { CLOUD_TS, SYNC_KEYS, pickWinner, type CloudState } from "@/lib/cloudState";

const readLocal = (): CloudState => {
  const keys: Record<string, string> = {};
  for (const k of SYNC_KEYS) { const v = localStorage.getItem(k); if (v !== null) keys[k] = v; }
  return { keys, updatedAt: Number(localStorage.getItem(CLOUD_TS)) || 0 };
};

export default function AccountPanel() {
  const [me, setMe] = useState<{ enabled: boolean; email: string | null } | null>(null);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Two-way sync: the newer copy wins. Pull overwrites the mirrored keys and reloads so the UI reads them.
  const sync = useCallback(async () => {
    const res = await fetch("/api/state");
    if (!res.ok) return;
    const remote = ((await res.json()) as { state: CloudState | null }).state;
    const local = readLocal();
    const hasLocal = Object.keys(local.keys).length > 0;
    const act = !hasLocal && remote ? "pull" : pickWinner({ ...local, updatedAt: hasLocal && !local.updatedAt ? Date.now() : local.updatedAt }, remote);
    if (act === "push" && hasLocal) {
      const next = { keys: local.keys, updatedAt: local.updatedAt || Date.now() };
      await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      localStorage.setItem(CLOUD_TS, String(next.updatedAt));
    } else if (act === "pull" && remote) {
      for (const k of SYNC_KEYS) { if (k in remote.keys) localStorage.setItem(k, remote.keys[k]); }
      localStorage.setItem(CLOUD_TS, String(remote.updatedAt));
      location.reload();
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => { setMe(j); if (j.email) void sync(); }).catch(() => setMe({ enabled: false, email: null }));
  }, [sync]);

  // Push local edits shortly after the page is left or hidden, so other devices see them.
  useEffect(() => {
    if (!me?.email) return;
    const push = () => {
      const local = readLocal();
      if (!Object.keys(local.keys).length) return;
      const next = { keys: local.keys, updatedAt: Date.now() };
      localStorage.setItem(CLOUD_TS, String(next.updatedAt));
      void fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next), keepalive: true });
    };
    const onVis = () => { if (document.visibilityState === "hidden") push(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [me?.email]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const res = await fetch(`/api/auth/${mode === "in" ? "login" : "register"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setMsg((j as { error?: string }).error ?? "Something went wrong."); return; }
    setPassword("");
    setMe({ enabled: true, email: (j as { email: string }).email });
    void sync();
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    setMe({ enabled: true, email: null });
  }

  if (!me || !me.enabled) return null;
  const input = "min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)]";
  if (me.email) {
    return (
      <div className="fs-account mt-6 text-xs">
        <p className="text-[var(--muted)]">Signed in as</p>
        <p className="mb-2 break-all">{me.email}</p>
        <button onClick={signOut} className="min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm">Sign out</button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="fs-account mt-6 space-y-2 text-xs">
      <p className="text-[var(--muted)]">Save your taste and shelves across devices.</p>
      <label className="block"><span className="mb-1 block text-[var(--muted)]">Email</span>
        <input className={input} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="block"><span className="mb-1 block text-[var(--muted)]">Password (10+ characters)</span>
        <input className={input} type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={10} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {msg && <p role="alert" className="text-[var(--accent)]">{msg}</p>}
      <button disabled={busy} className="min-h-11 w-full rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-medium text-[var(--bg)] disabled:opacity-50">{mode === "in" ? "Sign in" : "Create account"}</button>
      <button type="button" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(""); }} className="min-h-11 w-full text-[var(--muted)] underline">
        {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </form>
  );
}
