# Feature progress

Updated 2026-12-30. Earlier entries, one per change, are in `docs/progress-log.md`.
"Live" means Luke or a check on the production site confirmed it. "Built" means merged and tested locally only.

| Feature | Status | Notes |
|---|---|---|
| Nine sections with live titles | Live, except Books | Books still show samples: no `GOOGLE_BOOKS_KEY` |
| Contact Sheet, the default theme | In PR 76 | Sheet rating, save and undo |
| House Lights theme | Live | Option in the theme picker, with six others |
| Accounts and sync across devices | Live | No email verification or password reset |
| Posters and summaries | Live | TMDB and IGDB confirmed |
| Swipe deck, endless supply, undo | Built | |
| Word match labels, taste per section | Built | |
| Related picks lead every section | Built | |
| Review scores | Built | MDBList show endpoint unverified |
| Trailers, clips, podcast episodes | Built | |
| Spotify connect and save | Built | |
| Nuvio connect, import, add | Built | Pulled changes do not yet update shelves. Fixed: deck buttons no longer stack on each swipe |
| Stremio connect, add to library | Built | Not yet tried with a real Stremio account |
| Together | Built | Share links open; no live updates between people |
| Onboarding | Built | 3 picks open the app |
| Genre filter on the deck | Built | New 2026-12-30 |
| Rating merge across devices | Built | Unit tested; not tried against the real database |
| Offline notice and retries | Built | No service worker |
| Trakt watchlist | Draft PR 19 | Unmerged |
| Stream quality badges | Blocked | No trusted data source |
| Pocket Casts account link | Blocked | No public API |

## Phase 1, second round (2026-12-26)
- [x] Audit: 10 findings in SPEC.md section 8. Baseline: typecheck, 80 tests, build and contrast audit pass; 0 known dependency vulnerabilities.
- [x] Token pass: SPEC.md and this file cut down, detail moved to `docs/`; dead rule paths removed; output style name corrected; Stop hook fixed and skipped when no app code changed.
- [x] `ARCHITECTURE.md` updated with the data flow and missing routes.
- [x] Reviewer and steward agents added in `.claude/agents/`.
- [x] `VOTING_CARD.html`: three new concepts beside House Lights.
- [x] Luke picked Contact Sheet (2026-12-27); House Lights stays as an option.
- [x] Phase 2: built. Typecheck, 84 tests, build and contrast audit pass. Checked in a browser with mocked data, not live posters.

## Token skill repositories read (2026-12-26)
None was copied in. Useful points were restated in `CLAUDE.md` and `.claude/settings.json`.

| Repository | Used | Left out, and why |
|---|---|---|
| BKproduct/claude-code-skills | Compact with instructions, new session per topic, narrow output | Marked proprietary, so not copied. `project-instructions-hygiene` is not in the repository |
| valorisa/Claude-Skills | Keep CLAUDE.md short | `rescue-tokens` switches models and drops context without asking. No evidence there for a 90% saving |
| leogallego/claude-skills-tokens | CLAUDE.md size limit, path-scoped rules, compact at 60 to 70% | The full audit skill starts five or six subagents |
| KINGSTAR-OMEGA/claude-token-optimizer | Nothing new | Bans `grep`, waits for approval on every large task, and JSON-only replies hide results. Its cited benchmark file is missing |
| HermeticOrmus/token-optimization-skills | `CLAUDE_AUTOCOMPACT_PCT_OVERRIDE` | `MAX_THINKING_TOKENS` has no effect on current models, which use adaptive reasoning |
| vercel-labs/agent-skills | Already installed (PRs 73 and 74) | |
| anthropics/skills, mattpocock/skills, vercel-labs/agent-browser | Nothing added | Already available in the account, or covered by Playwright |

## Live check (2026-12-30)
- Live data: every section returns titles except Books (no `GOOGLE_BOOKS_KEY`). Anime (1 to 6 a page) and TV (1 to 9) are sparse; MDBList show scores work, so the Tomatometer rule is the likely cause.
- Real posters checked: Games on the live site, Movies on a local build with live data. Vercel blocked the automated browser partway.
- Fixed: the genre filter hid the bottom row of the phone sheet.
- Changed: TV shows and Anime no longer need a Tomatometer score.
- TV Shows rows read four TMDB pages at a time, so they fill without loosening the filters.
