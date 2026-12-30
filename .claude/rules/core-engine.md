---
paths:
  - "lib/recommendations/**"
  - "lib/onboardingEngine.ts"
  - "lib/tasteScope.ts"
  - "lib/swipeEngine.ts"
  - "lib/matchLabel.ts"
---

# Recommendation engine rules
- Match score is an integer 0-100 from a pure function of (taste vector, item vector). No I/O inside scoring.
- Pillars: the nine ids in `lib/pillars.ts`. One shared `MediaItem` type with `pillar` discriminant.
- `crossMediaEngine.ts` maps via shared genre/theme/mood tags; the scoring rules are in SPEC.md section 5.
- Review scores are display-only and never feed the match score unless SPEC.md says so.
- Unit-test scoring with fixed vectors.

## Change discipline
- Read a file before editing it. Keep each edit small (about 10 lines) and never reformat untouched code.
- No wrapper layers or abstractions for a single caller.
- A change in behaviour updates SPEC.md first, then code, then FEATURE_PROGRESS.md.
