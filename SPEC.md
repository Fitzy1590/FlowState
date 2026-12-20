# FlowState SPEC (Phase 1)

Status: draft. Items marked OPEN need verification before Phase 2 code.

## 1. Goal
Unified discovery and companion app across 6 pillars with taste-based 0-100 match scores.

## 2. Stack
Next.js 15 App Router, TypeScript strict, Tailwind, Framer Motion, Vercel (edge for read-only routes, node runtime for OAuth/sync).

## 3. Onboarding (`components/OnboardingWizard.tsx`, `lib/onboardingEngine.ts`)
Steps: link accounts (Trakt, Nuvio; Spotify/YouTube optional), pick 10 per pillar, compute taste matrix, redirect. Trigger: first run or empty taste profile.
Acceptance: resumes after reload; skippable linking; 60 seeds produce non-empty scores for all pillars.

## 4. Pillars and shelves
Movies/Shows: watchlist, watched, pass. Music: liked, queue, pass. Games: Already Played / Want to Play / Won't Play. Books: Already Read / Want to Read / Won't Read. Audiobooks: Already Listened / Want to Listen / Won't Listen.

## 5. Data sources
| Pillar | Sources | Notes |
|---|---|---|
| Movies/TV | TMDB, Trakt | OPEN: confirm TMDB terms and Trakt OAuth scopes |
| Music | Spotify Web API, YouTube Music | OPEN: YouTube Music has no official public API |
| Games | IGDB, RAWG, OpenCritic | OPEN: OpenCritic API access/terms |
| Books | Google Books, Hardcover, Goodreads | OPEN: Goodreads API is closed to new keys; link-out only |
| Audiobooks | Audible, Audiobooks.com, Storytel | OPEN: no known open public APIs; may be link-out only |
| Sync | Nuvio | OPEN: API contract unknown |

## 5a. Posters and summaries
Movies and shows: TMDB via server route `/api/meta` (`lib/media/tmdb.ts`), Bearer read-access token in `TMDB_READ_TOKEN` (server only). Image base URL and sizes come from `/configuration` with a safe fallback. Lookups are cached in memory (24h hits, 10m misses) and de-duplicated; no key or any failure returns "none" and the UI shows a typographic placeholder. Music and audiobooks: Spotify (client credentials, `SPOTIFY_CLIENT_ID`/`SPOTIFY_CLIENT_SECRET`, market AU; audiobooks only in US/UK/CA/IE/NZ/AU; albums have no description) when keyed, else Apple iTunes Search API (no key, ~20 calls/min, artwork on mzstatic.com only). Books: Google Books volumes API (optional `GOOGLE_BOOKS_KEY`; docs say public requests should carry a key). Games: IGDB first (Twitch client credentials `IGDB_CLIENT_ID`/`IGDB_CLIENT_SECRET`, 4 req/s, non-commercial) then RAWG (`RAWG_API_KEY`; free tier non-commercial, RAWG backlink shown in the drawer). IGDB confirmed live 2026-12-20 (`/api/meta?pillar=games&title=Hades` returned source igdb with cover, summary, year, rating). OPEN: iTunes `releaseDate`/`description` and RAWG response field names are not confirmed by docs I could read and the sandbox cannot reach these hosts; verify with live calls. OPEN: Audible has no public API (link-out only). IGDB, Hardcover, Steam not used.
Attribution: TMDB notice shown in the sidebar. OPEN: TMDB requires its approved logo in an About/Credits area, and commercial use needs a licence from TMDB.

## 5b. Live catalogue
Movies and shows: TMDB trending (week), popular and top-rated lists via `/api/catalog` (`lib/media/catalog.ts`); games: IGDB trending (released in the last year, by rating count), popular, best. TMDB and IGDB genres map to the shared tag vocabulary so match scores, shelves and the swipe deck work unchanged. Live items carry art and summary, are cached 1h server-side and remembered in `fs-items` (synced) so shelves can name them. Without a key, or if the source fails, rows fall back to the labelled sample catalogue. Stream quality is hidden on live rows. OPEN: TMDB list result fields (`genre_ids`) and IGDB `where`/`sort` semantics are assumed from partial docs; verify live. Music (Apple RSS chart + iTunes searches), books (Google Books subject searches) and audiobooks (iTunes audiobook searches) now have live rows, built in `lib/media/musicCatalog.ts` and `bookCatalog.ts`; OPEN: field names and the RSS path are unverified live.

## 6. Recommendation engine
Taste vector per user; item vector from genre/theme/mood tags; match = round(100 * clamp(cosine, 0, 1)) initially. Cross-media matrix (6x6) via shared tag taxonomy. Drawer with 6 tabs on any title. Carousels per section: Trending, Popular, Best.

## 7. Review badges
Movies/TV: Rotten Tomatoes, IMDb, Letterboxd. Games: OpenCritic, Metacritic, Steam. Books: Goodreads, StoryGraph. Audiobooks: Audible story + narrator, Audiobooks.com.
DECIDED: numeric scores from open APIs (Google Books, Hardcover, Open Library) cached server-side; closed sources (Goodreads, Audible, StoryGraph, Letterboxd etc.) are link-out badges only. No scraping.

