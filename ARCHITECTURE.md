# Architecture

## Modules
| Area | Path | Role |
|---|---|---|
| Pages | `app/page.tsx`, `app/[pillar]`, `app/profile`, `app/together` | UI entry points |
| Feed | `lib/useFeed.ts`, `lib/useCatalog.ts` | paged live rows, de-duplication, sample fallback |
| Scoring | `lib/onboardingEngine.ts`, `lib/swipeEngine.ts`, `lib/tasteScope.ts`, `lib/recommendations/` | pure taste and match functions |
| Providers | `lib/media/` | TMDB, IGDB, iTunes, Google Books, Spotify, MDBList; fetching is server only (`language`, `useMeta`, `useScores` also run in the browser) |
| Accounts | `lib/server/`, `app/api/auth`, `app/api/state` | scrypt passwords, hashed sessions, Postgres |
| Nuvio | `lib/sync/nuvio/`, `app/api/nuvio/` | encrypted tokens (`nuvio_links`), add, pull, import |

## State
Browser `localStorage` is the working copy. Keys in `SYNC_KEYS` (`lib/cloudState.ts`) mirror to `user_state.state`; newest `updatedAt` wins. `fs-cloud-owner` and `fs-cloud-snap` stay local and stop cross-account or unchanged uploads. Taste changes are announced by the `fs-taste-changed` window event.

## API contracts
| Route | Method | Result |
|---|---|---|
| `/api/catalog?pillar&section&page` | GET | `{items}` |
| `/api/meta`, `/api/preview?pillar&title` | GET | `MediaMeta`, `PreviewSource` |
| `/api/scores`, `/api/reviews`, `/api/credits` | GET | scores, reviews, credits |
| `/api/auth/{register,login,logout}` | POST | session cookie `fs_session` |
| `/api/state` | GET, PUT | `{state:{keys,updatedAt}}`, session required |
| `/api/nuvio/*`, `/api/spotify/*` | mixed | session required |

`middleware.ts` returns 403 to cross-origin non-GET requests.

## Failure handling
- Upstream failures return empty results; the UI shows sample rows labelled "sample".
- `app/error.tsx` catches render errors. `AppShell` shows a notice while offline. There is no service worker, so a cold start needs a connection.
- Arrow keys rate only while the deck is on screen and no dialog is open.
