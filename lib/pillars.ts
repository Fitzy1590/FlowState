export const pillars = [
  { id: "movies", label: "Movies", shelves: ["Watched", "Watchlist", "Pass"] },
  { id: "shows", label: "TV Shows", shelves: ["Watched", "Watchlist", "Pass"] },
  { id: "anime", label: "Anime", shelves: ["Watched", "Watchlist", "Pass"] },
  { id: "documentaries", label: "Documentaries", shelves: ["Watched", "Watchlist", "Pass"] },
  { id: "music", label: "Music", shelves: ["Liked", "Queue", "Pass"] },
  { id: "games", label: "Games", shelves: ["Already Played", "Want to Play", "Won't Play"] },
  { id: "books", label: "Books", shelves: ["Already Read", "Want to Read", "Won't Read"] },
  { id: "audiobooks", label: "Audiobooks", shelves: ["Already Listened", "Want to Listen", "Won't Listen"] },
  { id: "podcasts", label: "Podcasts", shelves: ["Listened", "Want to Listen", "Not for me"] },
] as const;
export type PillarId = (typeof pillars)[number]["id"];
