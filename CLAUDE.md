# FlowState

Web-first 9-section recommendation hub (movies, shows, anime, documentaries, music, games, books, audiobooks, podcasts). Next.js 15 App Router, TypeScript, Tailwind, Framer Motion.

## Read first
- `SPEC.md` is the source of truth. `FEATURE_PROGRESS.md` tracks status. Update both with each change.
- Path-scoped rules live in `.claude/rules/`. They load when you touch matching files.

## Rules
- Read files before editing. Minimal diffs. No unasked abstractions.
- Never read or commit `.env*`, secrets, tokens. API keys are server-side only.
- Verify third-party API contracts (Trakt, Nuvio, IGDB, etc.) before coding against them. Unknown means write it in SPEC.md open items.
- UI work: run design skills in order taste -> unslop -> impeccable.
- Build check: `npm run build 2>&1 | head -50`.
- Model routing is in `.claude/settings.json` (opusplan; haiku subagents).
- Hard rule: English-only. Non-English titles never appear (movies, TV, music, books, audiobooks, games). Only exception: the Anime tab keeps Japanese originals. See SPEC.md.
