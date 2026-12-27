# Progress log

Full history up to 2026-12-26, moved unchanged from FEATURE_PROGRESS.md. Entries describe the code when written and may be superseded.


Legend: [ ] not started, [~] scaffolded only, [x] done

## Phase 1: scaffold
- [x] Next.js 15 / TS / Tailwind / Framer Motion skeleton
- [x] CLAUDE.md, SPEC.md, FEATURE_PROGRESS.md
- [x] `.claude/rules/*` (10 files)
- [x] `.claude/settings.json` (routing, deny list, Stop build hook)
- [x] Design skill pipeline documented (taste, unslop, impeccable)
- [x] `npm run build` passes (Next 15.5)

## Phase 2: implementation (all [ ])
- [~] Onboarding wizard: mock catalog, state machine, taste vector, match scores; account linking stubbed
- [~] Match scores: tag-cosine on mock data only
- [~] Carousels + review link-out badges + stream badges on mock data
- [~] Swipe deck: drag + keys + undo on mock data; real preview pending
- [~] Cross-media Similar-To drawer: tag-Jaccard on mock data, opened from carousel cards
- [~] Review badges: link-out only (per SPEC)
- [~] Book / Audiobook / Game hubs: 3-shelf system on mock data; no API sources or excerpt/narrator previews yet
- [~] Stream badges: UI done, mock quality
- [~] Nuvio 2-way sync: provider interface + merge logic + mock provider; real API unverified
- [~] Watch Together voting: engine + /together UI with simulated partner; no relay or share-link intake
- [~] 30s previews: provider interface + loop timer player; no real media
- [~] 14 themes: tokens + switcher; WCAG contrast audit passes (npm run audit:contrast); visually reviewed in headless Chrome (14 themes, onboarding steps); themes are still palette + radius variants only
- [x] App shell + 6 pillar routes (placeholders)
- [~] Posters + summaries: TMDB provider, /api/meta route, Poster + drawer details; TMDB confirmed live; Spotify, iTunes (music/audiobooks), Google Books, IGDB (confirmed live), RAWG providers added, unit-tested with fake fetch only, not yet verified against live APIs

