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
- Pillars: movie, show, music, game, book, audiobook. One shared `MediaItem` type with `pillar` discriminant.
- `crossMediaEngine.ts` maps via shared genre/theme/mood tags; document the tag taxonomy in SPEC.md.
- Review scores are display-only and never feed the match score unless SPEC.md says so.
- Unit-test scoring with fixed vectors.
