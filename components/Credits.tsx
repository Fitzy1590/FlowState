"use client";
import { useEffect, useState } from "react";
import type { PillarId } from "@/lib/pillars";
import type { Credits as C } from "@/lib/media/tmdb";
import { rtSearchUrl, spotifySearchUrl, splitMusicTitle } from "@/lib/links";

const LINK = "inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2";
const Ext = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a className={LINK} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);
const Names = ({ names }: { names: string[] }) => <>{names.map((n, i) => <span key={n}>{i > 0 && ", "}<Ext href={rtSearchUrl(n)}>{n}</Ext></span>)}</>;

type SL = { artist: string; album: string | null };
const linkCache = new Map<string, Promise<SL | null>>();
function MusicLinks({ id, title }: { id: string; title: string }) {
  const { artist, album } = splitMusicTitle(id, title);
  const [l, setL] = useState<SL | null>(null);
  useEffect(() => {
    let live = true;
    const k = `${artist}|${album ?? ""}`;
    let p = linkCache.get(k);
    if (!p) {
      p = fetch(`/api/links?${new URLSearchParams(album ? { artist, album } : { artist })}`).then((r) => (r.ok ? (r.json() as Promise<SL>) : null)).catch(() => null);
      linkCache.set(k, p);
    }
    p.then((v) => live && setL(v));
    return () => { live = false; };
  }, [artist, album]);
  return (
    <dl className="mt-2 space-y-1 text-sm">
      <div><dt className="inline text-[var(--muted)]">Artist: </dt><dd className="inline"><Ext href={l?.artist ?? spotifySearchUrl(artist)}>{artist}</Ext></dd></div>
      {album && <div><dt className="inline text-[var(--muted)]">Album: </dt><dd className="inline"><Ext href={l?.album ?? spotifySearchUrl(`${artist} ${album}`)}>{album}</Ext></dd></div>}
    </dl>
  );
}

const cache = new Map<string, Promise<C | null>>();
function load(pillar: PillarId, title: string) {
  const k = `${pillar}:${title}`;
  let p = cache.get(k);
  if (!p) {
    p = fetch(`/api/credits?${new URLSearchParams({ pillar, title })}`).then((r) => (r.ok ? (r.json() as Promise<C>) : null)).catch(() => null);
    cache.set(k, p);
  }
  return p;
}

/** Director/creators and cast (Rotten Tomatoes search links) for movies and shows; artist and album Spotify links for music. */
export default function Credits({ pillar, title, id = "" }: { pillar: PillarId; title: string; id?: string }) {
  const [c, setC] = useState<C | null>(null);
  const on = pillar === "movies" || pillar === "shows";
  useEffect(() => {
    if (!on) return;
    let live = true;
    setC(null);
    load(pillar, title).then((v) => live && setC(v));
    return () => { live = false; };
  }, [on, pillar, title]);
  if (pillar === "music") return <MusicLinks id={id} title={title} />;
  if (!c) return null;
  const lead = pillar === "movies" ? { label: "Director", names: c.directors } : { label: "Created by", names: c.creators };
  if (!lead.names.length && !c.cast.length) return null;
  return (
    <dl className="mt-2 space-y-1 text-sm">
      {lead.names.length > 0 && <div><dt className="inline text-[var(--muted)]">{lead.label}: </dt><dd className="inline"><Names names={lead.names} /></dd></div>}
      {c.cast.length > 0 && <div><dt className="inline text-[var(--muted)]">Starring: </dt><dd className="inline"><Names names={c.cast} /></dd></div>}
    </dl>
  );
}
