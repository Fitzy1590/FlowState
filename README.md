# FlowState

Web-first recommendation hub for movies, TV shows, anime, documentaries, music, games, books, audiobooks and podcasts. Next.js 15 (App Router), TypeScript, Tailwind, Framer Motion. See `SPEC.md` for scope and `FEATURE_PROGRESS.md` for status.

## Run locally

```
npm install
npm run dev
```

Open http://localhost:3000.

## Posters and summaries (TMDB)

Movie and show posters and summaries come from TMDB through the server route `/api/meta`.

1. Create a free TMDB account and copy the **API Read Access Token** (the long one) from the API settings page.
2. Locally: copy `.env.example` to `.env.local` and set `TMDB_READ_TOKEN=<your token>`. On Vercel: Settings, Environment Variables, add `TMDB_READ_TOKEN`, then redeploy.
3. Check `/api/meta?pillar=movies&title=The%20Matrix`. `"source":"tmdb"` means it works; `"source":"none"` means the token is missing or rejected.

The token is read only on the server. Never commit it.

## Checks

```
npm run build
npm run audit:contrast
```

## Other pillars

Music and audiobooks use Apple's iTunes Search API (no key). Books use Google Books (`GOOGLE_BOOKS_KEY` optional). Games need `RAWG_API_KEY` (free at rawg.io/apidocs). Add keys as Vercel environment variables, then redeploy. Check `/api/meta?pillar=games&title=Hades`.
