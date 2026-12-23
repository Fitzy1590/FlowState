---
paths:
  - "lib/cloudState.ts"
  - "components/AccountPanel.tsx"
  - "lib/reactions.ts"
  - "lib/useFeed.ts"
  - "lib/useCatalog.ts"
---

# Browser state and sync rules
- Only `SYNC_KEYS` are uploaded. Never upload an unchanged snapshot or another account's data.
- Move `fs-cloud-ts` only after the server accepts a write.
- Never cache a failed fetch for the rest of the visit.