## 8. Swipe deck, previews, Watch Together, stream badges
Swipe: right like/queue, left pass, up 30s preview, spring physics. Previews: provider-supplied 30s only. Watch Together: 5-10 title voting card from taste overlap, share-link relay. Stream badges: In Cinema, 4K UHD, 1080p HD, 720p (OPEN: source of quality data, likely via Nuvio).

## 9. Themes (14)
Named: Art Deco, Space Age, Solarpunk, Her OS1, Isotype, Bento Grid, Dark Industrial, Tokyo Midnight Cyber. Remaining 6 (decided): Brutalist Paper, Vaporwave Dusk, Swiss Editorial, Retro CRT Terminal, Nordic Minimal, Neo-Memphis. Design pipeline: taste -> unslop -> impeccable. Each theme also carries a style block (type stacks, heading case/tracking/weight, border width, shadow, nav side/top) in `lib/themes.ts`; fonts are system stacks until webfonts are self-hosted.

## 10. Persistence
DECIDED: Vercel Postgres/KV with own auth (sessions in httpOnly cookies). Schema design is a Phase 2 item.
BUILT (untested against the live database): `lib/server/db.ts` (pg Pool on `DATABASE_URL_POOLED`, tables created lazily), `lib/server/auth.ts` (scrypt, hashed session ids, httpOnly cookie, 30 days), `/api/auth/{register,login,logout,me}`, `/api/state` (whole-blob mirror of `fs-taste`, `fs-swipes`, `fs-shelves`, `fs-theme`, latest `updatedAt` wins), `components/AccountPanel.tsx`. Login rate limiting built (8 failures per 15 min per address+email, 30 per address; 5 sign-ups per hour per address; counts in Postgres `auth_attempts`). OPEN: email verification, password reset, per-item merge. Original plan: a `Store` interface (`getProfile`, `putProfile`, `getShelves`, `putShelves`, `getSync`, `putSync`) with two implementations: browser `localStorage` (today) and a server store behind `/api/state`. Auth: email + password hashed with scrypt, opaque random session id in an httpOnly, Secure, SameSite=Lax cookie, sessions in KV with expiry. Tables: users(id, email, pw_hash, created_at), profiles(user_id, taste jsonb, updated_at), shelves(user_id, pillar, shelf, item_id, updated_at, deleted), sessions(id, user_id, exp). Merge rule for sync is the existing latest-`updatedAt`-wins with tombstones. OPEN: which Vercel storage product (Marketplace Postgres or KV) the account offers; needs Luke to add it in the Vercel dashboard (Storage tab) so env vars appear in the project.

## 11. Security
Secrets server-side only; `.env*` denied to the agent; OAuth tokens in httpOnly cookies or server store.

## 12. Phase 2 order
DECIDED first: themes + app shell. Then onboarding + Trakt -> rec engine + carousels -> swipe deck -> cross-media drawer -> hubs -> Nuvio sync -> Watch Together.

## 13. Native Nuvio sync (Phase 1 blueprint, nothing built)
Goal: "+ Add to Nuvio" on movies and shows, two-way watch state and progress, delta pull, `nuvio://` deep links. Server-side only (Next.js route handlers, node runtime).
Sources checked 2026-12-20: nuvio.tv/docs "Server API" (page description: REST and RPC endpoints for accounts, profiles, addons, library, watch progress, collections) and nuvio.tv/docs/server-discovery (`/.well-known/nuvio` connects Nuvio to a self-hosted server). Page bodies were not readable here (JS-rendered; sandbox blocks nuvio.tv). Third-party repos exist that use the API but could not be read.
UNVERIFIED, from Luke's brief only: `POST /rest/v1/rpc/sync_push_library_items`, `POST /rest/v1/rpc/sync_pull_library` (`last_sync_timestamp`), headers `Authorization: Bearer`, `apikey`, `Prefer: return=representation`; item fields `id, tmdb_id, imdb_id, title, media_type, poster_path, status, added_at`; progress `position_ms, duration_ms, percentage, completed`; deep links `nuvio://movie/{IMDB_ID}`, `nuvio://show/{IMDB_ID}`. Also unknown: how a user officially obtains the token and publishable key, token lifetime and refresh, rate limits, and terms for third-party use.
OPEN (Luke): open nuvio.tv/docs and the discovery page on his phone, and tell us the official way to get an access token. Until then no network code is written.
Design: token, publishable key and server URL entered once in a settings sheet (never a Nuvio password); server encrypts at rest (AES-256-GCM, `NUVIO_TOKEN_KEY`). Add button writes a local shelf item first, then pushes; optimistic "In Nuvio" state, rollback on error. Delta pull on app open and every few minutes while open (no background workers on Vercel Hobby): updates shelves, resume position and watched state. Conflict: strictly newer `updated_at` wins per item; deletes are tombstones. Progress from FlowState's own trailer player does not apply (no playback there), so progress is pull-mostly; push only for items the user marks watched.
Fallback: PR 19 Trakt watchlist route.
