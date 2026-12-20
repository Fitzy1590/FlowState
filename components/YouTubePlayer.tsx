"use client";
import { useEffect, useRef, useState } from "react";

type YTPlayer = { getCurrentTime(): number; seekTo(s: number, allowSeekAhead: boolean): void; destroy(): void };
type YTApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer };
declare global { interface Window { YT?: YTApi; onYouTubeIframeAPIReady?: () => void } }

const SKIP_SECONDS = 5;
let apiReady: Promise<YTApi> | null = null;
function loadApi(): Promise<YTApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return (apiReady ??= new Promise((res) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); res(window.YT as YTApi); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  }));
}

/** Official YouTube IFrame embed. Full video, YouTube's own ads and controls untouched. Skip jumps ahead a few seconds. */
export default function YouTubePlayer({ id, title }: { id: string; title: string }) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let dead = false;
    setReady(false);
    loadApi().then((YT) => {
      if (dead || !host.current) return;
      const el = document.createElement("div");
      host.current.replaceChildren(el);
      player.current = new YT.Player(el, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
        events: { onReady: () => !dead && setReady(true) },
      });
    });
    return () => { dead = true; player.current?.destroy(); player.current = null; };
  }, [id]);
  return (
    <div>
      <div className="aspect-video w-full bg-black" title={title}><div ref={host} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" /></div>
      <button
        disabled={!ready}
        onClick={() => player.current?.seekTo(player.current.getCurrentTime() + SKIP_SECONDS, true)}
        className="min-h-11 w-full border-b border-[var(--border)] px-4 text-sm disabled:opacity-50"
      >
        Skip intro (+{SKIP_SECONDS}s)
      </button>
    </div>
  );
}
