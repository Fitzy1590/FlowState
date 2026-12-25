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
Rotten Tomatoes then Metacritic lead wherever a source exists. Movies/TV/Anime/Documentaries: RT and Metacritic (MDBList, OMDb fills gaps), IMDb, Letterboxd. Games: Metacritic (Steam store search, PC titles, undocumented endpoint), OpenCritic, Steam. Music: Metacritic link-out. Scores are saved 7 days in Postgres `score_cache`. Books: Goodreads, StoryGraph. Audiobooks: Audible story + narrator, Audiobooks.com.
DECIDED: numeric scores from open APIs (Google Books, Hardcover, Open Library) cached server-side; closed sources (Goodreads, Audible, StoryGraph, Letterboxd etc.) are link-out badges only. No scraping.

## 8. Swipe deck, previews, Watch Together, stream badges
Swipe: right like/queue, left pass, up 30s preview, spring physics. Previews: provider-supplied 30s only. Watch Together: 5-10 title voting card from taste overlap, share-link relay. Stream badges: In Cinema, 4K UHD, 1080p HD, 720p (OPEN: source of quality data, likely via Nuvio).

## 9. Themes (7: the 6 confirmed by Luke from `flowstate/mockups/full-themes-6.png`, plus House Lights)
Editorial Cream, Cyber Teal, Tactical HUD, Swiss Grid, Ink and Gold, Soft Bento, House Lights (default, section 9a). Each is a full theme in `lib/themes.ts`: tokens, its own self-hosted typefaces (no system fonts: Fraunces + Instrument Sans, Chakra Petch + Sora + Martian Mono, Martian Mono + IBM Plex Sans, Schibsted Grotesk + Hanken Grotesk, Cormorant Garamond + Jost, Bricolage Grotesque + Figtree, via `@fontsource` packages imported in `app/layout.tsx`), nav placement, and a scoped CSS block for header, `PillarHero` layout, carousel titles and cards. The 14 earlier colour-variant themes were removed; a stored id that no longer exists falls back to the default. ASSUMPTION: the "confirmed themes" are these six mocks. Design pipeline: taste -> unslop -> impeccable.

## 9a. Visual identity vote (2026-12-24, DECIDED)
Luke asked for one signature identity. Five concepts are mocked in `VOTING_CARD.html`, listed in `.claude/VOTING_CARD.md`: Signal, The Good Shelf, Tonight's Listings, House Lights, Interchange. 
- [x] Choice: House Lights, built as a selectable theme beside the six (Luke, 2026-12-24: "Build a premium house lights themed style option"). Default for anyone with no saved theme (Luke, 2026-12-24: "Merge and make it the default").
- BUILT: `components/HouseStage.tsx` (full-screen swipe deck, title page, up-next strip on desktop), `app/house-lights.css` (everything scoped to the theme), full-screen menu behind one button. Syne, Inter, JetBrains Mono.
- BUILT: colours come from the current title's artwork. `/api/art` proxies allow-listed artwork hosts so the browser can read pixels; `lib/artPalette.ts` fixes lightness in OKLCH so any artwork gives readable text (`tests/artPalette.test.ts`). No artwork: warm neutral fallback.
- Poster stability: the deck keeps the current and next 5 titles in place (Recommended row keeps its order) when new pages or ratings arrive, so a new rating reorders only titles after them. Next card keeps its loaded image; full-size art for the following 3 is preloaded; a small poster shows while the large one loads. Checked with mocked data on a phone viewport, not live.
- BUILT: TMDB titles carry `backdrop` (w1280) for the wide desktop stage. Music, games and books have none, so their cover stands whole at the right.
- Scope: web only. This repo has no Windows, Android or Android TV code, so those parts of the directive do not apply.
- Baseline problems to fix whichever wins: on phones about 300px of logo, menu, theme picker and Nuvio panel sits above the first title; the top match and the swipe card compete; missing scores take a large empty panel.
- DECIDED: the six themes stay as options.
- OPEN: Tonight's Listings needs running times, which no list endpoint returns today.

