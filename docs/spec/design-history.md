# Themes and the first identity vote

Moved unchanged from SPEC.md on 2026-12-26, with the old section numbers, which some code comments still use. "OPEN" and "UNVERIFIED" are as first written; confirm before relying on them.

## 9. Themes (7: the 6 confirmed by Luke from `flowstate/mockups/full-themes-6.png`, plus House Lights)
Editorial Cream, Cyber Teal, Tactical HUD, Swiss Grid, Ink and Gold, Soft Bento, House Lights (the default until Contact Sheet, 2026-12-27). Each is a full theme in `lib/themes.ts`: tokens, its own self-hosted typefaces (no system fonts: Fraunces + Instrument Sans, Chakra Petch + Sora + Martian Mono, Martian Mono + IBM Plex Sans, Schibsted Grotesk + Hanken Grotesk, Cormorant Garamond + Jost, Bricolage Grotesque + Figtree, via `@fontsource` packages imported in `app/layout.tsx`), nav placement, and a scoped CSS block for header, `PillarHero` layout, carousel titles and cards. The 14 earlier colour-variant themes were removed; a stored id that no longer exists falls back to the default. ASSUMPTION: the "confirmed themes" are these six mocks. Design pipeline: taste -> unslop -> impeccable.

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

## Vote 2 (2026-12-27)
Options: Contact Sheet, Scope, Head to Head, keep House Lights. Luke picked Contact Sheet as the default and kept House Lights as an option.
