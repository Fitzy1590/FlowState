"use client";
import { useCallback, useEffect, useState } from "react";
import { CLOUD_OWNER, CLOUD_SNAP, CLOUD_TS, KEEPALIVE_MAX, SYNC_KEYS, otherAccount, pickWinner, type CloudState } from "@/lib/cloudState";

const readLocal = (): CloudState => {
  const keys: Record<string, string> = {};
  for (const k of SYNC_KEYS) { const v = localStorage.getItem(k); if (v !== null) keys[k] = v; }
  return { keys, updatedAt: Number(localStorage.getItem(CLOUD_TS)) || 0 };
};

/** PUT the snapshot; the local stamp moves only when the server accepted it. */
async function upload(next: CloudState) {
  const body = JSON.stringify(next);
  const res = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" }, body, keepalive: new Blob([body]).size < KEEPALIVE_MAX }).catch(() => null);
  if (!res?.ok) return;
  localStorage.setItem(CLOUD_TS, String(next.updatedAt));
  localStorage.setItem(CLOUD_SNAP, JSON.stringify(next.keys));
}

export default function AccountPanel() {
  const [me, setMe] = useState<{ enabled: boolean; email: string | null } | null>(null);
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Two-way sync: the newer copy wins. Pull overwrites the mirrored keys and reloads so the UI reads them.
  const sync = useCallback(async (email: string) => {
    const res = await fetch("/api/state").catch(() => null);
    if (!res?.ok) return;
    const remote = ((await res.json()) as { state: CloudState | null }).state;
    if (otherAccount(localStorage.getItem(CLOUD_OWNER), email)) {
      // Another account used this browser: replace its data with this account's, never merge or upload it.
      for (const k of [...SYNC_KEYS, CLOUD_TS, CLOUD_SNAP]) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(remote?.keys ?? {})) localStorage.setItem(k, v);
      if (remote) localStorage.setItem(CLOUD_TS, String(remote.updatedAt));
      localStorage.setItem(CLOUD_OWNER, email);
      location.reload();
      return;
    }
    localStorage.setItem(CLOUD_OWNER, email);
    const local = readLocal();
    const hasLocal = Object.keys(local.keys).length > 0;
    const act = !hasLocal && remote ? "pull" : pickWinner({ ...local, updatedAt: hasLocal && !local.updatedAt ? Date.now() : local.updatedAt }, remote);
    if (act === "push" && hasLocal) {
      await upload({ keys: local.keys, updatedAt: local.updatedAt || Date.now() });
    } else if (act === "pull" && remote) {
      for (const k of SYNC_KEYS) { if (k in remote.keys) localStorage.setItem(k, remote.keys[k]); }
      localStorage.setItem(CLOUD_TS, String(remote.updatedAt));
      localStorage.setItem(CLOUD_SNAP, JSON.stringify(remote.keys));
      location.reload();
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((j) => { setMe(j); if (j.email) void sync(j.email); }).catch(() => setMe({ enabled: false, email: null }));
  }, [sync]);

  // Push local edits shortly after the page is left or hidden, so other devices see them.
  useEffect(() => {
    if (!me?.email) return;
    const push = () => {
      const local = readLocal();
      // Unchanged data is not re-sent: a stale tab must not overwrite newer data from another device.
      if (!Object.keys(local.keys).length || JSON.stringify(local.keys) === localStorage.getItem(CLOUD_SNAP)) return;
      void upload({ keys: local.keys, updatedAt: Date.now() });
    };
    const onVis = () => { if (document.visibilityState === "hidden") push(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [me?.email]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const res = await fetch(`/api/auth/${mode === "in" ? "login" : "register"}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) }).catch(() => null);
    const j = (await res?.json().catch(() => null)) ?? {};
    setBusy(false);
    if (!res?.ok) { setMsg((j as { error?: string }).error ?? "Something went wrong."); return; }
    setPassword("");
    setMe({ enabled: true, email: (j as { email: string }).email });
    void sync((j as { email: string }).email);
  }

  async function signOut() {
    const res = await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    if (!res?.ok) return; // still signed in on the server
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
