import { pillars } from "./pillars";
import type { TasteVector } from "./onboardingEngine";

/** Taste is kept per section: keys are "<pillar>:<tag>". A liked movie tag never counts toward Music, Books or Podcasts. */
export const scopeTags = (pillar: string, tags: string[]) => tags.map((t) => `${pillar}:${t}`);

/** Genres that mean the same thing in every section (provider genres are already mapped onto these tags). They carry across sections as a small bump. */
export const SHARED_GENRES = new Set(["scifi", "thriller", "crime", "comedy", "drama", "horror", "fantasy", "romance", "action", "history", "animation", "family", "mind", "classic", "feelgood", "quirky", "dystopia", "cyber", "space", "art"]);
/** How much of your liking in other sections carries over. Well under 1, so a section's own ratings stay the main signal. */
export const CROSS_WEIGHT = 0.3;

/** One section's taste: its own tags (prefix removed) plus CROSS_WEIGHT of what you like in other sections for the shared genres. The bump is positive only and never applied to a genre you have disliked in this section, so your own dislikes always win. A vector with no prefixed keys is returned as is (plain vectors in tests and tools). Pure. */
export function scopeTaste(taste: TasteVector, pillar: string): TasteVector {
  if (!Object.keys(taste).some((k) => k.includes(":"))) return taste;
  const p = `${pillar}:`, out: TasteVector = {}, others: TasteVector = {};
  for (const [k, v] of Object.entries(taste)) {
    if (k.startsWith(p)) out[k.slice(p.length)] = v;
    else { const t = k.slice(k.indexOf(":") + 1); if (SHARED_GENRES.has(t)) others[t] = (others[t] ?? 0) + v; }
  }
  for (const [t, v] of Object.entries(others)) if (v > 0 && (out[t] ?? 0) >= 0) out[t] = (out[t] ?? 0) + CROSS_WEIGHT * v;
  return out;
}

/** One-time upgrade of a shared profile: copies it into every section so nothing is lost; each section then learns only from its own ratings. Pure. */
export function migrateTaste(taste: TasteVector): TasteVector {
  const keys = Object.keys(taste);
  if (keys.length === 0 || keys.some((k) => k.includes(":"))) return taste;
  const out: TasteVector = {};
  for (const p of pillars) for (const [k, v] of Object.entries(taste)) out[`${p.id}:${k}`] = v;
  return out;
}

/** Section an item id belongs to, read from the id when an old rating has no `pillar` saved. */
export function pillarOfId(id: string): string | null {
  if (id.startsWith("itunes-artist-")) return "music";
  return pillars.find((p) => id.startsWith(`${p.id}-`) || id.includes(`-${p.id}-`))?.id ?? null;
}

/** Ratings that belong to one section. */
export const eventsFor = <E extends { itemId: string; pillar?: string }>(events: E[], pillar: string): E[] =>
  events.filter((e) => (e.pillar ?? pillarOfId(e.itemId)) === pillar);
