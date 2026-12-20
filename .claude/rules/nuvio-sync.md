---
paths:
  - "lib/sync/**"
  - "app/api/sync/**"
---

# Nuvio sync rules
- Verify the Nuvio API contract and auth model before writing code. It is not in this repo's docs; record findings in SPEC.md.
- Two-way sync = import + export of watch history, library, queues. Conflict rule: latest `updatedAt` wins per item, tombstones for deletes.
- Idempotent operations keyed by external id. Retry with backoff. Sync runs server-side.

## Native sync (Phase 1 blueprint, 2026-12-20)
- Web app: Next.js route handlers only (`app/api/nuvio/**`, `lib/sync/nuvio/**`). No Kotlin, Room or Media3.
- Contract is UNVERIFIED. Docs exist at nuvio.tv/docs ("Server API", REST + RPC) and nuvio.tv/docs/server-discovery (`/.well-known/nuvio`) but their bodies were not readable. RPC names `sync_push_library_items` / `sync_pull_library`, payload fields and headers came from Luke's brief only. Never guess schema: read the docs, record exact shapes in SPEC.md section 13, then code.
- Never collect a Nuvio password. Credentials Nuvio officially issues (token, publishable key, server URL) go in the in-app form only, never chat, logs or client JS.
- Store them AES-256-GCM encrypted in Postgres, key in `NUVIO_TOKEN_KEY` (server env). Browser never receives them.
- Trakt route (PR 19) stays the fallback until native sync is verified live.
- Tests first: header formatting, payload serialisation, delta timestamps, conflict resolution.