## 10. Persistence
DECIDED: Vercel Postgres/KV with own auth (sessions in httpOnly cookies). Schema design is a Phase 2 item.
BUILT (untested against the live database): `lib/server/db.ts` (pg Pool on `DATABASE_URL_POOLED`, tables created lazily), `lib/server/auth.ts` (scrypt, hashed session ids, httpOnly cookie, 30 days), `/api/auth/{register,login,logout,me}`, `/api/state` (whole-blob mirror of `fs-taste`, `fs-swipes`, `fs-shelves`, `fs-theme`, latest `updatedAt` wins), `components/AccountPanel.tsx`. Login rate limiting built (8 failures per 15 min per address+email, 30 per address; 5 sign-ups per hour per address; counts in Postgres `auth_attempts`). OPEN: email verification, password reset, per-item merge. Original plan: a `Store` interface (`getProfile`, `putProfile`, `getShelves`, `putShelves`, `getSync`, `putSync`) with two implementations: browser `localStorage` (today) and a server store behind `/api/state`. Auth: email + password hashed with scrypt, opaque random session id in an httpOnly, Secure, SameSite=Lax cookie, sessions in KV with expiry. Tables: users(id, email, pw_hash, created_at), profiles(user_id, taste jsonb, updated_at), shelves(user_id, pillar, shelf, item_id, updated_at, deleted), sessions(id, user_id, exp). Merge rule for sync is the existing latest-`updatedAt`-wins with tombstones. OPEN: which Vercel storage product (Marketplace Postgres or KV) the account offers; needs Luke to add it in the Vercel dashboard (Storage tab) so env vars appear in the project.

## 11. Security
Secrets server-side only; `.env*` denied to the agent; OAuth tokens in httpOnly cookies or server store.

## 12. Phase 2 order
DECIDED first: themes + app shell. Then onboarding + Trakt -> rec engine + carousels -> swipe deck -> cross-media drawer -> hubs -> Nuvio sync -> Watch Together.

