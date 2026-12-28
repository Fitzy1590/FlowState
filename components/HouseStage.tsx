"use client";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { artSize } from "@/lib/artUrl";
import { loadPalette, paletteVars, useArtPalette } from "@/lib/useArtPalette";
import { decide, type SwipeAction } from "@/lib/swipeEngine";
import { matchLabel } from "@/lib/matchLabel";
import { useMeta } from "@/lib/media/useMeta";
import { similarIn } from "@/lib/recommendations/crossMediaEngine";
import { knownItems } from "@/lib/useCatalog";
import { pillars } from "@/lib/pillars";
import type { MockItem } from "@/lib/mockCatalog";
import NuvioButton from "./NuvioButton";
import StremioButton from "./StremioButton";
import PillarIcon from "./PillarIcon";
import Poster from "./Poster";
import PreviewPlayer from "./PreviewPlayer";
import ReviewScoreBar from "./ReviewScoreBar";
import SimilarTrigger from "./SimilarTrigger";

type Pick = { item: MockItem; score: number; explore: boolean };
type Props = {
  picks: Pick[]; // current title first
  canUndo: boolean;
  previewing: boolean;
  onCommit: (a: SwipeAction) => void;
  onUndo: () => void;
  onFocus: (id: string) => void;
  onClosePreview: () => void;
};

const spring = { type: "spring", stiffness: 400, damping: 30 } as const;
const SQUARE = new Set(["music", "audiobooks", "podcasts"]);

function Icon({ d }: { d: string }) {
  return <svg aria-hidden viewBox="0 0 20 20" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}

/** Letter widths of Syne 800 in em, measured. Letters not listed, such as accented ones, count as 1.3. */
const LETTER: Record<string, number> = {};
for (const [set, w] of [["ijlI1:!.'", 0.5], ["frt", 0.7], ["skvyzL", 0.9], ["ceghnouxJ25", 1], ["abdpqBEFSTXY03468", 1.1], ["wmMW", 1.7]] as const)
  for (const c of set) LETTER[c] = w;
const wordWidth = (w: string) => [...w].reduce((sum, c) => sum + (LETTER[c] ?? 1.3), 0);

/** Long titles step down in size. `--word` stops the longest word from running off the screen. */
function titleStyle(title: string) {
  const n = title.length;
  return {
    "--word": Math.max(5, ...(title.match(/[^\s-]+-?/g) ?? []).map(wordWidth)),
    "--fit": n <= 11 ? 1 : n <= 20 ? 0.74 : n <= 34 ? 0.54 : 0.42,
  } as React.CSSProperties;
}

