# FlowState specification

Updated 2026-12-30. This file holds what the product must do. Provider details and open checks are in `docs/spec/`; read those only when the task touches them.

## 1. Goal
One web app that recommends what to watch, play, read and hear next, from what the person already likes, across nine sections: movies, TV shows, anime, documentaries, music, games, books, audiobooks, podcasts.
Users are in Australia. Web only; there is no native app code.

## 2. Stack
Next.js 15 App Router, React 19, TypeScript strict, Tailwind 3, Framer Motion, Postgres through `pg`, hosted on Vercel (functions in Singapore). Structure: `ARCHITECTURE.md`.

## 3. Hard rules
1. English-only. A title whose original language is not English never appears. Exception: the Anime tab keeps Japanese originals.
2. Popular titles only, using the source's own popularity signal where one exists.
3. No anime in Movies or TV Shows. No soundtracks in Music.
4. Released movies and documentaries with a confirmed missing Tomatometer are hidden. A failed check shows the title as unverified. TV shows and anime are not gated (2026-12-30).
5. No scraping and no invented scores. A source without an open API is a link only.
6. Provider keys and account tokens stay on the server.
7. FlowState never asks for a Nuvio password.

## 4. Features and acceptance criteria
| Feature | Accepted when |
|---|---|
| Onboarding | Resumes after a reload. Account linking can be skipped. Any section can be skipped; 3 picks in total open the app. |
| Genre filter | The deck can be narrowed to one genre with at least 6 unrated titles, in every theme. Cleared on a change of section. |
| Deck | Right or Like, left or Pass, up or Preview, and undo. Works by touch, mouse and keyboard. Rated titles do not return. |
| Endless supply | A section refills before it runs out. A failed request is retried and never ends the section. |
| Match | Deterministic: same profile and titles give the same order. Shown as Strong, Good, Fair or Loose, never as a number. |
| Related picks | Titles related to a like lead every section and say "Because you liked X". Related picks alternate between likes. |
| Exploration | At most one flagged exploration pick in every ten once 20 titles are rated. |
| Scores | Rotten Tomatoes and Metacritic lead where a source exists. Each score names its source. |
| Previews | Provider trailers, clips and embeds only. Stop when closed. |
| Shelves | Three per section, worded for the medium, such as Already Read, Want to Read, Won't Read. |
| Accounts | Email and password. The same state appears on a second device after sign-in. Ratings made on two devices are merged title by title. |
| Nuvio and Spotify | Connect, import as likes, add or save, disconnect. |
| Stremio | Connect by approving a Stremio link (no password), disconnect. “Add to Stremio” shows under posters only while connected. |
| Together | A card of 5 to 10 titles ranked by shared taste, opened from a share link. |
| Offline | A notice shows while offline, and failed requests do not blank the page. |

## 5. Match scoring
- Taste is a weight per `section:tag`. Like +0.25, pass -0.15. Onboarding picks count as likes.
- A section scores on its own tags plus 0.3 of the positive weight for shared genres from other sections. That bonus never applies to a genre disliked in the section.
- Score = 100 x (liked weight minus disliked weight) / best possible for a title with that many tags.
- Bands: Strong 70 and over, Good 50, Fair 35, otherwise Loose. After 20 ratings, titles under 35 follow the stronger ones.
- Review scores never change the match score.

## 6. Quality bars
- WCAG 2.2 AA. Text contrast 4.5:1 or better, 44px touch targets, visible focus, `prefers-reduced-motion` respected.
- On phones a title and its artwork are visible without scrolling past menus.
- Tab and screen switches have no transition. Motion only follows the finger or shows a result.
- `npm run typecheck`, `npm test`, `npm run build` and `npm run audit:contrast` pass.

## 7. Visual identity (vote 2 closed 2026-12-27)
Luke picked Contact Sheet and asked to keep House Lights as an option. Contact Sheet is the default for anyone with no saved theme; House Lights and the six older themes stay in the picker. Vote records: `VOTING_CARD.html`, `.claude/VOTING_CARD.md`, `docs/spec/design-history.md`.

In Contact Sheet the Deck row of section 4 reads: a sheet of 18 posters (9 on phones); a tap cycles like, pass, clear; Save records the marks and refills only those frames; unsaved marks survive a reload; undo reverts the whole save; on a focused poster Right likes, Left passes, Up previews.

## 8. Audit findings (2026-12-26)
Measured on commit `d5cfebe` with a local production build and no provider keys, unless marked.

| # | Finding | Evidence | Proposed fix |
|---|---|---|---|
| 1 | Onboarding needs 70 picks before the app opens. Next stays disabled until each section with samples has 10. | `lib/onboardingEngine.ts` `required`, `components/OnboardingWizard.tsx:87` | Fixed 2026-12-30: 3 picks in total |
| 2 | The Stop hook failed on every run, even with a clean build, because `head` closed the pipe. | Old command returned 1 with 80 tests passing | Fixed in this change: `.claude/hooks/verify.sh` |
| 3 | There is no CI, so nothing checks a pull request before it merges. | No `.github` folder | Luke to approve a workflow file; edits there are denied to Claude |
| 4 | An account's state is one upload of up to six values of 2,000,000 characters each. Vercel's request limit is 4.5 MB, so a very heavy account could stop syncing. | `lib/cloudState.ts` `MAX_VALUE` | Send changed keys only, or cap history |
| 5 | Two devices editing at once overwrite each other. | `pickWinner` compares one timestamp for the whole state | Fixed 2026-12-30: `mergeKeys` in `lib/cloudState.ts` |
| 6 | Expired rows in `rt_cache` and `score_cache` are never deleted. | No `DELETE` for either table | Fixed 2026-12-30: 1 write in 100 clears them |
| 7 | Seven themes load 15 font families' CSS on every page (50 KB of CSS before compression, 9 KB after). Only the fonts in use are downloaded. | `app/layout.tsx`, build output | Low priority; retire themes nobody uses |
| 8 | A section page opens with about 30 API calls when no source answers. | Browser trace without keys; not measured live | Measure live before changing |
| 9 | No email verification or password reset. | No such route in `app/api/auth` | Needs an email provider chosen by Luke |
| 10 | No lint script. | `package.json` | Optional: add ESLint |

## 9. Audit findings (2026-12-30)
| # | Finding | State |
|---|---|---|
| 11 | A first sign-in on a device with ratings replaced the account's copy with that device's. A stale tab could do the same. | Fixed: merge, and the server refuses a write over a copy it has moved past |
| 12 | The 400-title cache could drop rated titles, so Your taste lost liked items. | Fixed |
| 13 | Closing the Similar To drawer left keyboard focus nowhere. | Fixed |
| 14 | Together compares against a simulated guest and sample titles. | Open: needs a live relay design |

Not adopted from the 2026-12-30 request: an obsidian (#0B0E14) palette and Space Grotesk, because Contact Sheet was picked by vote; arrow-key spatial navigation for TV, because arrows rate titles (section 4).

## 10. Still open
- Vote 2 and finding 3 and 9 above need Luke.
- Provider checks not yet confirmed live: `docs/spec/providers.md`.
- Nuvio terms for third-party use: `docs/spec/nuvio.md`.
