// Nuvio's real API contract is UNVERIFIED (SPEC open item). Everything here is behind
// `SyncProvider` so a real adapter can replace `createMockProvider` without touching the merge logic.

export type SyncRecord = {
  id: string; // external id, the idempotency key
  kind: "history" | "library" | "queue";
  updatedAt: number;
  deleted?: boolean; // tombstone
};

export interface SyncProvider {
  pull(): Promise<SyncRecord[]>;
  push(records: SyncRecord[]): Promise<void>;
}

const key = (r: SyncRecord) => `${r.kind}:${r.id}`;

/** Latest `updatedAt` wins per (kind,id). Ties keep the local copy. Tombstones win like any record. Pure. */
export function mergeRecords(local: SyncRecord[], remote: SyncRecord[]): SyncRecord[] {
  const out = new Map<string, SyncRecord>();
  for (const r of local) out.set(key(r), r);
  for (const r of remote) {
    const cur = out.get(key(r));
    if (!cur || r.updatedAt > cur.updatedAt) out.set(key(r), r);
  }
  return [...out.values()].sort((a, b) => key(a).localeCompare(key(b)));
}

export type SyncResult = { merged: SyncRecord[]; pushed: number; pulled: number };

/** Two-way sync: pull, merge, push only what the remote lacks or has older. Idempotent. */
export async function sync(local: SyncRecord[], provider: SyncProvider): Promise<SyncResult> {
  const remote = await provider.pull();
  const merged = mergeRecords(local, remote);
  const remoteMap = new Map(remote.map((r) => [key(r), r]));
  const toPush = merged.filter((r) => remoteMap.get(key(r))?.updatedAt !== r.updatedAt);
  if (toPush.length) await provider.push(toPush);
  const localMap = new Map(local.map((r) => [key(r), r]));
  const pulled = merged.filter((r) => localMap.get(key(r))?.updatedAt !== r.updatedAt).length;
  return { merged, pushed: toPush.length, pulled };
}

/** In-memory stand-in for Nuvio. Not persistent. */
export function createMockProvider(seed: SyncRecord[] = []): SyncProvider & { snapshot(): SyncRecord[] } {
  let store = [...seed];
  return {
    async pull() { return store.map((r) => ({ ...r })); },
    async push(records) { store = mergeRecords(store, records); },
    snapshot: () => store,
  };
}
