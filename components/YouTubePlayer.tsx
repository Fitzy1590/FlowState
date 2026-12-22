"use client";
import { useEffect, useRef, useState } from "react";

type YTPlayer = {
  getCurrentTime(): number; getDuration(): number; getPlayerState(): number;
  seekTo(s: number, allowSeekAhead: boolean): void; playVideo(): void; pauseVideo(): void; destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer };
declare global { interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void } }

const SKIP_INTRO = 5;
const SEEK = 5;
const DOUBLE_TAP_MS = 280;
const READY_TIMEOUT_MS = 8000;
let apiReady: Promise<YTApi> | null = null;
function loadApi(): Promise<YTApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (apiReady ??= new Promise((res, rej) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT as YTApi); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { apiReady = null; rej(new Error("yt api")); };
    document.head.appendChild(s);
  }));
}

/**
 * Official YouTube IFrame embed with YouTube's controls hidden (controls=0) and our own: tap to pause/play,
 * double-tap left/right half to seek back/forward, progress bar. The embed itself is untouched, so YouTube serves
 * its own ads and branding. The gesture layer leaves the bottom strip free so any ad UI there stays clickable.
 * Desktop (mouse) gets the standard embed with YouTube's full controls instead; touch devices keep ours.
 */
export default function YouTubePlayer({ id, title }: { id: string; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const tap = useRef<{ t: number; timer?: ReturnType<typeof setTimeout> }>({ t: 0 });
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Client-only component (mounted after a fetch), so matchMedia is safe here.
  const [desktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches);

  useEffect(() => {
    if (desktop) return;
    let dead = false;
    setReady(false); setPos(0); setDur(0); setFailed(false);
    // API script blocked (CSP, ad blocker, network) or player never ready: fall back to plain embed.
    const guard = setTimeout(() => { if (!dead && !player.current?.getDuration) setFailed(true); }, READY_TIMEOUT_MS);
    loadApi().then((YT) => {
      if (dead || !host.current) return;
      const el = document.createElement("div");
      host.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, fs: 0 },
        events: {
          onReady: () => { if (!dead) { clearTimeout(guard); setReady(true); } },
          onError: () => !dead && setFailed(true),
          onStateChange: (e: { data: number }) => !dead && setPlaying(e.data === 1 || e.data === 3),
        },
      });
    }).catch(() => !dead && setFailed(true));
    const iv = setInterval(() => {
      const p = player.current;
      if (!p || typeof p.getCurrentTime !== "function") return;
      setPos(p.getCurrentTime()); setDur(p.getDuration());
    }, 500);
    return () => { dead = true; clearTimeout(guard); clearInterval(iv); clearTimeout(tap.current.timer); player.current?.destroy(); player.current = null; };
  }, [id, desktop]);

  const seekBy = (d: number) => {
    const p = player.current; if (!p) return;
    p.seekTo(Math.max(0, p.getCurrentTime() + d), true);
    setFlash(d < 0 ? `-${SEEK}s` : `+${Math.abs(d)}s`);
    setTimeout(() => setFlash(null), 600);
  };
  const toggle = () => { const p = player.current; if (!p) return; (p.getPlayerState() === 1 ? p.pauseVideo() : p.playVideo()); };
  const onTap = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const right = e.clientX - r.left > r.width / 2;
    const now = Date.now();
    if (now - tap.current.t < DOUBLE_TAP_MS) {
      clearTimeout(tap.current.timer); tap.current.t = 0;
      seekBy(right ? SEEK : -SEEK);
    } else {
      tap.current.t = now;
      tap.current.timer = setTimeout(() => { tap.current.t = 0; toggle(); }, DOUBLE_TAP_MS);
    }
  };

  if (desktop || failed) {
    return (
      <div>
        <iframe
          className="aspect-video w-full bg-black" title={title} allowFullScreen
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=${desktop ? 1 : 0}&rel=0&playsinline=1&modestbranding=1&iv_load_policy=3`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin"
        />
        <a href={`https://www.youtube.com/watch?v=${id}`} target="_blank" rel="noopener noreferrer" className="block min-h-11 px-3 py-3 text-sm text-[var(--accent)]">
          Open on YouTube
        </a>
      </div>
    );
  }

  return (
    <div>
      <div className="relative aspect-video w-full bg-black" title={title}>
        <div ref={host} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" />
        <div className="absolute inset-x-0 top-0 bottom-14 touch-manipulation" onPointerUp={onTap} aria-hidden="true" />
        {flash && <div className="font-metric pointer-events-none absolute inset-0 grid place-items-center text-2xl text-white">{flash}</div>}
      </div>
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-3 py-1">
        <button disabled={!ready} onClick={toggle} className="min-h-11 min-w-11 rounded-[var(--radius)] border border-[var(--border)] text-sm disabled:opacity-50" aria-label={playing ? "Pause" : "Play"}>
          {playing ? "Pause" : "Play"}
        </button>
        <input
          type="range" min={0} max={Math.max(1, Math.floor(dur))} value={Math.floor(pos)} disabled={!ready}
          onChange={(e) => { player.current?.seekTo(Number(e.target.value), true); setPos(Number(e.target.value)); }}
          aria-label="Seek" className="min-h-11 flex-1 accent-[var(--accent)]"
        />
        <button disabled={!ready} onClick={() => seekBy(SKIP_INTRO)} className="min-h-11 rounded-[var(--radius)] border border-[var(--border)] px-3 text-sm disabled:opacity-50">
          Skip intro
        </button>
      </div>
      <p className="px-3 py-1 text-xs text-[var(--muted)]">Tap to pause. Double-tap left or right to jump 5s.</p>
    </div>
  );
}
