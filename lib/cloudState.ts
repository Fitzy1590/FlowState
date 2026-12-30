/** Browser keys mirrored to the account. Values are the raw localStorage strings. */
export const SYNC_KEYS = ["fs-taste", "fs-swipes", "fs-shelves", "fs-theme", "fs-items", "fs-seeds"] as const;
export const CLOUD_TS = "fs-cloud-ts";
/** Account whose data is in this browser, and the last snapshot the server accepted. Neither is uploaded. */
export const CLOUD_OWNER = "fs-cloud-owner";
export const CLOUD_SNAP = "fs-cloud-snap";
export const MAX_VALUE = 2_000_000; // swipe history passes 1M characters at a few thousand ratings
/** Browsers reject keepalive request bodies over 64 KB. */
export const KEEPALIVE_MAX = 60_000;

export type CloudState = { keys: Record<string, string>; updatedAt: number };

/** Accepts only known keys with string values under a size cap; anything else is dropped. */
export function sanitizeState(input: unknown): CloudState | null {
  if (typeof input !== "object" || input === null) return null;
  const o = input as { keys?: unknown; updatedAt?: unknown };
  if (typeof o.keys !== "object" || o.keys === null || typeof o.updatedAt !== "number" || !Number.isFinite(o.updatedAt)) return null;
  const keys: Record<string, string> = {};
  for (const k of SYNC_KEYS) {
    const v = (o.keys as Record<string, unknown>)[k];
    if (typeof v === "string" && v.length <= MAX_VALUE) keys[k] = v;
  }
  return { keys, updatedAt: o.updatedAt };
}

/** True when the browser's data belongs to a different account and must not be uploaded into this one. */
export const otherAccount = (owner: string | null, email: string) => owner !== null && owner !== email;

/** Latest updatedAt wins; ties keep the server copy. */
export function pickWinner(local: CloudState, remote: CloudState | null): "push" | "pull" | "same" {
  if (!remote) return "push";
  if (local.updatedAt > remote.updatedAt) return "push";
  if (local.updatedAt < remote.updatedAt) return "pull";
  return "same";
}

type Keys = CloudState["keys"];
const parse = (v: string | undefined): unknown => { try { return v === undefined ? undefined : JSON.parse(v); } catch { return undefined; } };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
type Dict = Record<string, unknown>;

/** Entry by entry: whatever changed here since `base` wins (including a removal), everything else follows the server. */
function merge3(base: Dict, local: Dict, remote: Dict, both?: (b: unknown, l: unknown, r: unknown) => unknown): Dict {
  const out: Dict = {};
  for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    const b = base[k], l = local[k], r = remote[k];
    const v = same(l, b) ? r : same(r, b) || !both ? l : both(b, l, r);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
const byId = (v: unknown, id: string): Dict => Object.fromEntries((Array.isArray(v) ? (v as Dict[]) : []).map((x) => [String(x[id]), x]));
// Taste weights are running sums, so both devices' changes are added.
const addDeltas = (b: unknown, l: unknown, r: unknown) => (typeof l === "number" && typeof r === "number" ? r + l - (typeof b === "number" ? b : 0) : (l ?? r));

/**
 * Combines two devices' edits. `base` is the last snapshot both agreed on (empty on a first sign-in).
 * Ratings, shelves, seeds and cached titles merge per title; the theme takes this device's change.
 */
export function mergeKeys(base: Keys, local: Keys, remote: Keys): Keys {
  const out: Keys = {};
  for (const k of SYNC_KEYS) {
    const [b, l, r] = [base[k], local[k], remote[k]];
    const value = l === b ? r : r === b || r === undefined ? l : l === undefined ? r : mergeValue(k, b, l, r);
    if (value !== undefined) out[k] = value;
  }
  return out;
}

function mergeValue(k: string, base: string | undefined, local: string, remote: string): string {
  const [b, l, r] = [parse(base), parse(local), parse(remote)];
  if (!l || !r || typeof l !== "object" || typeof r !== "object") return local;
  if (k === "fs-swipes" || k === "fs-seeds") {
    const id = k === "fs-swipes" ? "itemId" : "id";
    const list = Object.values(merge3(byId(b, id), byId(l, id), byId(r, id))) as { ts?: number }[];
    return JSON.stringify(list.sort((x, y) => (x.ts ?? 0) - (y.ts ?? 0)));
  }
  // With no common ancestor two profiles cannot be added safely (they may share ratings), so this device's value wins per tag.
  return JSON.stringify(merge3((b ?? {}) as Dict, l as Dict, r as Dict, k === "fs-taste" && b ? addDeltas : undefined));
}

const sorted = (v: unknown): unknown => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v);
/** True when something a person did differs. Cached titles (fs-items) and JSON key order do not count. */
export const needsReload = (a: Keys, b: Keys) => SYNC_KEYS.some((k) => k !== "fs-items" && !same(sorted(parse(a[k]) ?? a[k]), sorted(parse(b[k]) ?? b[k])));
