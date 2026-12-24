import type { MockItem } from "./mockCatalog";

export type Row = { items: MockItem[]; isLive: boolean };

/** Deterministic PRNG so a row keeps its order within one page load but differs between loads. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(xs: T[], seed: number): T[] {
  const r = rng(seed), a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Rows in order. No title appears twice across rows; each row is shuffled. Sample rows split what is left of `pool` evenly. Pure. */
export function mixRows(rows: Row[], pool: MockItem[], seed: number, cap = 16): MockItem[][] {
  const used = new Set<string>();
  return rows.map((row, k) => {
    let src = row.items;
    if (!row.isLive) {
      const rest = rows.slice(k).filter((x) => !x.isLive).length;
      src = shuffle(pool.filter((i) => !used.has(i.id)), seed + k);
      src = src.slice(0, Math.max(1, Math.ceil(src.length / rest)));
    }
    const out = shuffle(src.filter((i) => !used.has(i.id)), seed + 17 * k).slice(0, cap);
    for (const i of out) used.add(i.id);
    return out;
  });
}

/** Keeps titles already on screen in place when a re-rank or a new page arrives. `held` ids stay first, in their old order. */
export function holdOrder<T>(held: string[], list: T[], idOf: (x: T) => string): T[] {
  const byId = new Map(list.map((x) => [idOf(x), x]));
  const kept = held.flatMap((id) => (byId.has(id) ? [byId.get(id)!] : []));
  const used = new Set(kept.map(idOf));
  return [...kept, ...list.filter((x) => !used.has(idOf(x)))];
}
