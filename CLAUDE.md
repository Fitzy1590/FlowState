# FlowState

Web recommendation hub with nine sections (movies, shows, anime, documentaries, music, games, books, audiobooks, podcasts). Next.js 15 App Router, TypeScript, Tailwind, Framer Motion.

## Where things are
- `SPEC.md`: requirements and audit findings, the source of truth. `ARCHITECTURE.md`: modules and routes. `FEATURE_PROGRESS.md`: status. Update them with each change.
- `docs/spec/`: provider, Nuvio, Stremio and design detail. Open one only when the task touches it.
- `.claude/rules/`: path-scoped rules that load with matching files.

## Rules
- Read files before editing. Minimal diffs. No unasked abstractions.
- Never read or commit `.env*`, secrets or tokens. API keys are server-side only.
- Verify a third-party API contract before coding against it. Record unknowns in `docs/spec/providers.md`.
- English-only: non-English titles never appear, except Japanese originals in the Anime tab.
- UI work: run the design skills in order taste, unslop, impeccable.

## Spending fewer tokens
- Search first, then read only the lines needed. Do not reread a file you just edited.
- Cap output: `npm test 2>&1 | tail -30`, `npm run build 2>&1 | tail -50`. Never pipe a check to `head` where its exit status matters.
- Plan in Opus, build in Sonnet (`opusplan`). Subagents run on Haiku, for searches that would flood the main context.
- New topic, new session. Before `/compact`, say what to keep: goal, decisions, failing tests, next steps.
