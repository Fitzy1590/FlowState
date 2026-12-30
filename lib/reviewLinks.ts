import type { PillarId } from "./pillars";

// Link-out only: closed sources (no public API) never show a number. See SPEC section 7.
const q = encodeURIComponent;
type Src = { name: string; url: (title: string) => string };

const RT: Src = { name: "Rotten Tomatoes", url: (t) => `https://www.rottentomatoes.com/search?search=${q(t)}` };
const IMDB: Src = { name: "IMDb", url: (t) => `https://www.imdb.com/find/?q=${q(t)}` };
const AL: Src = { name: "AniList", url: (t) => `https://anilist.co/search/anime?search=${q(t)}` };
const LB: Src = { name: "Letterboxd", url: (t) => `https://letterboxd.com/search/${q(t)}/` };
const OC: Src = { name: "OpenCritic", url: (t) => `https://opencritic.com/search?q=${q(t)}` };
const MC: Src = { name: "Metacritic", url: (t) => `https://www.metacritic.com/search/${q(t)}/` };
const STEAM: Src = { name: "Steam", url: (t) => `https://store.steampowered.com/search/?term=${q(t)}` };
const GR: Src = { name: "Goodreads", url: (t) => `https://www.goodreads.com/search?q=${q(t)}` };
const SG: Src = { name: "StoryGraph", url: (t) => `https://app.thestorygraph.com/browse?search_term=${q(t)}` };
const AUD: Src = { name: "Audible", url: (t) => `https://www.audible.com/search?keywords=${q(t)}` };
const ABC: Src = { name: "Audiobooks.com", url: (t) => `https://www.audiobooks.com/search/?q=${q(t)}` };

const AP: Src = { name: "Apple Podcasts", url: (t) => `https://podcasts.apple.com/au/search?term=${q(t)}` };
const SPS: Src = { name: "Spotify", url: (t) => `https://open.spotify.com/search/${q(t)}/shows` };

export const reviewSources: Record<PillarId, Src[]> = {
  movies: [RT, MC, IMDB, LB],
  shows: [RT, MC, IMDB, LB],
  anime: [RT, MC, AL, IMDB],
  documentaries: [RT, MC, IMDB],
  music: [MC],
  games: [MC, OC, STEAM],
  books: [GR, SG],
  audiobooks: [AUD, ABC],
  podcasts: [AP, SPS],
};
