"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { pillars } from "@/lib/pillars";
import ThemeSwitcher from "./ThemeSwitcher";
import AccountPanel from "./AccountPanel";
import NuvioPanel from "./NuvioPanel";
import StremioPanel from "./StremioPanel";
import Logo from "./Logo";
import PillarIcon from "./PillarIcon";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  // House Lights folds the whole sidebar behind one button. Other themes hide the button and ignore `open`.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);
  const here = pillars.find((p) => path === `/${p.id}`)?.label ?? (path === "/together" ? "Together" : path === "/profile" ? "Your taste" : "FlowState");
  return (
    <div data-open={open} className="fs-shell min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <button type="button" className="fs-menu" aria-expanded={open} aria-controls="fs-side" aria-label={open ? "Close menu" : `${here}, open menu`} onClick={() => setOpen(!open)}>
        {open ? "Close" : here}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6 6 18" : "m6 9 6 6 6-6"} /></svg>
      </button>
      <aside id="fs-side" className="fs-side border-b border-[var(--border)] bg-[var(--surface)] p-4 md:border-b-0 md:border-r">
        <Link href="/" aria-label="FlowState home" className="fs-logo mb-5 block min-h-11"><Logo /></Link>
        <nav aria-label="Pillars" className="fs-nav flex gap-2 overflow-x-auto md:flex-col">
          {pillars.map((p) => {
            const active = path === `/${p.id}`;
            return (
              <Link
                key={p.id}
                href={`/${p.id}`}
                onClick={() => setOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius)] px-3 ${active ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}
              >
                <PillarIcon id={p.id} /><span className="ml-2.5">{p.label}</span>
              </Link>
            );
          })}
          <Link
            href="/together"
            aria-current={path === "/together" ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius)] px-3 ${path === "/together" ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><circle cx="9" cy="9" r="3.5" /><circle cx="17" cy="10" r="2.5" /><path d="M2.5 20c.6-3.4 3-5 6.5-5s5.9 1.6 6.5 5M16 15c3 0 4.6 1.4 5.5 4" /></svg><span className="ml-2.5">Together</span>
          </Link>
          <Link
            href="/profile"
            aria-current={path === "/profile" ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius)] px-3 ${path === "/profile" ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c.8-4 3.5-6 7.5-6s6.7 2 7.5 6" /></svg><span className="ml-2.5">Your taste</span>
          </Link>
        </nav>
        <div className="fs-theme mt-6"><ThemeSwitcher /></div>
        <AccountPanel />
        <NuvioPanel />
        <StremioPanel />
      </aside>
      <div className="fs-main min-w-0">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius)] focus:bg-[var(--accent)] focus:px-3 focus:py-2 focus:text-[var(--bg)]">Skip to content</a>
        <p role="status" className={offline ? "border-b border-[var(--accent)] bg-[var(--surface)] px-6 py-3 text-sm" : "sr-only"}>{offline ? "You are offline. New titles will load when you reconnect." : ""}</p>
        <main id="main" className="p-6">{children}</main>
        <footer className="mx-6 mt-4 border-t border-[var(--border)] py-6 text-xs leading-relaxed text-[var(--muted)]">
          <p className="mb-1 font-medium text-[var(--text)]">FlowState</p>
          <p>Recommendations for movies, shows, music, games, books, audiobooks and podcasts in one place.</p>
          <p className="mt-2">Art and summaries: TMDB (this product uses the TMDB API but is not endorsed or certified by TMDB), IGDB, Spotify, Apple iTunes Search and Google Books.</p>
        </footer>
      </div>
    </div>
  );
}
