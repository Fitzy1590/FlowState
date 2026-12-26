"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import OnboardingWizard from "./OnboardingWizard";
import { pillars } from "@/lib/pillars";
import PillarIcon from "./PillarIcon";
import Poster from "./Poster";
import { mockCatalog, type MockItem } from "@/lib/mockCatalog";
import { STORAGE, matchScore, vocabOf, type TasteVector } from "@/lib/onboardingEngine";
import { readTaste } from "@/lib/tasteStore";
import { scopeTaste } from "@/lib/tasteScope";
import { matchLabel } from "@/lib/matchLabel";

export default function HomeGate() {
  const [taste, setTaste] = useState<TasteVector | null | undefined>(undefined);
  const load = useCallback(() => {
    try {
      const v = readTaste();
      setTaste(v && Object.keys(v).length ? v : null);
    } catch { setTaste(null); }
  }, []);
  useEffect(load, [load]);
  // Real trending titles per section (CDN cached). Samples stand in until they arrive or if a source is down.
  const [live, setLive] = useState<Record<string, MockItem[]>>({});
  const ready = !!taste;
  useEffect(() => {
    if (!ready) return;
    let on = true;
    for (const p of pillars) void fetch(`/api/catalog?${new URLSearchParams({ pillar: p.id, section: "Trending" })}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ items: MockItem[] }>) : null))
      .then((j) => { if (on && j && j.items.length >= 3) setLive((m) => ({ ...m, [p.id]: j.items })); }) // not cached locally: nothing here can be rated
      .catch(() => {});
    return () => { on = false; };
  }, [ready]);

  if (taste === undefined) return <div className="min-h-screen" />; // holds the footer down until the profile is read
  if (taste === null) return <OnboardingWizard onDone={load} />;

  return (
    <section className="fs-home">
      <div className="fs-home-head mb-8 max-w-2xl">
        <p className="mb-2 text-xs font-medium uppercase tracking-widest text-[var(--accent)]">Matched to your taste</p>
        <h1 className="mb-3 text-4xl font-semibold leading-tight">Your next favourite, across everything.</h1>
        <p className="mb-5 text-[var(--muted)]">Movies, shows, music, games, books, audiobooks and podcasts ranked against what you already love. Swipe to sharpen it, or decide together with someone else.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/movies" className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-[var(--accent)] px-5 text-sm font-medium text-[var(--bg)]">Start with movies</Link>
          <Link href="/together" className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-[var(--border)] px-5 text-sm">Pick together</Link>
        </div>
      </div>
      <h2 className="mb-3 text-sm font-medium uppercase tracking-widest text-[var(--muted)]">Top matches</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {pillars.map((p) => {
          const pool = live[p.id] ?? mockCatalog.filter((i) => i.pillar === p.id);
          const mine = scopeTaste(taste, p.id), vocab = vocabOf(pool);
          const top = pool.map((i) => ({ i, s: matchScore(mine, i, vocab) })).sort((a, b) => b.s - a.s).slice(0, 3);
          if (!top.length) return null; // no samples for this section: the card appears once live titles arrive
          return (
            <div key={p.id} className="fs-home-card rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <Link href={`/${p.id}`} className="mb-2 flex min-h-11 items-center gap-2 font-medium hover:text-[var(--accent)]"><PillarIcon id={p.id} />{p.label}{!live[p.id] && <span className="text-xs font-normal text-[var(--muted)]">sample</span>}</Link>
              <div className="mb-3 grid grid-cols-3 gap-2">{top.map(({ i }) => <Poster key={i.id} item={i} />)}</div>
              <ul className="space-y-1 text-sm">
                {top.map(({ i, s }) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>{i.title}</span><span className="text-[var(--accent)]">{s > 0 ? matchLabel(s) : "Rate to match"}</span>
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
