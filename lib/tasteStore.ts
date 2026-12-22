import { STORAGE, type TasteVector } from "./onboardingEngine";
import { migrateTaste } from "./tasteScope";

/** Client only. Reads the saved profile and upgrades an old shared one to per-section once. */
export function readTaste(): TasteVector | null {
  try {
    const raw = localStorage.getItem(STORAGE.taste);
    if (!raw) return null;
    const t = JSON.parse(raw) as TasteVector;
    const m = migrateTaste(t);
    if (m !== t) localStorage.setItem(STORAGE.taste, JSON.stringify(m));
    return m;
  } catch { return null; }
}
