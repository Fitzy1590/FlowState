/** Browser keys mirrored to the account. Values are the raw localStorage strings. */
export const SYNC_KEYS = ["fs-taste", "fs-swipes", "fs-shelves", "fs-theme", "fs-items"] as const;
export const CLOUD_TS = "fs-cloud-ts";

export type CloudState = { keys: Record<string, string>; updatedAt: number };

/** Accepts only known keys with string values under a size cap; anything else is dropped. */
export function sanitizeState(input: unknown): CloudState | null {
  if (typeof input !== "object" || input === null) return null;
  const o = input as { keys?: unknown; updatedAt?: unknown };
  if (typeof o.keys !== "object" || o.keys === null || typeof o.updatedAt !== "number" || !Number.isFinite(o.updatedAt)) return null;
  const keys: Record<string, string> = {};
  for (const k of SYNC_KEYS) {
    const v = (o.keys as Record<string, unknown>)[k];
    if (typeof v === "string" && v.length <= 200_000) keys[k] = v;
  }
  return { keys, updatedAt: o.updatedAt };
}

/** Latest updatedAt wins; ties keep the server copy. */
export function pickWinner(local: CloudState, remote: CloudState | null): "push" | "pull" | "same" {
  if (!remote) return "push";
  if (local.updatedAt > remote.updatedAt) return "push";
  if (local.updatedAt < remote.updatedAt) return "pull";
  return "same";
}
