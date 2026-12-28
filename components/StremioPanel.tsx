"use client";
import { useEffect, useState } from "react";

const EVENT = "fs-stremio-change";
type Status = { available: boolean; connected: boolean; reason?: string | null } | null;
let cached: Promise<Status> | null = null;
const status = (force = false): Promise<Status> => {
  if (force || !cached) cached = fetch("/api/stremio/connect").then((r) => (r.ok ? (r.json() as Promise<Status>) : null)).catch(() => null);
  return cached;
};
export function useStremio(): Status | undefined {
  const [s, setS] = useState<Status>();
  useEffect(() => {
    const load = (force = false) => void status(force).then(setS);
    load();
    const on = () => load(true);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return s;
}
const send = (method: string, body?: object) =>
  fetch("/api/stremio/connect", { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) }).catch(() => null);

export default function StremioPanel() {
  const st = useStremio();
  const [link, setLink] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const change = () => window.dispatchEvent(new Event(EVENT));
  const connected = Boolean(st?.connected);

  // While a code is waiting, ask every 5 s whether it has been approved (and at once on return to the tab).
  useEffect(() => {
    if (!link || connected) return;
    const check = async () => {
      const r = await send("POST", { action: "check" });
      const j = ((await r?.json().catch(() => null)) ?? {}) as { connected?: boolean; error?: string };
      if (j.connected) { setLink(""); setMsg(""); change(); }
      else if (r && !r.ok) { setLink(""); setMsg(j.error ?? "Could not connect."); }
    };
    const t = setInterval(check, 5000);
    window.addEventListener("focus", check);
    return () => { clearInterval(t); window.removeEventListener("focus", check); };
  }, [link, connected]);

  if (st === undefined) return null;
  async function start() {
    setBusy(true); setMsg("");
    const r = await send("POST", { action: "start" });
    const j = ((await r?.json().catch(() => null)) ?? {}) as { link?: string; error?: string };
    setBusy(false);
    if (!r?.ok || !j.link) { setMsg(j.error === "sign in required" ? "Sign in to your FlowState account first." : (j.error ?? "Could not connect.")); return; }
    setLink(j.link);
  }
  async function disconnect() { await send("DELETE"); setLink(""); change(); }
  const primary = "flex min-h-11 w-full items-center justify-center rounded-[var(--radius)] bg-[var(--accent)] px-3 text-sm font-medium text-[var(--bg)] disabled:opacity-50";
  return (
    <details className="fs-nuvio mt-2 text-xs">
      <summary className="min-h-11 cursor-pointer py-3 text-[var(--text)]">Stremio{connected ? " (connected)" : ""}</summary>
      {!st?.available ? <p className="text-[var(--muted)]">{st?.reason ?? "Could not check Stremio status. Reload the page."}</p>
        : connected ? (
          <div className="space-y-2">
            <p className="text-[var(--muted)]">Connected. Use “Add to Stremio” under any movie or show.</p>
            <button onClick={disconnect} className="min-h-11 w-full rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm">Disconnect</button>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-[var(--muted)]">{link ? "Open the link, sign in to Stremio and approve. This page notices when you come back." : "You approve FlowState on Stremio’s own page. FlowState never sees your password."}</p>
            {link ? <a href={link} target="_blank" rel="noopener noreferrer" className={primary}>Open Stremio to approve</a>
              : <button disabled={busy} onClick={start} className={primary}>Connect Stremio</button>}
            {msg && <p role="alert" className="text-[var(--accent)]">{msg}</p>}
          </div>
        )}
    </details>
  );
}
