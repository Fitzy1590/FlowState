"use client";
import { useEffect, useMemo, useState } from "react";
import { pillars, type PillarId } from "@/lib/pillars";
import { catalogFor, buildTaste, emptyPicks, STORAGE, type TasteVector } from "@/lib/onboardingEngine";
import { buildVotingCard, encodeShare, tally, tasteOverlap, type Votes } from "@/lib/social/watchTogetherEngine";

// MOCK partner: a fixed taste standing in for a linked account.
const guest = (() => { const p = emptyPicks(); p.movies = ["movies-2", "movies-8", "movies-9"]; p.shows = ["shows-4", "shows-7"]; p.books = ["books-7", "books-4"]; return buildTaste(p); })();

export default function TogetherBoard() {
  const [me, setMe] = useState<TasteVector | null>(null);
  const [pillar, setPillar] = useState<PillarId>("movies");
  const [mine, setMine] = useState<Record<string, boolean>>({});
  useEffect(() => { try { const t = localStorage.getItem(STORAGE.taste); if (t) setMe(JSON.parse(t)); } catch {} }, []);

  const card = useMemo(() => (me ? buildVotingCard(catalogFor(pillar), me, guest, 7) : null), [me, pillar]);
  if (!me || !card) return <p className="text-[var(--muted)]">Finish onboarding on the home page first.</p>;

  // Guest votes are simulated: yes when their own match score is 40 or more.
  const guestVotes = Object.fromEntries(card.items.map((i) => [i.id, card.scores[i.id][1] >= 40]));
  const votes: Votes = { You: mine, Guest: guestVotes };
  const results = tally(card, votes);
  const share = typeof window === "undefined" ? "" : `${location.origin}/together?c=${encodeShare(card.items.map((i) => i.id))}`;

  return (
    <div>
      <p className="mb-4 text-[var(--muted)]">Taste overlap with Guest (sample partner): <span className="font-metric text-[var(--accent)]">{tasteOverlap(me, guest)}%</span></p>
      <label className="mb-4 flex items-center gap-2 text-sm">Pillar
        <select value={pillar} onChange={(e) => { setPillar(e.target.value as PillarId); setMine({}); }} className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3">
          {pillars.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>
      <ul className="mb-6 space-y-2">
        {card.items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-3">
            <span>{i.title} <span className="font-metric text-xs text-[var(--muted)]">{card.scores[i.id].join(" / ")}%</span></span>
            <button aria-pressed={!!mine[i.id]} onClick={() => setMine({ ...mine, [i.id]: !mine[i.id] })} className={`min-h-11 min-w-11 rounded-[var(--radius)] border px-3 ${mine[i.id] ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)]"}`}>
              {mine[i.id] ? "Yes" : "Vote"}
            </button>
          </li>
        ))}
      </ul>
      <h2 className="mb-2 font-medium">Result</h2>
      <ol className="mb-4 text-sm">{results.length === 0 ? <li className="text-[var(--muted)]">No votes yet.</li> : results.map((r) => <li key={r.item.id}>{r.item.title}: {r.yes} yes</li>)}</ol>
      <p className="break-all text-xs text-[var(--muted)]">Share link (opaque, expires in 7 days, no account data): {share}</p>
      <p className="mt-2 text-xs text-[var(--muted)]">Sample data. Guest votes are simulated; real-time relay is not built.</p>
    </div>
  );
}