- [x] Per-theme design: each of 14 themes sets type stack, heading case/tracking/weight, edge width, depth (flat, soft, hard offset) and nav placement (side or top). Fonts are system stacks only (no webfont loading yet).
- [~] Accounts + cloud state: email/password auth, sessions and whole-state sync on Prisma Postgres; unit-tested helpers only, not yet exercised against the live database
- [x] Brand: FlowState logo mark + lockup, favicon (`app/icon.svg`), pillar icons, home hero, footer with data credits, page metadata
- [x] Login and sign-up rate limiting
- [~] Live catalogue for movies, shows, games (TMDB, IGDB lists) with sample fallback; music, books, audiobooks still sample; unit-tested with fake fetch, not yet checked live
- [x] Poster-led UI: poster-first carousel cards (review links moved to the title drawer), poster tiles in onboarding, poster rows on Discover, swipe card shows square cover art whole with a blurred backdrop and a small match chip
- Music: soundtracks removed (sample 'Interstellar OST' dropped). Music has no live list, so no live filter needed.
- Trailers/previews: /api/preview. Movies/shows TMDB videos (YouTube IFrame API embed, full video with YouTube ads left intact, +5s skip control), games IGDB videos, music/audiobooks iTunes previewUrl. Up-swipe/arrow-up/touch drag opens summary+year+rating with media when found. UNVERIFIED live: TMDB videos fields, IGDB videos.video_id, iTunes previewUrl (sandbox blocks hosts). Spotify preview_url not used.
- Recommended for you row on each pillar page (lib/recommendations/forYou.ts, components/RecommendedRow.tsx): unswiped deck items by match score, reason 'Because you liked X'. Similar drawer still sample catalogue, now labelled.
- Music live rows (AU): Trending = Apple RSS most-played albums chart, Popular/Best = iTunes Search over several genre terms, soundtracks excluded, max 2 per artist. UNVERIFIED live: RSS path/fields, iTunes album fields. Sample fallback kept.
- All pillars: Trending/Popular/Best rows are disjoint and shuffled per page load (lib/rowMix.ts).
- Like/dislike icon buttons (components/ReactionButtons.tsx, lib/reactions.ts) in drawer, preview panel, carousel and recommended cards. Same taste update as a swipe; second press undoes (approximate inverse, vector is re-normalised).
- Security: CSP + security headers in next.config.ts (verify on live site that nothing is blocked); in-memory per-IP rate limit on /api/meta, /api/catalog, /api/preview (lib/server/rateLimit.ts). Still open: CSRF token, email verification, password reset (needs an email service).
- Tests: `npm test` (node:test via tsx) in tests/. 9 tests: engines, preview, music, books. No CI workflow (.github/workflows edits are denied by settings).
- Books/audiobooks live rows; onboarding picks from live titles (buildTaste takes known items); Similar To searches titles seen on device plus samples.
- Endless feed (lib/useFeed.ts): /api/catalog takes `page` (TMDB page, IGDB offset, Google Books startIndex, rotating iTunes genre terms). Rated titles are hidden from every row, the swipe deck and Recommended, and replaced by fresh pages (up to 30 per section). Samples are not endless.
- Recommended for you is always visible, first on every pillar page, with loading, empty-profile and exhausted states, and an exploration pick every 5th slot.
- /profile ("Your taste"): top themes, liked and disliked lists with one-press undo.
- Scores: /api/scores (OMDb for movies/TV: IMDb, Rotten Tomatoes, Metacritic; IGDB critics + OpenCritic via RapidAPI for games). Chips on cards (compact), drawer and preview panel; base source rating (TMDB/IGDB/Google Books) also shown. Letterboxd, Metacritic (games), Goodreads, Audible, StoryGraph stay link-outs: no public rating API. Env: OMDB_API_KEY, OPENCRITIC_RAPIDAPI_KEY. UNVERIFIED: OMDb Ratings shape, RT redistribution terms, OpenCritic RapidAPI paths.
- Cast/director: /api/credits (TMDB /credits, /tv created_by) shown in the Similar drawer and preview panel for movies and shows. UNVERIFIED live. CSP now allows script-src https://www.youtube.com for the IFrame API. Ad-free playback is not possible and not built (YouTube terms).
- Player: YouTube IFrame with controls=0 and our own tap-pause, double-tap seek 10s, progress bar, skip intro. Shows fall back to season 1 trailer. Music preview now searches songs by "Artist Album" and prefers tracks from that album (previously searched the combined string). iTunes and YouTube still UNVERIFIED live (sandbox blocks hosts).
- Trailer regression fix: YouTube IFrame API failure/timeout falls back to plain embed + "Open on YouTube"; CSP adds s.ytimg.com, i.ytimg.com. Music rows now mix albums, artist cards and songs. Unverified live.
- Music artist cards (iTunes AU): artist items mixed into rows, Recommended and deck; artist art is the featured album art (no artist photo source). Artist preview plays a top track. Trailer player falls back to the plain YouTube embed if the IFrame API fails; CSP widened for YouTube. Both unverified live.
- Native Nuvio sync: Phase 2 built (option A, pasted session): connect/disconnect, add to library, delta pull endpoint, encrypted vault, 9 tests. Untested live. Needs NUVIO_TOKEN_KEY. Shelf merge from pull and progress push not built.


