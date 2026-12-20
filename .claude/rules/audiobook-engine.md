---
paths:
  - "lib/recommendations/audiobookEngine.ts"
  - "components/audiobooks/**"
---

# Audiobook engine rules
- Shelves: `already_listened`, `want_to_listen`, `wont_listen`.
- Dual scores: story rating and narrator rating, stored and shown separately.
- Audible has no open public catalog API; Audiobooks.com likewise. Verify access before coding (SPEC.md open item). Fall back to Google Books / Hardcover metadata plus link-outs.
- 30s narrator preview only from provider-supplied sample URLs.
