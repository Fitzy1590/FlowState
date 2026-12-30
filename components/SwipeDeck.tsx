"use client";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFeed } from "@/lib/useFeed";
import { holdOrder } from "@/lib/rowMix";
import type { MockItem } from "@/lib/mockCatalog";
import { STORAGE, vocabOf, type TasteVector } from "@/lib/onboardingEngine";
import { curate, isEstablished } from "@/lib/recommendations/curate";
import { scopeTaste, migrateTaste, eventsFor } from "@/lib/tasteScope";
import { matchLabel } from "@/lib/matchLabel";
import { knownItems } from "@/lib/useCatalog";
import { SWIPE_STORAGE, adjustTaste, rebuildTaste, revertTaste, decide, lastGroup, type SwipeAction, type SwipeEvent } from "@/lib/swipeEngine";
import PreviewPlayer from "./PreviewPlayer";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import Reviews from "./Reviews";
import Credits from "./Credits";
import ReviewScoreBar from "./ReviewScoreBar";
import RtCard from "./RtCard";
import HouseStage from "./HouseStage";
import ContactSheet from "./ContactSheet";
import type { Mark } from "@/lib/contactSheet";
import { useHouseLights, useThemeIs } from "@/lib/useArtPalette";
import { useMeta } from "@/lib/media/useMeta";
import type { PillarId } from "@/lib/pillars";

const spring = { type: "spring", stiffness: 400, damping: 30 } as const;
const round = "flex h-12 w-12 items-center justify-center rounded-full border border-[var(--muted)] bg-[var(--surface)] transition-transform active:scale-95 disabled:opacity-40";

function Icon({ d }: { d: string }) {
  return (<svg aria-hidden="true" viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>);
}

