"use client";
import { useEffect, useState } from "react";

const KEY = "fs-fullscreen"; // "off" disables; anything else, including unset, is on.
const isOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };

/** Chrome only allows full screen after a tap, so a phone tab enters it on the first one. Installed apps use the manifest. */
export function FullScreenOnTap() {
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches || matchMedia("(display-mode: fullscreen)").matches) return;
    const enter = () => {
      document.removeEventListener("click", enter, true); // once per load, so leaving full screen sticks
      if (isOn() && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
    };
    document.addEventListener("click", enter, true);
    return () => document.removeEventListener("click", enter, true);
  }, []);
  return null;
}

export function FullScreenSetting() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(isOn()), []);
  return (
    <label className="mt-6 flex min-h-11 items-center gap-3 text-sm">
      <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" checked={on} onChange={(e) => {
        setOn(e.target.checked);
        try { localStorage.setItem(KEY, e.target.checked ? "on" : "off"); } catch {}
        if (!e.target.checked && document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else if (e.target.checked && matchMedia("(pointer: coarse)").matches) document.documentElement.requestFullscreen?.().catch(() => {});
      }} />
      Open full screen on phones
    </label>
  );
}
