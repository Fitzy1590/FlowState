---
paths:
  - "lib/sync/**"
  - "app/api/nuvio/**"
---

# Nuvio sync rules
- Verify the Nuvio API contract and auth model before writing code. The verified contract is in `docs/spec/nuvio.md`; record new findings there.
- Two-way sync = import + export of watch history, library, queues. Conflict rule: latest `updatedAt` wins per item, tombstones for deletes.
- Idempotent operations keyed by external id. Retry with backoff. Sync runs server-side.

## Native sync (Phase 1 blueprint, 2026-12-20)
- Web app: Next.js route handlers only (`app/api/nuvio/**`, `lib/sync/nuvio/**`). No Kotlin, Room or Media3.
- Contract VERIFIED 2026-12-20 against nuvio.tv/docs/server-api v1.3, see `docs/spec/nuvio.md` (delta cursor model, `content_type` movie|series, ms progress). Brief fields `status`, `tmdb_id`, `percentage`, `completed`, `last_sync_timestamp` do not exist. Re-check docs before coding.
- Never collect a Nuvio password. Credentials Nuvio officially issues (token, publishable key, server URL) go in the in-app form only, never chat, logs or client JS.
- Store them AES-256-GCM encrypted in Postgres, key in `NUVIO_TOKEN_KEY` (server env). Browser never receives them.
- Trakt route (PR 19) stays the fallback until native sync is verified live.
- Tests first: header formatting, payload serialisation, delta timestamps, conflict resolution.
