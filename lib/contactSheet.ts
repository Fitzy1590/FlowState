/** Contact Sheet deck: which titles sit on the sheet and what a tap does. Pure. */
export type Mark = "like" | "pass";

/** One tap circles a title, a second crosses it out, a third clears it. */
export const nextMark = (m: Mark | undefined): Mark | undefined => (!m ? "like" : m === "like" ? "pass" : undefined);

/** Keeps every title in its slot while it is still unrated. A slot whose title has gone gets the next unused one, so new pages never reshuffle the sheet. */
export function fillSheet(prev: string[], available: string[], size: number): string[] {
  const open = new Set(available);
  const kept = prev.slice(0, size).map((id) => (open.delete(id) ? id : null));
  const spare = available.filter((id) => open.has(id));
  let n = 0;
  const out = kept.map((id) => id ?? spare[n++]);
  while (out.length < size && n < spare.length) out.push(spare[n++]);
  return out.filter((id): id is string => !!id);
}
