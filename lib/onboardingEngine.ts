import { mockCatalog, type MockItem } from "./mockCatalog";
import { pillars, type PillarId } from "./pillars";

export const SEEDS_PER_PILLAR = 10;
export type Step = "link" | "seed" | "init" | "done";
export type State = { step: Step; pillarIndex: number; picks: Record<PillarId, string[]> };
export type Action =
  | { type: "next" }
  | { type: "back" }
  | { type: "toggle"; pillar: PillarId; id: string }
  | { type: "finish" }
  | { type: "restore"; state: State };

export const emptyPicks = (): Record<PillarId, string[]> =>
  Object.fromEntries(pillars.map((p) => [p.id, [] as string[]])) as Record<PillarId, string[]>;

export const initialState: State = { step: "link", pillarIndex: 0, picks: emptyPicks() };

export function catalogFor(pillar: PillarId): MockItem[] {
  return mockCatalog.filter((i) => i.pillar === pillar);
}

/** A pillar is complete at SEEDS_PER_PILLAR picks, or all items if the catalog is smaller. */
export function required(pillar: PillarId): number {
  return Math.min(SEEDS_PER_PILLAR, catalogFor(pillar).length);
}

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "restore":
      return a.state;
    case "toggle": {
      const cur = s.picks[a.pillar];
      const has = cur.includes(a.id);
      if (!has && cur.length >= SEEDS_PER_PILLAR) return s;
      return { ...s, picks: { ...s.picks, [a.pillar]: has ? cur.filter((x) => x !== a.id) : [...cur, a.id] } };
    }
    case "next": {
      if (s.step === "link") return { ...s, step: "seed", pillarIndex: 0 };
      if (s.step === "seed") {
        const p = pillars[s.pillarIndex].id;
        if (s.picks[p].length < required(p)) return s;
        return s.pillarIndex < pillars.length - 1
          ? { ...s, pillarIndex: s.pillarIndex + 1 }
          : { ...s, step: "init" };
      }
      return s;
    }
    case "back": {
      if (s.step === "seed") return s.pillarIndex > 0 ? { ...s, pillarIndex: s.pillarIndex - 1 } : { ...s, step: "link" };
      if (s.step === "init") return { ...s, step: "seed", pillarIndex: pillars.length - 1 };
      return s;
    }
    case "finish":
      return s.step === "init" ? { ...s, step: "done" } : s;
  }
}

export type TasteVector = Record<string, number>;

/** Tag-frequency vector over all picked items, L2-normalised. Pure. */
export function buildTaste(picks: Record<PillarId, string[]>, extra: MockItem[] = []): TasteVector {
  const byId = new Map([...mockCatalog, ...extra].map((i) => [i.id, i]));
  const v: TasteVector = {};
  for (const ids of Object.values(picks))
    for (const id of ids) for (const t of byId.get(id)?.tags ?? []) v[t] = (v[t] ?? 0) + 1;
  const norm = Math.sqrt(Object.values(v).reduce((n, x) => n + x * x, 0));
  if (norm === 0) return v;
  for (const k of Object.keys(v)) v[k] /= norm;
  return v;
}

/** Profile is "built up" once this many titles have been rated: low matches are then filtered out of the feed. */
export const MATURE_AT = 20;
/** Lowest match a mature profile still recommends. */
export const MATURE_MIN = 35;

/** Integer 0-100 match, how well an item's tags fit your accumulated taste. Pure.
 *  Numerator: the weights of the item's tags (best 5), minus the weight of tags you disliked.
 *  Denominator: the best an item with the same number of tags (at least 3, at most 5) could score on your profile.
 *  So the number does not depend on how many tags a title happens to carry, and a disliked tag pulls it down.
 *  0 when nothing liked is shared or dislikes outweigh likes; any positive fit shows at least 1. */
export function matchScore(taste: TasteVector, item: Pick<MockItem, "tags">): number {
  const tags = [...new Set(item.tags)];
  if (tags.length === 0) return 0;
  const w = tags.map((t) => taste[t] ?? 0);
  const pos = w.filter((x) => x > 0).sort((a, b) => b - a).slice(0, 5).reduce((n, x) => n + x, 0);
  const neg = w.filter((x) => x < 0).reduce((n, x) => n + x, 0);
  const slots = Math.min(5, Math.max(3, tags.length));
  const best = Object.values(taste).filter((v) => v > 0).sort((a, b) => b - a).slice(0, slots).reduce((n, v) => n + v, 0);
  const fit = pos + neg;
  if (pos <= 0 || fit <= 0 || best <= 0) return 0;
  return Math.max(1, Math.min(100, Math.round((100 * fit) / best)));
}

export const STORAGE = { state: "fs-onboarding", taste: "fs-taste" } as const;