## 13. Native Nuvio sync (Phase 2 built, option A: pasted session; untested live)
Goal: "+ Add to Nuvio" on movies and shows, two-way watch state and progress, delta pull, `nuvio://` deep links. Server-side only (Next.js route handlers, node runtime).
Sources read 2026-12-20 via headless browser: nuvio.tv/docs/server-api (v1.3, updated Aug 20 2026), /docs/server-discovery, /docs/deep-links. Docs live at nuvio.tv/docs. Re-check before coding: this may be outdated.
VERIFIED contract (Server API v1.3, base `https://api.nuvio.tv`; REST `/rest/v1/`, auth `/auth/v1/`):
- Headers: `Authorization: Bearer <access_token>`, `apikey: <publishable_key>`, `Content-Type: application/json`. `Prefer: return=representation` is NOT documented; writes return 204 with no body.
- Publishable key is published in the docs for public clients (`sb_publishable_...`, see docs "Publishable key"). Not a secret. Self-hosted servers publish theirs at `/.well-known/nuvio`.
- Token: no API key, OAuth or token page exists. Only `POST /auth/v1/token?grant_type=password` with `{email,password}` returns `access_token` (`expires_in` 3600), `refresh_token`. `POST /auth/v1/token?grant_type=refresh_token` with `{refresh_token}` renews both. Refresh token lifetime/rotation: UNVERIFIED.
- Profiles: `profile_id` is an integer 1..6 on every call (default 1). `sync_pull_profiles` lists them.
- Library item: `content_id` (string like `tmdb:550`, IMDb `tt...` accepted by deep links only), `content_type` (`movie` | `series`, NOT `show`), `name`, `poster`, `poster_shape` (POSTER|LANDSCAPE|SQUARE), `background`, `description`, `release_info`, `imdb_rating`, `genres[]`, `addon_base_url`, `added_at` (epoch ms). There is NO `status`/`plan_to_watch`, `tmdb_id`, `imdb_id` or `media_type` field: library = bookmark list only.
- Add: `POST /rest/v1/rpc/sync_push_library_items` `{p_profile_id, p_origin_client_id, p_items[]}` (max 500/request), 204. Remove: `sync_delete_library_items` `{p_profile_id, p_origin_client_id, p_keys:[{content_id,content_type}]}`. Do NOT use legacy `sync_push_library` (full replace, deletes omitted items).
- Library pull: bootstrap = `sync_get_library_delta_cursor` -> `sync_pull_library` pages (`p_limit` 500, `p_offset`, until short page) -> `sync_pull_library_delta` `{p_profile_id,p_since_event_id,p_limit<=1000}`. Events: `event_id`, `operation` (upsert|delete), item fields. Apply ascending, store max `event_id`. There is NO `last_sync_timestamp` and no `updated_at`; conflicts resolve by event order, not timestamps.
- Watch progress: push `sync_push_watch_progress` `{p_profile_id, p_entries:[{content_id,content_type,video_id,season?,episode?,position,duration,last_watched}]}` (ms; non-destructive merge; 204). Pull: `sync_pull_watch_progress` `{p_profile_id,p_since_last_watched?,p_limit}` or `sync_pull_watch_progress_delta` / `sync_get_watch_progress_delta_cursor` (same event model). Key `{content_id}` for movies, `{content_id}_s{S}e{E}` for episodes (server computes). No `percentage` or `completed` field: server marks watched itself when `duration>=60000` and `position>=90%`.
- Watch history: `sync_push_watched_items` `{p_profile_id,p_items:[{content_id,content_type,title?,season?,episode?,watched_at}]}`; delta pull exists. Delete: `sync_delete_watched_items`.
- Errors: 400/401/403 (RLS)/404/409/422/429; body `{code,message,details,hint}`. Rate guidance: at most 100 req/s per user, batch via RPC. Supabase-compatible (`@supabase/supabase-js` works against base URL).
- Deep links (docs/deep-links): `nuvio://movie/{id}`, `nuvio://series/{id}` (`show`, `shows`, `tv` accepted), `nuvio://imdb/{type}/{tt..}`, `nuvio://tmdb/{type}/{id}`; open the details page only, no playback. Percent-encode ids. Mobile and TV only.
Still UNVERIFIED: terms for third-party use of the hosted service (docs say the license grants no rights to hosted-service access; "separate terms may apply"), refresh-token lifetime, whether `content_id` must be `tmdb:` for non-TMDB titles, any server-side rate limits below the guideline.
Brief vs docs: brief's `sync_pull_library(last_sync_timestamp)`, `status`, `tmdb_id`, `percentage`, `completed`, `updated_at` do not exist; replaced by the delta-cursor model above.
DECIDED (Luke, 2026-12-20): option A, paste session in app. BUILT: `lib/sync/nuvio/{contract,vault,client}.ts`, `app/api/nuvio/{connect,add,pull}`, `NuvioPanel`, `NuvioButton`, table `nuvio_links`. Needs env `NUVIO_TOKEN_KEY` (32 bytes, 64 hex chars) in Vercel. Risks shown in UI: unofficial, Nuvio terms may forbid it, session may expire (refresh-token lifetime UNVERIFIED; rotated tokens are re-saved on refresh, a race between two parallel refreshes could invalidate the link: reconnect). Pull returns changed ids but does not yet merge into FlowState shelves. Progress push not built (FlowState has no playback). Trakt (PR 19) remains fallback. Earlier open options for reference: auth model decision. Nuvio offers only email+password sign-in, so a token cannot be issued without his password. Rule stays: never collect it. Options: (A) Luke pastes access+refresh token from his own signed-in session into the FlowState form (not chat); the website keeps its session in browser localStorage key `nuvio.supabase.session` (seen in nuvio.tv page source; not an official API). (B) Ask Nuvio for an official token/OAuth route. (C) Stay on PR 19 Trakt route.
Design: token, publishable key and server URL entered once in a settings sheet (never a Nuvio password); server encrypts at rest (AES-256-GCM, `NUVIO_TOKEN_KEY`). Add button writes a local shelf item first, then pushes; optimistic "In Nuvio" state, rollback on error. Delta pull on app open and every few minutes while open (no background workers on Vercel Hobby): updates shelves, resume position and watched state. Conflict: strictly newer `updated_at` wins per item; deletes are tombstones. Progress from FlowState's own trailer player does not apply (no playback there), so progress is pull-mostly; push only for items the user marks watched.
Fallback: PR 19 Trakt watchlist route.

## Open items: Spotify connect
- Artist cards use `PUT /me/library` with an artist URI (scope user-follow-modify). Scopes: user-top-read, user-library-read, user-library-modify, user-follow-modify.
- Dev mode (Feb 2026): app owner needs Premium, limited allow-listed users. Unverified: GET /me/tracks still exists; artist `genres` field (code falls back to iTunes genre lookup).
- Spotify developer terms restrict using Spotify content to train ML models. Taste seeding is plain tag counting; verify this reading before extended-quota application.
- Nuvio: no verified public login API. FlowState never collects Nuvio credentials.