function Art({ item, wide }: { item: MockItem; wide?: boolean }) {
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const poster = meta?.poster ?? null;
  const [small, setSmall] = useState(false); // larger art failed: use the size the source gave us
  if (!poster) return <div className="hl-noart"><PillarIcon id={item.pillar} /></div>;
  const large = small ? poster : artSize(poster, "large");
  const back = small ? undefined : meta?.backdrop;
  const shape = SQUARE.has(item.pillar) ? "square" : "poster";
  return (
    <picture data-shape={shape} data-wide={back ? "" : undefined}>
      {back && <source media={wide ? undefined : "(min-width: 1024px)"} srcSet={back} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={large} style={large === poster ? undefined : { background: `url("${encodeURI(decodeURI(poster))}") top / cover` }} alt={`Artwork for ${item.title}`} draggable={false} onError={() => setSmall(true)} />
    </picture>
  );
}

function DragArt({ item, top, onRelease }: { item: MockItem; top: boolean; onRelease: (a: SwipeAction) => void }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const like = useTransform(x, [20, 110], [0, 1]);
  const pass = useTransform(x, [-110, -20], [1, 0]);
  return (
    <motion.div
      className="hl-art"
      aria-hidden={!top}
      drag={top}
      dragSnapToOrigin
      dragElastic={0.6}
      style={{ x, y }}
      onDragEnd={(_, i) => {
        const a = decide(i.offset.x, i.offset.y, i.velocity.x, i.velocity.y);
        if (a) onRelease(a);
        if (!a || a === "preview") { animate(x, 0, spring); animate(y, 0, spring); }
      }}
    >
      <Art item={item} />
      <motion.span aria-hidden className="hl-stamp" data-side="like" style={{ opacity: like }}>Like</motion.span>
      <motion.span aria-hidden className="hl-stamp" data-side="pass" style={{ opacity: pass }}>Pass</motion.span>
    </motion.div>
  );
}

export default function HouseStage({ picks, canUndo, previewing, onCommit, onUndo, onFocus, onClosePreview }: Props) {
  const { item, score, explore } = picks[0];
  const next = picks[1]?.item;
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const pal = useArtPalette(meta ? meta.poster : undefined, true);

  // The whole page takes its colours from the current title. The previous colours stay until the new ones are ready.
  useEffect(() => {
    if (pal === undefined) return;
    const root = document.documentElement.style;
    const vars = pal ? (paletteVars(pal) as Record<string, string>) : {};
    for (const k of ["--bg", "--surface", "--border", "--text", "--muted", "--accent", "--accent2"]) {
      if (vars[k]) root.setProperty(k, vars[k]); else root.removeProperty(k);
    }
  }, [pal]);
  useEffect(() => () => {
    for (const k of ["--bg", "--surface", "--border", "--text", "--muted", "--accent", "--accent2"]) document.documentElement.style.removeProperty(k);
  }, []);
  const nextPoster = next?.meta?.poster;
  useEffect(() => { if (nextPoster) void loadPalette(nextPoster); }, [nextPoster]);
  // Fetch the full-size art of the next few titles before they are needed.
  const ahead = picks.slice(2, 5).map((p) => {
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    return (wide && p.item.meta?.backdrop) || (p.item.meta?.poster ? artSize(p.item.meta.poster, "large") : "");
  }).join(" ");
  useEffect(() => { for (const src of ahead.split(" ")) if (src) new Image().src = src; }, [ahead]);

  const facts = [explore ? "Exploration pick" : score ? matchLabel(score) : "New to you", meta?.year].filter(Boolean);
  return (
    <section className="hl-stage" aria-label="Swipe deck">
      <div className="hl-media">
        {/* One keyed list: the next card's loaded image stays on screen when it becomes the current one. */}
        {(next ? [next, item] : [item]).map((i) => <DragArt key={i.id} item={i} top={i === item} onRelease={onCommit} />)}
        <div className="hl-scrim" aria-hidden />
      </div>
      <div className="hl-info">
        <h2 style={titleStyle(item.title)}>{item.title}</h2>
        {meta?.summary && <p className="hl-sum">{meta.summary}</p>}
        <p className="hl-facts">{facts.map((f) => <span key={f}>{f}</span>)}</p>
        <div className="hl-scores"><ReviewScoreBar key={item.id} compact item={{ ...item, meta: (item.meta ?? meta ?? undefined) as never }} /></div>
        <div className="hl-btns">
          <button className="hl-round" onClick={() => onCommit("pass")} aria-label="Pass (left arrow)"><Icon d="M5 5l10 10M15 5L5 15" /><span>Pass</span></button>
          <button className="hl-main" onClick={() => onCommit("like")} aria-label="Like (right arrow)"><Icon d="M4 10.5l4 4 8-9" /><span>Like</span></button>
          <button className="hl-round" onClick={() => onCommit("preview")} aria-label="Preview (up arrow)"><Icon d="M7 4.5v11l9-5.5z" /><span>Preview</span></button>
          <button className="hl-undo" onClick={(e) => { onUndo(); e.currentTarget.parentElement?.querySelector<HTMLElement>(".hl-main")?.focus(); }} disabled={!canUndo} aria-label="Undo last swipe"><Icon d="M8 5L4 9l4 4M4 9h8a4 4 0 010 8h-2" /></button>
        </div>
        <div className="hl-nuvio"><NuvioButton key={item.id} item={item} /><StremioButton key={item.id} item={item} /></div>
      </div>
      {picks.length > 1 && (
        <ul className="hl-strip" aria-label="Up next">
          {picks.slice(1, 6).map((p) => (
            <li key={p.item.id}><button onClick={() => onFocus(p.item.id)} aria-label={`Show ${p.item.title}`}><Poster item={p.item} /></button></li>
          ))}
        </ul>
      )}
      {previewing && <Sheet item={item} onClose={onClosePreview} />}
    </section>
  );
}

/** Full-screen title page: trailer or sample, details, and one similar title from each section. */
function Sheet({ item: opened, onClose }: { item: MockItem; onClose: () => void }) {
  const [item] = useState(opened); // rating the title here moves the deck on, but this page stays on it
  const [similar] = useState(() => pillars.flatMap((p) => similarIn(item, p.id, 1, knownItems(p.id))));
  const back = useRef<HTMLButtonElement>(null);
  const meta = useMeta(item.pillar, item.title, true, item.meta as never);
  const pal = useArtPalette(meta ? meta.poster : undefined, true);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null;
    back.current?.focus();
    return () => from?.focus();
  }, []);
  return (
    <div className="hl-sheet" style={pal ? paletteVars(pal) : undefined}>
      <button ref={back} className="hl-back" onClick={onClose}><Icon d="M12.5 4.5 7 10l5.5 5.5" />Back to deck</button>
      <div className="hl-cover"><Art item={item} wide /></div>
      <PreviewPlayer item={item} onClose={onClose} />
      {similar.length > 0 && (
        <section className="hl-similar" aria-labelledby="hl-similar">
          <h3 id="hl-similar">Similar in every section</h3>
          <ul>
            {similar.map((s) => (
              <li key={s.id}>
                <SimilarTrigger item={s} className="block w-full text-left"><Poster item={s} /><span>{s.title}</span><small>{pillars.find((p) => p.id === s.pillar)?.label}</small></SimilarTrigger>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
