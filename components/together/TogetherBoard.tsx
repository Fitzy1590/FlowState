"use client";
import { useEffect, useMemo, useState } from "react";
import { pillars, type PillarId } from "@/lib/pillars";
import { mockCatalog } from "@/lib/mockCatalog";
import { catalogFor, buildTaste, emptyPicks, type TasteVector } from "@/lib/onboardingEngine";
import { readTaste } from "@/lib/tasteStore";
import { buildVotingCard, decodeShare, encodeShare, tally, tasteOverlap, type Votes } from "@/lib/social/watchTogetherEngine";

// MOCK partner: a fixed taste standing in for a linked account.
const guest = (() => { const p = emptyPicks(); p.movies = ["movies-2", "movies-8", "movies-9"]; p.shows = ["shows-4", "shows-7"]; p.books = ["books-7", "books-4"]; return buildTaste(p); })();

type Choice = "in" | "out";
const ring = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]";

export default function TogetherBoard() {
  const [me, setMe] = useState<TasteVector | null>(null);
  const [pillar, setPillar] = useState<PillarId>("movies");
  const [mine, setMine] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState<string[] | null>(null); // a shortlist opened from someone's link
  useEffect(() => {
    setMe(readTaste());
    const ids = decodeShare(new URLSearchParams(location.search).get("c") ?? "");
    const first = mockCatalog.find((i) => i.id === ids?.[0]);
    if (ids && first) { setShared(ids); setPillar(first.pillar); }
  }, []);

  const card = useMemo(() => (me ? buildVotingCard(shared ? mockCatalog.filter((i) => shared.includes(i.id)) : catalogFor(pillar), me, guest, shared?.length ?? 7) : null), [me, pillar, shared]);
  if (!me || !card) return <p className="text-[var(--muted)]">Finish onboarding on the home page first.</p>;

  // Guest votes are simulated: in when their own match score is 40 or more.
  const guestVotes = Object.fromEntries(card.items.map((i) => [i.id, card.scores[i.id][1] >= 40]));
  const votes: Votes = { You: mine, Guest: guestVotes };
  const results = tally(card, votes);
  const decided = card.items.filter((i) => i.id in mine).length;
  const share = `${location.origin}/together?c=${encodeShare(card.items.map((i) => i.id))}`;
  const label = pillars.find((p) => p.id === pillar)!.label;

  function choose(id: string, c: Choice) {
    setMine((m) => (m[id] === (c === "in") ? Object.fromEntries(Object.entries(m).filter(([k]) => k !== id)) : { ...m, [id]: c === "in" }));
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-[var(--muted)]">Taste overlap with Guest</p>
            <p className="font-metric text-5xl font-semibold leading-none tracking-tight text-[var(--accent)]">{tasteOverlap(me, guest)}<span className="text-2xl text-[var(--muted)]">%</span></p>
          </div>
          <label className="flex flex-col gap-1 text-sm text-[var(--muted)]">
            Pick from
            <select value={pillar} onChange={(e) => { setPillar(e.target.value as PillarId); setMine({}); setShared(null); }} className={`min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--text)] ${ring}`}>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </label>
        </div>

        <h2 className="mb-1 text-lg font-semibold">Tonight's {label.toLowerCase()} shortlist</h2>
        <p className="mb-3 text-sm text-[var(--muted)]">{decided} of {card.items.length} decided. Ranked by the lower of your two match scores.</p>
        <ol className="divide-y divide-[var(--border)] rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
          {card.items.map((i, idx) => {
            const [a, b] = card.scores[i.id];
            const v = mine[i.id];
            return (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:p-4">
                <span className="font-metric w-5 text-sm text-[var(--muted)]" aria-hidden="true">{idx + 1}</span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="truncate font-medium">{i.title}</p>
                  <p className="text-sm text-[var(--muted)]">You <span className="font-metric text-[var(--text)]">{a}</span> · Guest <span className="font-metric text-[var(--text)]">{b}</span></p>
                </div>
                <div role="group" aria-label={`Your vote for ${i.title}`} className="flex overflow-hidden rounded-[var(--radius)] border border-[var(--border)]">
                  <button aria-pressed={v === true} onClick={() => choose(i.id, "in")} className={`min-h-11 min-w-16 px-4 text-sm font-medium transition-colors ${ring} ${v === true ? "bg-[var(--accent)] text-[var(--bg)]" : "text-[var(--text)] hover:bg-[var(--bg)]"}`}>In</button>
                  <button aria-pressed={v === false} onClick={() => choose(i.id, "out")} className={`min-h-11 min-w-16 border-l border-[var(--border)] px-4 text-sm font-medium transition-colors ${ring} ${v === false ? "bg-[var(--text)] text-[var(--bg)]" : "text-[var(--muted)] hover:bg-[var(--bg)]"}`}>Out</button>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <aside aria-labelledby="result-h" className="h-fit rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-6">
        <h2 id="result-h" className="mb-3 text-lg font-semibold">Result</h2>
        {results.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Nothing has two votes yet. Vote In on a title to start the ranking.</p>
        ) : (
          <ol className="space-y-3" aria-live="polite">
            {results.map((r, idx) => (
              <li key={r.item.id} className="flex items-center justify-between gap-3">
                <span className={idx === 0 ? "font-semibold" : ""}>{r.item.title}</span>
                <span className="font-metric flex shrink-0 items-center gap-1 text-sm" aria-label={`${r.yes} of 2 in`}>
                  {[0, 1].map((n) => <span key={n} aria-hidden="true" className={`h-2.5 w-2.5 rounded-[2px] ${n < r.yes ? "bg-[var(--accent)]" : "border border-[var(--border)]"}`} />)}
                  <span className="ml-1 text-[var(--muted)]">{r.yes}/2</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="mt-5 border-t border-[var(--border)] pt-4">
          <label htmlFor="share" className="mb-1 block text-sm text-[var(--muted)]">Share this card (expires in 7 days, no account data)</label>
          <div className="flex gap-2">
            <input id="share" readOnly value={share} onFocus={(e) => e.currentTarget.select()} className={`min-h-11 min-w-0 flex-1 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-2 text-xs ${ring}`} />
            <button onClick={() => void navigator.clipboard?.writeText(share).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }, () => {})} className={`min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm ${ring}`}>{copied ? "Copied" : "Copy"}</button>
          </div>
        </div>
        <p className="mt-4 text-xs text-[var(--muted)]">Sample data. Guest votes are simulated and there is no live relay yet.</p>
      </aside>
    </div>
  );
}
