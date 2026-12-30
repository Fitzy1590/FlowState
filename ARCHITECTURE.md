# Architecture

## How a pick reaches the screen
```mermaid
flowchart LR
  P[TMDB, IGDB, iTunes, Google Books, Spotify, Deezer] --> C["/api/catalog and /api/related"]
  C -->|English-only, popularity and Tomatometer filters| F[lib/useFeed.ts]
  L[Likes and passes in localStorage] --> R[lib/useRelated.ts]
  R --> F
  L --> T[lib/tasteScope.ts]
  F --> K[lib/recommendations/curate.ts]
  T --> K
  K --> S[SwipeDeck, ContactSheet or HouseStage]
  S -->|rating| L
  L <-->|signed in| A["/api/state to Postgres"]
```

## Modules
| Area | Path | Role |
|---|---|---|
| Pages | `app/page.tsx`, `app/[pillar]`, `app/profile`, `app/together` | UI entry points; a "pillar" is a section |
| Deck | `components/SwipeDeck.tsx`, `components/ContactSheet.tsx`, `lib/contactSheet.ts`, `components/HouseStage.tsx` | state and keys; sheet and House Lights views of the same picks. Unsaved sheet marks live in sessionStorage `fs-sheet:<section>` |
| Themes | `lib/themes.ts`, `app/contact-sheet.css`, `app/house-lights.css`, `app/globals.css` | tokens on `<html data-theme>`, layout per theme |
| Feed | `lib/useFeed.ts`, `lib/useCatalog.ts`, `lib/useRelated.ts` | paged live rows, de-duplication, related picks, sample fallback |
| Scoring | `lib/onboardingEngine.ts`, `lib/swipeEngine.ts`, `lib/tasteScope.ts`, `lib/recommendations/` | pure taste and match functions |
| Providers | `lib/media/` | fetching is server only; `language`, `useMeta` and `useScores` also run in the browser |
| Accounts | `lib/server/`, `app/api/auth`, `app/api/state` | scrypt passwords, hashed session ids, Postgres |
| Spotify | `lib/server/spotifyAuth.ts`, `app/api/spotify/` | OAuth with PKCE, encrypted refresh token |
| Nuvio | `lib/sync/nuvio/`, `app/api/nuvio/` | encrypted tokens (`nuvio_links`), add, pull, import |
| Stremio | `lib/sync/stremio/`, `app/api/stremio/` | device link, encrypted key (`stremio_links`), add (`docs/spec/stremio.md`) |

## Boundaries
- Scoring does no I/O, so it is tested with fixed data.
- Components call `/api/*`, never a provider. Provider keys are read only in route handlers and `lib/server/`.
- A theme changes how the deck looks and is handled. Picks, ratings and undo stay in `SwipeDeck.tsx`. A new identity plugs in where `HouseStage` does.

## State
Browser `localStorage` is the working copy. Keys in `SYNC_KEYS` (`lib/cloudState.ts`) mirror to `user_state.state`; a changed server copy is merged per title against the last agreed snapshot (`mergeKeys`), and a write based on an old copy gets 409. `fs-cloud-owner` and `fs-cloud-snap` stay local and stop cross-account or unchanged uploads. Taste changes are announced by the `fs-taste-changed` window event.

Tables, created on first use by `lib/server/db.ts`: `users`, `sessions`, `user_state`, `auth_attempts`, `nuvio_links`, `rt_cache`, `score_cache`. `spotify_links` is created by the Spotify code.

## API contracts
| Route | Method | Result |
|---|---|---|
| `/api/catalog?pillar&section&page` | GET | `{items}` |
| `/api/related?pillar&id&title&by&genre` | GET | `{items}` |
| `/api/meta`, `/api/preview?pillar&title` | GET | `MediaMeta`, `PreviewSource` |
| `/api/scores`, `/api/reviews`, `/api/credits`, `/api/links` | GET | scores, reviews, credits, Spotify links |
| `/api/art?src` | GET | copy of an allow-listed cover, for colour sampling |
| `/api/auth/{register,login,logout,me}` | mixed | session cookie `fs_session` |
| `/api/state` | GET, PUT | `{state:{keys,updatedAt}}`, session required; PUT takes `base` and answers 409 when stale |
| `/api/nuvio/*`, `/api/stremio/*`, `/api/spotify/*` | mixed | session required |

`middleware.ts` returns 403 to cross-origin non-GET requests.

## Caching and limits
- `/api/catalog`: 1 hour per server instance and on Vercel's CDN; an empty result is held 60 seconds and not sent to the CDN.
- Tomatometer verdicts (`rt_cache`) and scores (`score_cache`) persist in Postgres, because MDBList allows 1000 calls a day.
- Rate limits on data routes are per server instance. Login limits are in Postgres and shared by all instances.

## Failure handling
- Upstream failures return empty results; the UI shows sample rows labelled "sample".
- `app/error.tsx` catches render errors. `AppShell` shows a notice while offline. There is no service worker, so a cold start needs a connection.
- Arrow keys rate only while the deck is on screen and no dialog is open.

Known weaknesses are listed in SPEC.md section 8.