export default function SwipeDeck({ pillar }: { pillar: PillarId }) {
  const [taste, setTaste] = useState<TasteVector | null>(null);
  const [events, setEvents] = useState<SwipeEvent[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const house = useHouseLights();
  const sheet = useThemeIs("contact-sheet");
  const [focus, setFocus] = useState<string | null>(null); // House Lights: a title picked from the up-next strip

  useEffect(() => {
    const read = () => {
      try {
        const t = localStorage.getItem(STORAGE.taste);
        const e = localStorage.getItem(SWIPE_STORAGE);
        let tv: TasteVector | null = t ? JSON.parse(t) : null;
        const ev: SwipeEvent[] = e ? JSON.parse(e) : [];
        // Ratings exist but the profile key is missing (lost on sync or storage reset): rebuild it from the ratings.
        if (!tv && ev.length) {
          const known: MockItem[] = Object.values(JSON.parse(localStorage.getItem("fs-items") ?? "{}") as Record<string, MockItem>);
          tv = rebuildTaste({}, ev, new Map(known.map((i) => [i.id, i.tags])), new Map(known.map((i) => [i.id, i.pillar])));
          localStorage.setItem(STORAGE.taste, JSON.stringify(tv));
          localStorage.setItem("fs-taste-v2", "1");
        }
        // One-time: the old profile was re-normalised after every swipe and forgot older ratings. Rebuild it from the full history.
        if (tv && localStorage.getItem("fs-taste-v2") !== "1") {
          const known: MockItem[] = Object.values(JSON.parse(localStorage.getItem("fs-items") ?? "{}") as Record<string, MockItem>);
          tv = rebuildTaste(migrateTaste(tv), ev, new Map(known.map((i) => [i.id, i.tags])), new Map(known.map((i) => [i.id, i.pillar])));
          localStorage.setItem(STORAGE.taste, JSON.stringify(tv));
          localStorage.setItem("fs-taste-v2", "1");
        }
        if (tv) {
          const m = migrateTaste(tv); // an old shared profile becomes per-section once
          if (m !== tv) localStorage.setItem(STORAGE.taste, JSON.stringify(m));
          setTaste(m);
        }
        setEvents(ev);
      } catch {}
    };
    read();
    window.addEventListener("fs-taste-changed", read);
    return () => window.removeEventListener("fs-taste-changed", read);
  }, []);

  const { pool: items, loading, busy, because } = useFeed(pillar);
  const seen = useMemo(() => new Set(events.map((e) => e.itemId)), [events]);
  const vocab = useMemo(() => vocabOf([...items, ...knownItems(pillar)]), [items, pillar]);
  const ranked = useMemo(() => (taste ? curate(items, scopeTaste(taste, pillar), seen, isEstablished(eventsFor(events, pillar)), vocab, because) : []), [items, taste, seen, events, vocab, pillar, because]);
  const [genre, setGenre] = useState("");
  useEffect(() => setGenre(""), [pillar]);
  // Only themes with enough unrated titles to fill a screen are offered.
  const genres = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of ranked) for (const t of r.item.tags) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n].filter(([t, c]) => c >= 6 || t === genre).map(([t]) => t).sort();
  }, [ranked, genre]);
  const held = useRef<string[]>([]); // the card and "up next" titles on screen
  const picks = useMemo(() => {
    const list = holdOrder(held.current, genre ? ranked.filter((r) => r.item.tags.includes(genre)) : ranked, (r) => r.item.id);
    const i = focus ? list.findIndex((r) => r.item.id === focus) : 0;
    const out = i > 0 ? [list[i], ...list.filter((_, n) => n !== i)] : list;
    held.current = out.slice(0, 6).map((r) => r.item.id);
    return out;
  }, [ranked, focus, genre]);
  const deck = useMemo(() => picks.map((r) => r.item), [picks]);
  const top = deck[0];

  function commit(action: SwipeAction) {
    if (!top || !taste) return;
    if (action === "preview") { setPreviewing(true); return; }
    const ev: SwipeEvent = { itemId: top.id, action, ts: Date.now(), title: top.title, tags: top.tags, pillar: top.pillar };
    const nextTaste = adjustTaste(taste, top.tags, action, top.pillar);
    const nextEvents = [...events, ev];
    setTaste(nextTaste);
    setEvents(nextEvents);
    localStorage.setItem(STORAGE.taste, JSON.stringify(nextTaste));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(nextEvents));
    window.dispatchEvent(new Event("fs-taste-changed"));
  }
  /** Contact Sheet: every mark on the sheet is saved as one group. */
  function commitMany(marks: [MockItem, Mark][]) {
    if (!taste || !marks.length) return;
    const ts = Date.now();
    const nextTaste = marks.reduce((t, [i, a]) => adjustTaste(t, i.tags, a, i.pillar), taste);
    const nextEvents = [...events, ...marks.map(([i, a]): SwipeEvent => ({ itemId: i.id, action: a, ts, title: i.title, tags: i.tags, pillar: i.pillar }))];
    setTaste(nextTaste);
    setEvents(nextEvents);
    localStorage.setItem(STORAGE.taste, JSON.stringify(nextTaste));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(nextEvents));
    window.dispatchEvent(new Event("fs-taste-changed"));
  }
  function undo() {
    const last = events[events.length - 1];
    if (!last || !taste) return;
    // Reverse the saved ratings themselves, so undo still works after a reload.
    const n = lastGroup(events);
    const prev = events.slice(-n).reduce((t, e) => revertTaste(t, e.tags ?? knownItems(pillar).find((i) => i.id === e.itemId)?.tags ?? [], e.action, e.pillar), taste);
    const nextEvents = events.slice(0, -n);
    setTaste(prev);
    setEvents(nextEvents);
    setFocus(last.itemId); // House Lights shows the title again
    localStorage.setItem(STORAGE.taste, JSON.stringify(prev));
    localStorage.setItem(SWIPE_STORAGE, JSON.stringify(nextEvents));
    window.dispatchEvent(new Event("fs-taste-changed"));
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (sheet) return; // the sheet handles keys on the focused poster
      if (e.target instanceof HTMLElement && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return; // browser shortcuts and held keys never rate
      if (previewing && e.key !== "Escape") return;
      const box = document.querySelector(".fs-deck")?.getBoundingClientRect();
      if (!previewing && box && box.bottom < window.innerHeight / 2) return; // scrolled down to the rows: arrows scroll, not rate
      if (document.querySelector("[aria-modal=true]")) return; // an open drawer must not rate the card behind it
      if (e.key === "ArrowRight") commit("like");
      else if (e.key === "ArrowLeft") commit("pass");
      else if (e.key === "ArrowUp") commit("preview");
      else if (e.key === "Escape") setPreviewing(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!taste) return <p className="text-[var(--muted)]">Finish onboarding on the home page to unlock the deck.</p>;
  if (loading) return <p className="text-[var(--muted)]">Loading titles.</p>;
  const filter = (genres.length > 1 || genre) && (
    <label className="fs-genre mx-auto mb-4 flex w-fit items-center gap-2 text-sm text-[var(--muted)]">
      Show
      <select value={genre} onChange={(e) => { setGenre(e.target.value); setFocus(null); }} className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--text)]">
        <option value="">All genres</option>
        {genres.map((t) => <option key={t} value={t}>{t}</option>)}
      </select>
    </label>
  );
  if (!top && genre) return <>{filter}<p className="text-center text-[var(--muted)]">No unrated {genre} titles right now. Choose another genre.</p></>;
  if (!top) return <p className="text-[var(--muted)]">{busy ? "Loading a fresh series of titles." : "You have been through every title we could find here. New ones will appear as sources update."}</p>;

  if (sheet) return <>{filter}<ContactSheet key={pillar} pillar={pillar} picks={picks} because={because} canUndo={events.length > 0} onSave={commitMany} onUndo={undo} /></>;
  if (house) return <>{filter}<HouseStage picks={picks} canUndo={events.length > 0} previewing={previewing} onCommit={commit} onUndo={undo} onFocus={setFocus} onClosePreview={() => setPreviewing(false)} /></>;

  const wide = pillar === "movies" || pillar === "shows";
  const deckEl = (
    <div>
      <div className="relative mx-auto h-[26rem] max-w-[17.5rem] touch-pan-y select-none">
        {deck[2] && <div aria-hidden className="absolute inset-0 translate-y-4 scale-90 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] opacity-40" />}
        {deck[1] && <div aria-hidden className="absolute inset-0 translate-y-2 scale-95 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] opacity-70" />}
        <Card key={top.id} pillar={top.pillar} title={top.title} tags={top.tags} meta={top.meta} score={picks[0].explore ? null : picks[0].score} explore={picks[0].explore} onRelease={commit} />
      </div>
      <div className="mt-5 flex items-center justify-center gap-3">
        <button className={`${round} text-[var(--muted)]`} onClick={() => commit("pass")} aria-label="Pass (left arrow)"><Icon d="M5 5l10 10M15 5L5 15" /></button>
        <button className={`${round} text-[var(--text)]`} onClick={() => commit("preview")} aria-label="Preview 30 seconds (up arrow)"><Icon d="M7 4.5v11l9-5.5z" /></button>
        <button className={`${round} border-[var(--accent)] text-[var(--accent)]`} onClick={() => commit("like")} aria-label="Like (right arrow)"><Icon d="M4 10.5l4 4 8-9" /></button>
        <button className={`${round} text-[var(--muted)]`} onClick={undo} disabled={events.length === 0} aria-label="Undo last swipe"><Icon d="M8 5L4 9l4 4M4 9h8a4 4 0 010 8h-2" /></button>
      </div>
      <div key={top.id} className="mx-auto mt-3 max-w-[17.5rem]"><NuvioButton item={top} /><StremioButton item={top} /></div>
      <div className="mx-auto mt-2 max-w-[17.5rem]"><Reviews key={top.id} item={top} /></div>
      <p className="mt-3 text-center text-sm text-[var(--muted)]">Drag the card, or use the arrow keys: right to like, left to pass, up for a preview.</p>
    </div>
  );
  const player = previewing && <PreviewPlayer item={top} onClose={() => setPreviewing(false)} />;
  if (!wide) return <>{filter}{deckEl}{player}</>;
  return (
    <>
    {filter}
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_17.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
      <SidePanel key={`s${top.id}`} side="summary" item={top} />
      {deckEl}
      <SidePanel key={`c${top.id}`} side="credits" item={top} />
    </div>
    {player}
    </>
  );
}

