"use client";
import { useEffect, useMemo, useReducer, useState } from "react";
import Poster from "./Poster";
import { pillars } from "@/lib/pillars";
import { knownItems, useDeckItems } from "@/lib/useCatalog";
import { addSeeds } from "@/lib/seeds";
import { shuffle } from "@/lib/rowMix";
import {
  SEEDS_PER_PILLAR, STORAGE, buildTaste, initialState, reducer, required, type State,
} from "@/lib/onboardingEngine";

const btn = "min-h-11 rounded-[var(--radius)] px-4 font-medium disabled:opacity-40";
const primary = `${btn} bg-[var(--accent)] text-[var(--bg)]`;
const ghost = `${btn} border border-[var(--border)] text-[var(--text)]`;

export default function OnboardingWizard({ onDone }: { onDone: () => void }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [ready, setReady] = useState(false);
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const cur = pillars[Math.min(state.pillarIndex, pillars.length - 1)];
  // Live titles when a source answers, else the sample catalogue. Shuffled once per visit, 24 shown.
  const deck = useDeckItems(cur.id);
  const seedItems = useMemo(() => shuffle(deck.items, seed).slice(0, 24), [deck.items, seed]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE.state);
      if (saved) dispatch({ type: "restore", state: JSON.parse(saved) as State });
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem(STORAGE.state, JSON.stringify(state)); }, [state, ready]);
  useEffect(() => {
    if (state.step !== "done") return;
    localStorage.setItem(STORAGE.taste, JSON.stringify(buildTaste(state.picks, pillars.flatMap((x) => knownItems(x.id)))));
    addSeeds(Object.values(state.picks).flat().flatMap((id) => pillars.flatMap((x) => knownItems(x.id)).filter((i) => i.id === id)));
    localStorage.removeItem(STORAGE.state);
    onDone();
  }, [state, onDone]);

  if (!ready) return <div className="min-h-screen" />;
  const p = pillars[state.pillarIndex];

  return (
    <section aria-labelledby="ob-title" className="max-w-3xl">
      {state.step === "link" && (
        <div>
          <h1 id="ob-title" className="mb-2 text-2xl font-semibold">Link your accounts</h1>
          <p className="mb-4 text-[var(--muted)]">Nuvio library import is in the sidebar once you sign in. Trakt linking is in review. You can seed your taste by hand now.</p>
          <div className="mb-6 grid gap-3 sm:grid-cols-2">
            {["Trakt", "Nuvio", "Spotify", "YouTube Music"].map((n) => (
              <button key={n} disabled className={ghost}>{n} (coming soon)</button>
            ))}
          </div>
          <button className={primary} onClick={() => dispatch({ type: "next" })}>Continue without linking</button>
        </div>
      )}

      {state.step === "seed" && (
        <div>
          <h1 id="ob-title" className="mb-1 text-2xl font-semibold">Pick your favourite {p.label}</h1>
          <p className="mb-4 text-[var(--muted)]">
            Pillar {state.pillarIndex + 1} of {pillars.length}. <span className="font-metric">{state.picks[p.id].length}/{required(p.id)}</span> chosen (max {SEEDS_PER_PILLAR}). Pick the ones you love.
          </p>
          <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {seedItems.map((i) => {
              const on = state.picks[p.id].includes(i.id);
              return (
                <li key={i.id}>
                  <button
                    aria-pressed={on}
                    aria-label={i.title}
                    onClick={() => dispatch({ type: "toggle", pillar: p.id, id: i.id })}
                    className={`group block w-full text-left ${on ? "text-[var(--text)]" : "text-[var(--muted)]"}`}
                  >
                    <span className={`relative block rounded-[var(--radius)] ${on ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]" : "opacity-80 group-hover:opacity-100"}`}>
                      <Poster item={i} />
                      {on && (
                        <span className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--bg)]">
                          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
                        </span>
                      )}
                    </span>
                    <span className="mt-2 block text-sm leading-snug">{i.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex gap-2">
            <button className={ghost} onClick={() => dispatch({ type: "back" })}>Back</button>
            <button className={primary} disabled={state.picks[p.id].length < required(p.id)} onClick={() => dispatch({ type: "next" })}>
              {state.pillarIndex === pillars.length - 1 ? "Build my taste matrix" : "Next pillar"}
            </button>
          </div>
        </div>
      )}

      {state.step === "init" && (
        <div>
          <h1 id="ob-title" className="mb-2 text-2xl font-semibold">Ready</h1>
          <p className="mb-4 text-[var(--muted)]">
            {Object.values(state.picks).reduce((n, a) => n + a.length, 0)} seeds across {pillars.length} pillars. Computing match scores.
          </p>
          <div className="flex gap-2">
            <button className={ghost} onClick={() => dispatch({ type: "back" })}>Back</button>
            <button className={primary} onClick={() => dispatch({ type: "finish" })}>Enter FlowState</button>
          </div>
        </div>
      )}
    </section>
  );
}
