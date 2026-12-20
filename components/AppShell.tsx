"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { pillars } from "@/lib/pillars";
import ThemeSwitcher from "./ThemeSwitcher";
import AccountPanel from "./AccountPanel";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="fs-shell min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="fs-side border-b border-[var(--border)] bg-[var(--surface)] p-4 md:border-b-0 md:border-r">
        <Link href="/" className="fs-logo mb-4 block text-xl font-semibold tracking-tight">FlowState</Link>
        <nav aria-label="Pillars" className="fs-nav flex gap-2 overflow-x-auto md:flex-col">
          {pillars.map((p) => {
            const active = path === `/${p.id}`;
            return (
              <Link
                key={p.id}
                href={`/${p.id}`}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius)] px-3 ${active ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}
              >
                {p.label}
              </Link>
            );
          })}
          <Link
            href="/together"
            aria-current={path === "/together" ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius)] px-3 ${path === "/together" ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}
          >
            Together
          </Link>
        </nav>
        <div className="fs-theme mt-6"><ThemeSwitcher /></div>
        <AccountPanel />
        <p className="fs-note mt-6 text-xs leading-relaxed text-[var(--muted)]">This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
      </aside>
      <main className="fs-main min-w-0 p-6">{children}</main>
    </div>
  );
}