/** Wide screens only: summary left of the poster; credits and review scores right. */
function SidePanel({ side, item }: { side: "summary" | "credits"; item: MockItem }) {
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  if (side === "summary") {
    return (
      <aside className="hidden lg:block lg:pt-2" aria-label={`Summary of ${item.title}`}>
        <h3 className="mb-2 text-sm font-medium text-[var(--muted)]">Summary{meta?.year ? ` · ${meta.year}` : ""}</h3>
        <p className="text-base leading-relaxed">{meta === null ? "Loading." : meta.summary ?? "No summary available for this title."}</p>
      </aside>
    );
  }
  return (
    <aside className="hidden lg:block lg:pt-2" aria-label={`Credits and scores for ${item.title}`}>
      <h3 className="mb-2 text-sm font-medium text-[var(--muted)]">Scores</h3>
      <RtCard item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} />
      <ReviewScoreBar item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} />
      <h3 className="mb-1 mt-5 text-sm font-medium text-[var(--muted)]">Cast and crew</h3>
      <Credits pillar={item.pillar} title={item.title} id={item.id} />
    </aside>
  );
}

function Card({ pillar, title, tags, score, explore, meta, onRelease }: { pillar: PillarId; title: string; tags: string[]; score: number | null; explore?: boolean; meta?: MockItem["meta"]; onRelease: (a: SwipeAction) => void }) {
  const poster = useMeta(pillar, title, true, meta as never)?.poster ?? null;
  const square = pillar === "music" || pillar === "audiobooks" || pillar === "podcasts";
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);
  const likeOpacity = useTransform(x, [20, 110], [0, 1]);
  const passOpacity = useTransform(x, [-110, -20], [1, 0]);
  const previewOpacity = useTransform(y, [-110, -20], [1, 0]);
  const stamp = "pointer-events-none absolute z-10 bg-black/60 rounded-[var(--radius)] border-2 px-3 py-1 text-sm font-semibold tracking-wide";
  return (
    <motion.div
      drag
      dragSnapToOrigin
      dragElastic={0.6}
      style={{ x, y, rotate }}
      onDragEnd={(_, i) => {
        const a = decide(i.offset.x, i.offset.y, i.velocity.x, i.velocity.y);
        if (a) onRelease(a);
        else { animate(x, 0, spring); animate(y, 0, spring); }
      }}
      className="absolute inset-0 flex cursor-grab flex-col justify-between overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_12px_24px_-12px_rgba(0,0,0,0.35)] active:cursor-grabbing"
    >
      <motion.span style={{ opacity: likeOpacity }} className={`${stamp} left-5 top-5 -rotate-6 border-[var(--accent)] text-[var(--accent)]`}>LIKE</motion.span>
      <motion.span style={{ opacity: passOpacity }} className={`${stamp} right-5 top-5 rotate-6 border-[var(--muted)] text-[var(--muted)]`}>PASS</motion.span>
      <motion.span style={{ opacity: previewOpacity }} className={`${stamp} left-1/2 top-5 -translate-x-1/2 border-[var(--text)] text-[var(--text)]`}>PREVIEW</motion.span>
      {poster && (
        <>
          {square ? (
            <>
              {/* Square cover art: blurred copy fills the card, the sharp cover sits whole in the upper part (no side crop). */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={poster} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full scale-125 rounded-[inherit] object-cover blur-2xl" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={poster} alt={`Cover for ${title}`} draggable={false} className="pointer-events-none absolute inset-x-5 top-14 aspect-square w-[calc(100%-2.5rem)] rounded-[var(--radius)] object-cover shadow-[0_16px_32px_-12px_rgba(0,0,0,0.6)]" />
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={poster} alt={`Poster for ${title}`} draggable={false} className="pointer-events-none absolute inset-0 h-full w-full rounded-[inherit] object-cover" />
          )}
          <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
        </>
      )}
      <span className="flex-1" />
      <div className="relative">
        <p className={`font-metric mb-2 inline-flex items-baseline gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ${poster ? "bg-black/70 text-white" : "border border-[var(--accent)] text-[var(--accent)]"}`}>{explore ? "Exploration pick" : score ? matchLabel(score) : "New to you"}</p>
        <h2 className={`mb-2 text-2xl font-semibold leading-tight tracking-tight ${poster ? "text-white" : ""}`}>{title}</h2>
        <ul className={`flex flex-wrap gap-1.5 text-xs ${poster ? "text-white/85" : "text-[var(--muted)]"}`}>{tags.slice(0, 4).map((t) => <li key={t} className={`rounded-full border px-2 py-0.5 ${poster ? "border-white/40" : "border-[var(--border)]"}`}>{t}</li>)}</ul>
      </div>
    </motion.div>
  );
}
