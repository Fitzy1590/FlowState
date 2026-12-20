---
paths:
  - "lib/recommendations/gameEngine.ts"
  - "components/games/**"
---

# Game engine rules
- Sources: IGDB (Twitch OAuth client credentials, server-side only), RAWG (API key), OpenCritic, Metacritic/Steam as link-out or licensed data only.
- Shelves: `already_played`, `want_to_play`, `wont_play`.
- Cache IGDB tokens server-side; never expose client secret.
