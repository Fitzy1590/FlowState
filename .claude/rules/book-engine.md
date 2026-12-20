---
paths:
  - "lib/recommendations/bookEngine.ts"
  - "components/books/**"
---

# Book engine rules
- Sources: Google Books (primary, has public API), Hardcover (GraphQL API), Goodreads (no public API for new keys; treat as link-out and optional import only).
- Shelves: `already_read`, `want_to_read`, `wont_read`.
- Sample excerpt modal: time-boxed 30s read preview, only where the provider licence allows excerpts.
