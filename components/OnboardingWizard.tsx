"use client";
import { useEffect, useReducer, useState } from "react";
import { pillars } from "@/lib/pillars";
import {
  SEEDS_PER_PILLAR, STORAGE, buildTaste, catalogFor, initialState, reducer, required, type State,
} from "@/lib/onboardingEngine";

const btn = "min-h-11 rounded-[var(--radius)] px-4 font-medium disabled:opacity-40";
const primary = `${btn} bg-[var(--accent)] text-[var(--bg)]`;
const ghost = `${btn} border border-[var(--border)] text-[var(--text)]`;

export default function OnboardingWizard({ onDone }: { onDone: () => void }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [ready, setReady] = useState(false);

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
    localStorage.setItem(STORAGE.taste, JSON.stringify(buildTaste(state.picks)));
    localStorage.removeItem(STORAGE.state);
    onDone();
  }, [state, onDone]);

  if (!ready) return null;
  const p = pillars[state.pillarIndex];

  return (
    <section aria-labelledby="ob-title" className="max-w-3xl">
      {state.step === "link" && (
        <div>
          <h1 id="ob-title" className="mb-2 text-2xl font-semibold">Link your accounts</h1>
          <p className="mb-4 text-[var(--muted)]">Trakt and Nuvio import arrive in a later phase. You can seed your taste by hand now.</p>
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
            Pillar {state.pillarIndex + 1} of {pillars.length}. <span className="font-metric">{state.picks[p.id].length}/{required(p.id)}</span> chosen (max {SEEDS_PER_PILLAR}). Sample titles, not real catalog data.
          </p>
          <ul className="mb-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {catalogFor(p.id).map((i) => {
              const on = state.picks[p.id].includes(i.id);
              return (
                <li key={i.id}>
                  <button
                    aria-pressed={on}
                    onClick={() => dispatch({ type: "toggle", pillar: p.id, id: i.id })}
                    className={`min-h-11 w-full rounded-[var(--radius)] border p-3 text-left ${on ? "border-[var(--accent)] bg-[var(--surface)] text-[var(--text)]" : "border-[var(--border)] text-[var(--muted)]"}`}
                  >
                    <span className="flex items-center gap-2">
                      <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-4 w-4 shrink-0 ${on ? "opacity-100" : "opacity-0"}`} fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
                      {i.title}
                    </span>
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
