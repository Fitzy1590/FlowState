# Stremio account connect

Read before touching `lib/sync/stremio/**` or `app/api/stremio/**`. Source: `Stremio/stremio-core` (development branch: `types/api/request.rs`, `types/library/library_item.rs`, `models/link.rs`), read 2026-12-28. Stremio publishes this as client code, not as a third-party API, so it can change without notice.

- Device link, no password: `GET https://link.stremio.com/api/v2/create?type=Create` returns `{result:{code,link,qrcode}}`. The user approves at `link`. `GET .../v2/read?type=Read&code=X` then returns `{result:{authKey}}`; before approval it returns `{error:{code:101}}`.
- Library: `POST https://api.strem.io/api/datastoreGet` `{authKey,collection:"libraryItem",ids,all:false}` and `datastorePut` `{authKey,collection,changes:[LibraryItem]}`. Errors are `{error:{code,message}}` with HTTP 200; code 1 is a dead session.
- `LibraryItem`: `_id` (IMDb id), `name`, `type` (`movie` | `series`), `poster`, `posterShape`, `removed`, `temp`, `_ctime`, `_mtime`, `state`. A put replaces the item, so FlowState reads first and never overwrites watch state.
- Storage: table `stremio_links`, `authKey` sealed with the Nuvio vault (`NUVIO_TOKEN_KEY`). Disconnect deletes FlowState's copy and does not call Stremio `logout`, because it is unverified whether that also signs out the user's own devices.

Verified 2026-12-28: `create` answers live, and `datastorePut` rejects a bad key. NOT verified: a full approve, read and add with a real account.
