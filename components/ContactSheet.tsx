"use client";
import { useEffect, useRef, useState } from "react";
import { fillSheet, nextMark, type Mark } from "@/lib/contactSheet";
import { matchLabel } from "@/lib/matchLabel";
import { useMeta } from "@/lib/media/useMeta";
import type { MockItem } from "@/lib/mockCatalog";
import type { PillarId } from "@/lib/pillars";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import Poster from "./Poster";
import PreviewPlayer from "./PreviewPlayer";
import ReviewScoreBar from "./ReviewScoreBar";

type Pick = { item: MockItem; score: number; explore: boolean };
type Props = {
  pillar: PillarId;
  picks: Pick[];
  because: Map<string, string>;
  canUndo: boolean;
  onSave: (marks: [MockItem, Mark][]) => void;
  onUndo: () => void;
};

const SQUARE = new Set(["music", "audiobooks", "podcasts"]);
const WIDE = "(min-width: 700px)";
const storeKey = (p: PillarId) => `fs-sheet:${p}`;

function Icon({ d }: { d: string }) {
  return <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

export default function ContactSheet({ pillar, picks, because, canUndo, onSave, onUndo }: Props) {
  // Unsaved marks survive a change of section or a reload, and are never rated without a save.
  const [marks, setMarks] = useState<Record<string, Mark>>(() => {
    try { return JSON.parse(sessionStorage.getItem(storeKey(pillar)) ?? "{}"); } catch { return {}; }
  });
  useEffect(() => { try { sessionStorage.setItem(storeKey(pillar), JSON.stringify(marks)); } catch {} }, [marks, pillar]);
  const [size, setSize] = useState(() => (window.matchMedia(WIDE).matches ? 18 : 9));
  useEffect(() => {
    const m = window.matchMedia(WIDE);
    const sync = () => setSize(m.matches ? 18 : 9);
    m.addEventListener("change", sync);
    return () => m.removeEventListener("change", sync);
  }, []);
  const [focus, setFocus] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<MockItem | null>(null);

  const byId = new Map(picks.map((p) => [p.item.id, p]));
  const slots = useRef<string[]>([]);
  slots.current = fillSheet(slots.current, picks.map((p) => p.item.id), size);
  const shown = slots.current.map((id) => byId.get(id)!);
  const sel = shown.find((p) => p.item.id === focus) ?? shown[0];
  const marked = shown.flatMap((p): [MockItem, Mark][] => (marks[p.item.id] ? [[p.item, marks[p.item.id]]] : []));

  const set = (id: string, m: Mark | undefined) => setMarks((all) => {
    const { [id]: _, ...rest } = all;
    return m ? { ...rest, [id]: m } : rest;
  });
  function save() {
    onSave(marked);
    setMarks({});
    setFocus(null);
  }
  function onKey(e: React.KeyboardEvent, item: MockItem) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") set(item.id, "like");
    else if (e.key === "ArrowLeft") set(item.id, "pass");
    else if (e.key === "ArrowUp") setPreviewing(item);
    else return;
    e.preventDefault();
  }

  if (!sel) return null;
  return (
    <section className="cs" data-square={SQUARE.has(pillar) || undefined} aria-label="Contact sheet">
      <ul className="cs-sheet">
        {shown.map(({ item }, n) => {
          const m = marks[item.id];
          return (
            <li key={item.id} className="cs-frame" data-mark={m} data-on={item === sel.item || undefined}>
              <button
                type="button"
                aria-label={`${item.title}, ${m === "like" ? "liked" : m === "pass" ? "passed" : "not marked"}`}
                onClick={() => { setFocus(item.id); set(item.id, nextMark(m)); }}
                onFocus={() => setFocus(item.id)}
                onMouseEnter={() => setFocus(item.id)}
                onKeyDown={(e) => onKey(e, item)}
              >
                <Poster item={item} />
                <svg className="cs-ink" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
                  <path className="cs-ring" pathLength="1" d="M62 7C28 2 5 30 6 76c1 44 20 70 48 68 30-2 42-34 40-74C92 28 74 4 40 11" />
                  <path className="cs-cross" pathLength="1" d="M16 20C40 58 62 96 86 132M84 18C62 54 38 96 15 130" />
                </svg>
              </button>
              <span className="cs-no" aria-hidden="true">{n + 1}</span>
            </li>
          );
        })}
      </ul>
      <div className="cs-dock">
      <Loupe
        key={sel.item.id}
        pick={sel}
        why={because.get(sel.item.id)}
        mark={marks[sel.item.id]}
        onMark={(m) => set(sel.item.id, marks[sel.item.id] === m ? undefined : m)}
        onPreview={() => setPreviewing(sel.item)}
      />
      <div className="cs-bar">
        <button type="button" className="cs-save" onClick={save} disabled={!marked.length}>{marked.length ? `Save ${marked.length} and get new ones` : "Mark the ones you know"}</button>
        <button type="button" className="cs-undo" onClick={onUndo} disabled={!canUndo} aria-label="Undo last save"><Icon d="M8 5L4 9l4 4M4 9h8a4 4 0 010 8h-2" /></button>
      </div>
      </div>
      {previewing && <Overlay item={previewing} onClose={() => setPreviewing(null)} />}
    </section>
  );
}

/** The title under the magnifier: large art and words on wide screens, one line on phones. */
function Loupe({ pick: { item, score, explore }, why, mark, onMark, onPreview }: { pick: Pick; why?: string; mark?: Mark; onMark: (m: Mark) => void; onPreview: () => void }) {
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  return (
    <div className="cs-loupe">
      <div className="cs-big"><Poster item={item} /></div>
      <div className="cs-words">
        <h2>{item.title}</h2>
        <p>{[explore ? "Exploration pick" : score ? matchLabel(score) : "New to you", meta?.year].filter(Boolean).join(", ")}</p>
        {why && <p className="cs-why">Because you liked {why}</p>}
      </div>
      <div className="cs-act">
        <button type="button" className="cs-like" aria-pressed={mark === "like"} onClick={() => onMark("like")}><Icon d="M4 10.5l4 4 8-9" />Like</button>
        <button type="button" aria-pressed={mark === "pass"} onClick={() => onMark("pass")}><Icon d="M5 5l10 10M15 5L5 15" />Pass</button>
        <button type="button" className="cs-play" onClick={onPreview} aria-label={`Preview ${item.title}`}><Icon d="M7 4.5v11l9-5.5z" /><span>Preview</span></button>
      </div>
      <StremioButton key={item.id} item={item} />
      <div className="cs-more">
        {meta?.summary && <p>{meta.summary}</p>}
        <ReviewScoreBar compact item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} />
        <NuvioButton item={item} />
      </div>
    </div>
  );
}

/** Trailer or sample over the sheet. */
function Overlay({ item, onClose }: { item: MockItem; onClose: () => void }) {
  const back = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    back.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("keydown", esc); from?.focus(); };
  }, []);
  return (
    <div className="cs-over" aria-modal="true" role="dialog" aria-label={item.title}>
      <button ref={back} type="button" className="cs-back" onClick={onClose}><Icon d="M12.5 4.5 7 10l5.5 5.5" />Back to the sheet</button>
      <div className="cs-cover"><Poster item={item} /></div>
      <PreviewPlayer item={item} onClose={onClose} />
    </div>
  );
}
