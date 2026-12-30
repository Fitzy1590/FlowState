# Provider notes and open checks

Moved unchanged from SPEC.md on 2026-12-26, with the old section numbers, which some code comments still use. "OPEN" and "UNVERIFIED" are as first written; confirm before relying on them.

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

## 7. Review badges
Rotten Tomatoes then Metacritic lead wherever a source exists. Movies/TV/Anime/Documentaries: RT and Metacritic (MDBList, OMDb fills gaps), IMDb, Letterboxd. Anime also: AniList average score and top 3 review summaries (keyless GraphQL, fields verified live 2026-12-30, limit header 30 a minute; reviews fall back to TMDB). AniList terms: free under US$150 a month revenue, no hoarding or bulk storage; OPEN: whether the 7-day score cache is allowed (official page not readable, 403). Games: Metacritic (Steam store search, PC titles, undocumented endpoint), OpenCritic, Steam. Music: Metacritic link-out. Scores are saved 7 days in Postgres `score_cache`. Books: Goodreads, StoryGraph. Audiobooks: Audible story + narrator, Audiobooks.com.
DECIDED: numeric scores from open APIs (Google Books, Hardcover, Open Library) cached server-side; closed sources (Goodreads, Audible, StoryGraph, Letterboxd etc.) are link-out badges only. No scraping.

## 8. Swipe deck, previews, Watch Together, stream badges
Swipe: right like/queue, left pass, up 30s preview, spring physics. Previews: provider-supplied 30s only. Watch Together: 5-10 title voting card from taste overlap, share-link relay. Stream badges: In Cinema, 4K UHD, 1080p HD, 720p (OPEN: source of quality data, likely via Nuvio).

## 10. Persistence
DECIDED: Vercel Postgres/KV with own auth (sessions in httpOnly cookies). Schema design is a Phase 2 item.
BUILT (untested against the live database): `lib/server/db.ts` (pg Pool on `DATABASE_URL_POOLED`, tables created lazily), `lib/server/auth.ts` (scrypt, hashed session ids, httpOnly cookie, 30 days), `/api/auth/{register,login,logout,me}`, `/api/state` (whole-blob mirror of `fs-taste`, `fs-swipes`, `fs-shelves`, `fs-theme`, merged per title since 2026-12-30), `components/AccountPanel.tsx`. Login rate limiting built (8 failures per 15 min per address+email, 30 per address; 5 sign-ups per hour per address; counts in Postgres `auth_attempts`). OPEN: email verification, password reset. Original plan: a `Store` interface (`getProfile`, `putProfile`, `getShelves`, `putShelves`, `getSync`, `putSync`) with two implementations: browser `localStorage` (today) and a server store behind `/api/state`. Auth: email + password hashed with scrypt, opaque random session id in an httpOnly, Secure, SameSite=Lax cookie, sessions in KV with expiry. Tables: users(id, email, pw_hash, created_at), profiles(user_id, taste jsonb, updated_at), shelves(user_id, pillar, shelf, item_id, updated_at, deleted), sessions(id, user_id, exp). Merge rule: SPEC.md section 4. OPEN: which Vercel storage product (Marketplace Postgres or KV) the account offers; needs Luke to add it in the Vercel dashboard (Storage tab) so env vars appear in the project.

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
- Sync merges ratings, shelves and seeds per title (2026-12-30). Not tried against the real database.
- OPEN: CSP still allows inline script.

## Full screen on phones (2026-12-24)
- Installed from Chrome: `app/manifest.ts` uses `display: fullscreen` (standalone fallback).
- Browser tab on touch devices: full screen on the first tap, once per page load (browsers require a tap). On by default; off switch on Your taste (`fs-fullscreen` in localStorage, per device).

## Related picks
Up to 12 liked titles per section (newest likes, onboarding picks, Spotify top artists) each fetch related titles via `/api/related`; these lead the deck and Recommended row, taking turns between likes, with "Because you liked X". Sources: TMDB `/{movie|tv}/{id}/recommendations`; IGDB `similar_games` (50+ ratings); music: Deezer related artists (100,000+ fans) with iTunes albums; books, audiobooks, podcasts: same author or host, then same genre. Music Popular and Best rows also drop artists under 100,000 fans; non-English iTunes genres are dropped. OPEN: TMDB recommendations and IGDB `similar_games` unverified live. No popularity signal for books, audiobooks or podcasts. Onboarding picks made before this change were not stored.
