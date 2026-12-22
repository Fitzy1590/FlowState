import type { MockItem } from "../mockCatalog";
import { scopeTaste } from "../tasteScope";
import { matchScore, type TasteVector } from "../onboardingEngine";

export const CARD_MIN = 5;
export const CARD_MAX = 10;

/** Cosine overlap of two taste vectors as an integer 0-100. Pure. */
export function tasteOverlap(a: TasteVector, b: TasteVector): number {
  let dot = 0, na = 0, nb = 0;
  for (const k of Object.keys(a)) { na += a[k] ** 2; dot += a[k] * (b[k] ?? 0); }
  for (const v of Object.values(b)) nb += v ** 2;
  return na === 0 || nb === 0 ? 0 : Math.round((100 * dot) / Math.sqrt(na * nb));
}

export type VotingCard = { items: MockItem[]; scores: Record<string, [number, number]> };

/** Top `size` (clamped 5-10) items both people would like: rank by the weaker score, then the mean. */
export function buildVotingCard(items: MockItem[], a: TasteVector, b: TasteVector, size = 7): VotingCard {
  const n = Math.max(CARD_MIN, Math.min(CARD_MAX, size));
  const p = items[0]?.pillar ?? "", sa = scopeTaste(a, p), sb = scopeTaste(b, p); // each section is scored on its own taste
  const scored = items.map((i) => ({ i, s: [matchScore(sa, i), matchScore(sb, i)] as [number, number] }));
  scored.sort((x, y) => Math.min(...y.s) - Math.min(...x.s) || y.s[0] + y.s[1] - (x.s[0] + x.s[1]) || x.i.id.localeCompare(y.i.id));
  const top = scored.slice(0, n);
  return { items: top.map((x) => x.i), scores: Object.fromEntries(top.map((x) => [x.i.id, x.s])) };
}

export type Votes = Record<string, Record<string, boolean>>; // voter -> itemId -> yes/no

/** Items by yes-count desc (ties by card order). Items nobody voted yes on are dropped. */
export function tally(card: VotingCard, votes: Votes): { item: MockItem; yes: number }[] {
  return card.items
    .map((item, idx) => ({ item, idx, yes: Object.values(votes).filter((v) => v[item.id]).length }))
    .filter((x) => x.yes > 0)
    .sort((x, y) => y.yes - x.yes || x.idx - y.idx)
    .map(({ item, yes }) => ({ item, yes }));
}

export const DEFAULT_TTL_MS = 7 * 24 * 3600 * 1000;
type Payload = { ids: string[]; exp: number };

/** Opaque share token: item ids and expiry only. No names, accounts or tokens. */
export function encodeShare(ids: string[], now = Date.now(), ttl = DEFAULT_TTL_MS): string {
  const p: Payload = { ids, exp: now + ttl };
  return btoa(JSON.stringify(p)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShare(token: string, now = Date.now()): string[] | null {
  try {
    const p = JSON.parse(atob(token.replace(/-/g, "+").replace(/_/g, "/"))) as Payload;
    if (!Array.isArray(p.ids) || typeof p.exp !== "number" || p.exp < now) return null;
    return p.ids.filter((x) => typeof x === "string");
  } catch { return null; }
}