## Open items: credit links
- Rotten Tomatoes has no open API and scraping is barred, so names link to RT's search page, not a celebrity slug (slugs collide and differ on diacritics). Search lands on the right person only when the top hit matches.
- Spotify exact URLs come from search with a name match; otherwise a Spotify search URL. Song links not built: Music rows hold albums and artists only.

## Open items (MDBList, 2026-12-21)
- OPEN: MDBList `/tmdb/show/{id}` response not verified live (movies verified). Rotten Tomatoes Tomatometer and Popcornmeter values come from MDBList's `tomatoes` and `popcorn` ratings.
- Released Movies, TV, Anime and Documentaries with a confirmed "no Tomatometer" are hidden. If the check cannot run (MDBList down or over quota) the title is shown unverified, so sections never empty.
- OPEN: whether Rotten Tomatoes numbers relayed through MDBList or OMDb may be shown in a commercial product is UNVERIFIED. OMDb content is CC BY-NC 4.0. Check MDBList and Rotten Tomatoes terms before launch.
- OPEN: MDBList free-tier limit: response header showed `X-RateLimit-Limit: 1000`. Daily cap applies per key; 24h cache keeps calls low.

## Open items (Anime, 2026-12-21)
- OPEN: Nuvio mapping for anime is unknown. `nuvioType` returns null for anime, so Add to Nuvio is hidden there. Verify Nuvio's content type for anime before enabling.
- OPEN: TMDB `/discover/tv` params (`with_genres=16`, `with_origin_country=JP`, `vote_count.gte`, `popularity.gte`) are UNVERIFIED live.
- RT gate verdicts are stored in Postgres (`rt_cache`: scored 30 days, unscored 7 days), so cold starts do not re-spend the MDBList quota (free tier 1000 a day). A failed or over-quota check hides the title but is not stored. OPEN: MDBList batch endpoint is unverified.
- Feed: an empty or failed page never ends a section by itself. A section pauses after 8 empty pages or 5 failures and retries after 10 minutes; page cap 500. Each section remembers the first page with unrated titles (localStorage `fs-cursor:*`, 3 days), fetches 4 pages at once while it has none, and times a request out after 25s.

## Rule: English-only (hard, from Luke 2026-12-21)
Non-English titles are removed from every section: movies, TV, music, books, audiobooks, games.
- Exception: the Anime tab keeps Japanese-original titles (original_language `ja`). Luke has not decided whether dubbed English is needed here.
- TMDB: `original_language` must be `en` (`lib/media/catalog.ts`). Google Books: `langRestrict=en`. iTunes music and audiobooks: non-Latin script titles dropped (`lib/media/language.ts`). No documented language field exists there, so Latin-script foreign titles can still appear: OPEN.
- Games (IGDB): no language filter yet. OPEN.
- Shelves and the local cache are filtered by the same rule when titles are shown: OPEN (not yet done).

## Open items (Documentaries, 2026-12-21)
- DONE: documentary TV series (discover/tv, genre 99) included. MDBList show endpoint for series UNVERIFIED.
- OPEN: documentary TV series (discover/tv, genre 99) not included. Films only.
- OPEN: subject rows (True Crime, Sports, Nature and Science, Pop Culture and Music) and a Documentaries hero carousel are not built. Current rows are the standard Trending, Popular and Best.
- OPEN: Nuvio mapping for documentaries is unknown, so Add to Nuvio is hidden.
- OPEN: `documentaryAffinity` profile weight not added. Documentaries feed the shared taste profile through tags only.
- OPEN (Documentaries subject rows): search terms ("true crime", "sports", "nature", "music") and TMDB `/search` results are UNVERIFIED live. Results depend on keyword matches and may be thin for some subjects.

