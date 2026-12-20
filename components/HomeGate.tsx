"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import OnboardingWizard from "./OnboardingWizard";
import { pillars } from "@/lib/pillars";
import { mockCatalog } from "@/lib/mockCatalog";
import { STORAGE, matchScore, type TasteVector } from "@/lib/onboardingEngine";

export default function HomeGate() {
  const [taste, setTaste] = useState<TasteVector | null | undefined>(undefined);
  const load = useCallback(() => {
    try {
      const raw = localStorage.getItem(STORAGE.taste);
      const v = raw ? (JSON.parse(raw) as TasteVector) : null;
      setTaste(v && Object.keys(v).length ? v : null);
    } catch { setTaste(null); }
  }, []);
  useEffect(load, [load]);

  if (taste === undefined) return null;
  if (taste === null) return <OnboardingWizard onDone={load} />;

  return (
    <section>
      <h1 className="mb-2 text-2xl font-semibold">Discover</h1>
      <p className="mb-6 text-[var(--muted)]">Top matches per pillar from sample data.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pillars.map((p) => {
          const top = mockCatalog.filter((i) => i.pillar === p.id)
            .map((i) => ({ i, s: matchScore(taste, i) })).sort((a, b) => b.s - a.s).slice(0, 3);
          return (
            <div key={p.id} className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <Link href={`/${p.id}`} className="mb-2 block font-medium hover:text-[var(--accent)]">{p.label}</Link>
              <ul className="space-y-1 text-sm">
                {top.map(({ i, s }) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>{i.title}</span><span className="font-metric text-[var(--accent)]">{s}%</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <button
        className="mt-6 min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-4 text-sm text-[var(--muted)]"
        onClick={() => { localStorage.removeItem(STORAGE.taste); localStorage.removeItem(STORAGE.state); location.reload(); }}
      >
        Redo onboarding
      </button>
    </section>
  );
}
