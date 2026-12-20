---
paths:
  - "lib/sync/**"
  - "app/api/sync/**"
---

# Nuvio sync rules
- Verify the Nuvio API contract and auth model before writing code. It is not in this repo's docs; record findings in SPEC.md.
- Two-way sync = import + export of watch history, library, queues. Conflict rule: latest `updatedAt` wins per item, tombstones for deletes.
- Idempotent operations keyed by external id. Retry with backoff. Sync runs server-side.