## Podcasts pillar
- Podcasts: 9th pillar. Rows from Apple RSS top podcasts (AU) for Trending page 1, then iTunes Search `media=podcast` genre terms (`lib/media/podcastCatalog.ts`). Summary and art from Spotify shows when keyed, else iTunes. Episode sample: Spotify's own embed player (`open.spotify.com/embed/show/ID`, id from `type=show` search, market AU); no Spotify keys means summary only. Link-outs: Apple Podcasts, Spotify. No Add to Nuvio, no review scores.
- OPEN: Apple RSS podcasts path and iTunes podcast field names are unverified live; no documented language field, so English-only uses the Latin-script proxy (Latin-script foreign shows can pass). Spotify embed and `frame-src` unverified in a browser.
- Match score (rewritten): fit = best-5 liked tag weights of the item minus weights of its disliked tags; divided by the best an item with the same tag count (3 to 5) could score on the profile. Tag count no longer inflates the score and dislikes pull it down. Once a profile has 20 rated titles, matches under 35 are hidden from the deck and Recommended row while 10+ stronger titles remain. Taste is still one vector shared by all pillars: OPEN, per-pillar vectors.

## Match score rules
Score = round(100 * (liked tag weight - disliked tag weight) / best case), best case taken over the pillar's own tags. Like +0.25, pass -0.15 per tag; seeds count as likes. Deterministic: same profile, same order. Built-up profile = 20 ratings: titles under 35% are not normal picks; every 10th slot is a flagged exploration pick. Leftover weak titles follow the strong ones and are labelled by match, not as exploration. Titles with no tags show "Not enough data to score", never 0%. OPEN: one shared profile versus one per pillar (shared today, so movie likes carry into other pillars through common tags).

## Reviews button and documentary previews (2026-12-22)
- Movies, TV, Anime and Documentaries have a "Top reviews" button: first 3 TMDB user reviews (`/{movie|tv}/{id}/reviews`, en-US), labelled as viewer reviews, not critics. Critic reviews stay a Rotten Tomatoes link-out (no open critic-review text API; no scraping).
- Trailer, reviews and Add to Nuvio use the item's TMDB id when it has one. Add to Nuvio covers anime and documentaries (film -> movie, series -> series).
- OPEN: not verified live.
Taste is kept per section ("pillar:tag" keys). A section scores titles on its own tags plus CROSS_WEIGHT (0.3) of the positive liking for shared genres (scifi, thriller, crime, comedy, ...) from other sections; never applied where that section has a dislike. Scores show as words: Strong >=70, Good >=50, Fair >=35, else Loose. The numeric score stays internal.
- Trailers: desktop (mouse) browsers get the standard YouTube embed with full controls; touch devices keep the custom player (2026-12-22).

## Podcast preview and Pocket Casts
- Preview: latest episode audio from the publisher's feed host, found by iTunes lookup (`entity=podcastEpisode`), stopped at 60 s. Falls back to the Spotify show embed. CSP `media-src` is `'self' https:` because publisher hosts are arbitrary. OPEN: lookup fields unverified live.
- Pocket Casts: "Open in Pocket Casts" link only (`https://pca.st/itunes/<Apple id>`). OPEN: link pattern is not in Pocket Casts docs.
- Pocket Casts account linking: NOT BUILT. No public API (support article); staff say unofficial API use is not supported (forum, 2024-03-18). Needs Luke's choice.

## Hardening pass (2026-12-23)
- Cross-origin writes to `/api/*` are refused.
- Signing in as a different account replaces the browser's data with that account's; it is never merged or uploaded.
- An unchanged browser snapshot is not re-uploaded on tab hide. Synced values may be up to 1,000,000 characters.
- OPEN: sync is last-writer-wins for the whole state, so edits made on two devices at once are not merged.
- OPEN: CSP still allows inline script.

## Full screen on phones (2026-12-24)
- Installed from Chrome: `app/manifest.ts` uses `display: fullscreen` (standalone fallback).
- Browser tab on touch devices: full screen on the first tap, once per page load (browsers require a tap). On by default; off switch on Your taste (`fs-fullscreen` in localStorage, per device).

## Related picks
Up to 12 liked titles per section (newest likes, onboarding picks, Spotify top artists) each fetch related titles via `/api/related`; these lead the deck and Recommended row, taking turns between likes, with "Because you liked X". Sources: TMDB `/{movie|tv}/{id}/recommendations`; IGDB `similar_games` (50+ ratings); music: Deezer related artists (100,000+ fans) with iTunes albums; books, audiobooks, podcasts: same author or host, then same genre. Music Popular and Best rows also drop artists under 100,000 fans; non-English iTunes genres are dropped. OPEN: TMDB recommendations and IGDB `similar_games` unverified live. No popularity signal for books, audiobooks or podcasts. Onboarding picks made before this change were not stored.
