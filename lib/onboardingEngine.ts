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

/** Integer 0-100 match. Denominator: your strongest liked tags (top 5 by score). Numerator: the liked weight of the item's tags, so a title sharing most of your strongest tags scores high. Zero only when it shares no liked tag; any overlap shows at least 1. Pure. */
export function matchScore(taste: TasteVector, item: Pick<MockItem, "tags">): number {
  const liked = Object.entries(taste).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const top5 = liked.slice(0, 5).reduce((n, [, v]) => n + v, 0);
  const shared = [...new Set(item.tags)].reduce((n, t) => n + Math.max(0, taste[t] ?? 0), 0);
  if (shared <= 0 || top5 <= 0) return 0;
  return Math.max(1, Math.min(100, Math.round((100 * shared) / top5)));
}

export const STORAGE = { state: "fs-onboarding", taste: "fs-taste" } as const;
