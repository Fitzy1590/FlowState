# Architecture

## Native Nuvio sync (blueprint, unbuilt; contract verified 2026-12-20, auth model open, see SPEC.md section 13)
Browser -> `/api/nuvio/*` (session cookie) -> `lib/sync/nuvio/` -> Nuvio server.

| Piece | Path | Role |
|---|---|---|
| Credential vault | `lib/sync/nuvio/vault.ts` | AES-256-GCM encrypt/decrypt of token, key, URL; table `nuvio_links(user_id, enc, iv, tag, updated_at, last_pull)` |
| RPC client | `lib/sync/nuvio/client.ts` | fetch wrapper, header injection, timeout, backoff, 401 -> "token expired" |
| Push | `app/api/nuvio/add/route.ts` | one-click add, idempotent by tmdb/imdb id |
| Delta pull | `app/api/nuvio/pull/route.ts` | uses `last_pull`, merges via existing `lib/sync/nuvioSync.ts` rules |
| Connect | `app/api/nuvio/connect/route.ts` | validates, stores, "Test connection" |
| UI | `components/NuvioSheet.tsx`, `NuvioButton.tsx` | settings sheet, add button on movie/show cards and drawer |
| Deep link | `lib/nuvioLink.ts` | `nuvio://` builder; button hidden on desktop |

Merge: strictly newer `updated_at` wins per item; tombstones for deletes. Tests: header format, payload serialisation, delta, conflict.