- Spotify account connect (draft PR): Authorization Code + PKCE, scopes user-top-read, user-library-read, user-library-modify. Refresh token AES-256-GCM encrypted in `spotify_links`. Import taste (top artists, saved albums/tracks), Save to Spotify on music, Disconnect. UNVERIFIED live: needs Spotify redirect URI + Premium owner/allow-list (dev mode). Nuvio: no official login API; stays on Trakt route (PR 19).
- Credit links: director, creator and cast names link to Rotten Tomatoes search (`/search?search=<name>`); music artist and album link to Spotify via `/api/links` (client-credentials search, market AU, 24h cache, falls back to Spotify search URL). No per-song cards exist, so the album link is the nearest. Untested live.
- Nuvio library import: POST /api/nuvio/import reads the whole Nuvio library (cursor not advanced), resolves up to 40 tmdb:ID titles through TMDB detail genres, and NuvioPanel adds them as likes (likeMany in lib/reactions.ts). UNVERIFIED live: Nuvio session, TMDB /movie/{id} genres. Needs NUVIO_TOKEN_KEY. Trakt OAuth + watchlist lives in draft PR 19 (other thread); a Trakt history/ratings import is not built.
- Add to Nuvio is a separate action from like/dislike and now appears on the swipe deck (top card), the Similar drawer and the preview panel, as well as rows.
- Swipe deck on Movies and TV: summary left, cast/crew and scores right of the poster on wide screens (lg+). Hidden on mobile; the preview panel carries them.
- Match score: profile now accumulates per-tag scores (no per-swipe renormalise, dislikes can go negative) and is rebuilt once from full history (`fs-taste-v2`). Score = average of the item's tag scores relative to your strongest tag. Trailer panel now spans the full width (capped at max-w-4xl) on wide screens.
- Preview panel only auto-scrolls on narrow screens when off-screen. Music tags now include the raw iTunes genre so scores vary.
- Add to Nuvio button is always visible on Movies/TV; when not connected it explains what is missing (sign-in, NUVIO_TOKEN_KEY, or connect).
- Spotify redirect URI is deterministic (SPOTIFY_REDIRECT_URI, else Vercel production host, else request origin) and shown in the Spotify panel.
- Nuvio panel always shows in sidebar. When not ready it states why (key missing, key not 64 hex, DB missing, or sign in). Status route always returns 200.
- Nuvio import skips titles already rated (client sends exclude list) before the 60-title cap, so it adds new Nuvio titles instead of stopping at 3.
- Deck gate bug: profile migration parsed fs-items (an object) as an array, threw, and left the deck on 'Finish onboarding'. Fixed by reading it with Object.values. Rebuilds profile from ratings when fs-taste is missing.
- Music: artists only (no album cards); Various Artists and playlist/compilation entries dropped. Music preview for an artist card uses Spotify search (popularity) to pick the top track, then the iTunes 30 s clip for that track. The clip is not guaranteed to be the chorus. Spotify env vars required.
- TV Shows and Nuvio import skip East/Southeast Asian origin (JP, KR, CN, TW, HK, TH, PH, VN, ID, MY, SG). TMDB Movies/TV feeds skip titles under 100 votes. Anime pillar not built yet.
- Movies/TV score column has a Rotten Tomatoes card: Tomatometer from OMDb; audience score and review counts shown as unavailable with RT link-out (no scraping).
- Movies/TV scores: MDBList (`MDBLIST_API_KEY`, server-side) is tried first using the TMDB id (`/tmdb/movie/{id}`, verified live for id 278). Gives Rotten Tomatoes Tomatometer, Popcornmeter, critic and audience counts, IMDb. Falls back to OMDb when empty or key missing. Cached 24h server-side. Show endpoint and RT redistribution terms are UNVERIFIED (see SPEC open items).
- Match scores: any liked-tag overlap shows at least 1% (was 0%). Recommended row only lists titles that share a liked tag. Adding to Nuvio now counts as a like (no-op if already liked).
- Match formula: 100 x (liked weight of the title's tags) / (weight of your 5 strongest liked tags), min 1 with any overlap, capped 100. Close matches read 80 to 100.
- Anime pillar: own sidebar entry and deck. TMDB TV discover with genre 16 and origin JP, vote_count floor 100 (300 for Best), popularity floor 15 for Trending. Not in TV Shows (existing Asian-origin filter). Scores use the shows path (MDBList/OMDb). Trailers via TMDB. No Add to Nuvio (see SPEC open items). Discover params UNVERIFIED live.
- Anime removed from Movies (animation genre plus Japanese original language). Released titles with no Rotten Tomatoes score are hidden from Movies, TV, Anime; upcoming titles pass. MDBList check per title, cached 24h in memory, capped at 800 checks a day; titles that cannot be checked (MDBList down or over quota) are shown unverified, so sections never empty; a confirmed "no score" stays hidden. In-memory cache resets on cold start, so a persistent store is the next step.
- English-only rule: TMDB original_language en (anime tab ja), Google Books langRestrict en, iTunes music and audiobooks drop non-Latin script titles. Games and shelves/cache filter still open.
- English-only follow-up: every item passes keepItem (TMDB language when stored in meta.lang, else Latin-script title check). Applies to the catalog route, the local cache and known items, so cached non-English titles and shelves drop out. Games use the script check (IGDB language data not used: UNVERIFIED).
- Documentaries pillar: TMDB discover/movie with genre 99, vote and popularity floors, English only. Scores via MDBList Tomatometer and Popcornmeter (movie path), no Add to Nuvio. Documentary series and the subject rows (True Crime, Sports, Nature and Science, Pop Culture and Music, Recommended for You) are not built yet.
- Documentary series: TMDB discover/tv with genre 99 is merged into the Documentaries feed, ids tmdb-documentaries-tv-N. Score references are now "movie:N" or "tv:N" so series use the TV path (MDBList show endpoint UNVERIFIED).
- Documentaries subject rows: True Crime, Sports, Nature & Science, Pop Culture & Music. Each is a TMDB search (movie and tv), kept to genre 99, English, vote floor, RT gate. Shown below the standard rows on the Documentaries page.
- UI review fixes (draft PR): skip-to-content link, arrow keys ignored while preview is open, deck uses pan-y so the page scrolls, round button borders use --muted (>=4.87:1 in all themes), removed stale sample-data footer line.
- Podcasts pillar (draft PR): live rows via Apple chart and iTunes, Spotify show embed for episode sample, onboarding sample titles, link-outs. Untested live.
- Match score audit (draft PR): tag-count bias removed, dislikes now lower the score, weak matches hidden after 20 ratings, books and audiobooks keep their raw category as a tag.
- Match audit pass 2 (draft PR on top of the Podcasts/match PR): scores use the pillar's own tags as the best case (a podcast is judged on podcast taste, not movie taste; falls back to the whole profile when the pillar has no liked tag yet). Seeds and swipes share one weight scale. Like undo is exact (was 0.25 up, 0.15 back). Ratings save their tags so the profile survives cache eviction. First like/Nuvio add now starts a profile instead of being dropped. Ranking is deterministic (ties by title, id). Built-up profile (20 ratings): only >=35% shown, every 5th slot a flagged "Exploration pick" (no %), weak titles trail only when strong ones run out. Documentary subject rows now carry tags (were untagged, so always 0%).

- Full themes + self-hosted fonts (draft PR 56, stacked on 55): 6 confirmed themes replace the 14; per-theme type, header, `PillarHero`, carousel and card styling; contrast audit passes. Not verified with real TMDB art.
- Documentary previews (draft PR): trailer uses the TMDB movie id, Add to Nuvio on documentaries and anime, Top reviews button (TMDB viewer reviews). Not verified live.

- Spotify save fix: artist cards follow the artist (new scope user-follow-modify, one reconnect needed); albums save as before; Spotify rejections are shown. Unverified live.
- Fix "been through every title": failed MDBList checks no longer cached as unscored; RT verdicts persisted; feed retries instead of ending (page cap 100); music, podcast and audiobook deeper pages return new results. UNVERIFIED live.
- Word labels and per-section taste (draft PR): match % replaced by "Strong / Good / Fair / Loose match" (HomeGate, deck, Recommended row, pillar hero); weak-match hiding unchanged. Taste vector keys are now "pillar:tag"; each section scores on its own ratings plus 0.3x of other sections' liking for shared genres (positive only, never over a genre disliked in that section). Old shared profiles are copied into every section once. Spotify import teaches Music only. Together: tasteOverlap still shows a % (two-person overlap, not a title match).
- Desktop trailer player (draft PR): standard YouTube embed on desktop, custom on touch. Not verified live.
- Podcast preview (latest episode, 60s) and Open in Pocket Casts link (draft PR). Account linking awaits Luke's choice. Untested live.
- Top match block shows on the first visit to a section per page load, then hides; its title is left out of the deck, Recommended and every row. UNVERIFIED live.
- Audit pass (draft PR): sync data-loss fixes, cross-origin write guard, undo after reload, keyboard shortcut guard, failed lookups retried, dependency advisory cleared, governance rules updated. Not verified live.
- Stuck "Loading a fresh series" fix: resume from the first unrated page, 4 pages at once when empty, request timeout, one RT-cache query per page, Recommended no longer says "rated everything" while loading. UNVERIFIED live.
- [x] Visual identity vote: Phase 1 done (audit, 5 concepts, `VOTING_CARD.html`, UI rules). Choice: House Lights.
- [x] House Lights theme: built, the default, checked live 2026-12-24 on Movies and Games (wide artwork, colours, scores). Title sizing uses measured letter widths so words do not break.
- [x] Poster loading and stability (deck order held, preload, fade-in). Not checked live.
- [x] Full screen on phones (installed app and browser tab), on by default. Not checked on a real phone.
- 2026-12-24: Rotten Tomatoes and Metacritic lead the score chips. Games get Metacritic from Steam. Scores persist in `score_cache`, the RT gate seeds it, and empty results are no longer browser-cached. MDBList `metacritic` source and the live cause of blank scores are UNVERIFIED; check Vercel logs for `scores:` warnings.

- [x] Related picks from liked titles lead every section; popularity floor for music and games (not verified live).
- [x] Quality pass (PR 73): React, accessibility and performance skills added with a path rule; layout shift fixed, a11y violations fixed, IGDB and token-crypto tests. Lab measured locally; not checked live.
- [x] Full audit (2026-12-26): offline and request-failure handling, shared Together links open, arrows rate only with the deck on screen, live titles on home, dead code removed, 80 tests. Not checked live.
