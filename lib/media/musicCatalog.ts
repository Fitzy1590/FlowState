import type { ItemMeta, MockItem } from "../mockCatalog";
import { getJson, isObj, safeImage, str, yearOf } from "./shared";
import type { SectionName } from "./catalog";
import { isLatinScript } from "./language";

// Music rows for the AU storefront. Trending: Apple RSS "most played" albums chart
// (rss.marketingtools.apple.com/api/v2/au/music/most-played/50/albums.json; the generator page confirms media types,
// limits 10/25/50 and JSON, but NOT the path or field names, so both are UNVERIFIED and parsed defensively).
// Popular and Best: iTunes Search (documented: term, media, entity, country, limit) over several genre terms, so each
// row mixes genres. Result fields collectionId/collectionName/artistName/artworkUrl100/primaryGenreName/releaseDate are
// read defensively. Soundtracks are excluded everywhere.
const HOSTS = /(^|\.)mzstatic\.com$/;
const CHART = "https://rss.marketingtools.apple.com/api/v2/au/music/most-played/50/albums.json";
const GENRES = ["pop", "hip hop", "rock", "dance electronic", "r&b", "country", "indie alternative", "jazz", "soul", "folk", "metal", "reggae", "latin", "blues", "punk", "house", "singer songwriter", "ambient", "funk"];
const TERMS: Record<"Trending" | "Popular" | "Best", (g: string) => string> = {
  Trending: (g) => `new ${g} 2026`,
  Popular: (g) => `${g} hits`,
  Best: (g) => `${g} classics greatest`,
};
const PER_PAGE = 6;
/** Page p uses a different window of genres (wrapping), so every page brings new albums. */
const termsFor = (section: "Trending" | "Popular" | "Best", page: number) =>
  Array.from({ length: PER_PAGE }, (_, k) => TERMS[section](GENRES[((page - 1) * PER_PAGE + k) % GENRES.length]));
const SOUNDTRACK = /soundtrack|\bost\b|motion picture|original score|original cast|\bscore\b|music from the/i;
const GENRE_TAGS: [RegExp, string[]][] = [
  [/hip.?hop|rap/i, ["hiphop", "drama"]], [/rock|metal|punk/i, ["rock"]], [/electronic|house|techno/i, ["electronic", "dance"]],
  [/dance/i, ["dance", "electronic"]], [/pop/i, ["pop"]], [/r&b|soul/i, ["romance", "classic"]], [/jazz|blues/i, ["classic", "mind"]],
  [/country|folk|singer/i, ["folk", "drama"]], [/alternative|indie/i, ["art", "mind"]], [/classical|opera/i, ["classic", "mind"]],
  [/reggae|latin|world/i, ["feelgood"]], [/ambient|new age/i, ["ambient"]],
];
export const tagsFor = (genre: string | null) => {
  const base = GENRE_TAGS.find(([re]) => genre && re.test(genre))?.[1] ?? ["pop"];
  const g = genre?.trim().toLowerCase();
  // Keep the raw iTunes genre too, so titles that share a broad tag still differ.
  return g && !base.includes(g) ? [...base, g] : base;
};

function toItem(id: string, name: string, artist: string, art: unknown, genre: string | null, date: unknown): MockItem | null {
  if (SOUNDTRACK.test(name) || (genre && /soundtrack/i.test(genre))) return null;
  const poster = safeImage(art, HOSTS)?.replace(/\/\d+x\d+([a-z-]*)\.(jpg|png)$/i, "/300x300$1.$2") ?? null;
  const meta: ItemMeta = { source: "itunes", poster, summary: `By ${artist}.`, year: yearOf(date), rating: null };
  return { id: `itunes-music-${id}`, pillar: "music", title: `${artist} - ${name}`, tags: tagsFor(genre), meta };
}

/** Artist card: no artist photo in iTunes/Apple RSS, so the artist's album art stands in. Skips soundtrack albums. */
function artistOf(artistId: unknown, artist: string, album: MockItem | null, genre: string | null): MockItem | null {
  if (!album || (typeof artistId !== "number" && typeof artistId !== "string")) return null;
  const meta: ItemMeta = { source: "itunes", poster: album.meta?.poster ?? null, summary: `${genre && genre !== "Music" ? `${genre} artist` : "Artist"}. Featured release: ${album.title.split(" - ").slice(1).join(" - ")}.`, year: null, rating: null };
  return { id: `itunes-artist-${artistId}`, pillar: "music", title: artist, tags: album.tags, meta };
}

/** Compilations and playlist-style entries are not artists, so they never reach the Music list. */
const NOT_AN_ARTIST = /^various artists$|playlist|compilation|^various$/i;

async function chart(doFetch: typeof fetch): Promise<MockItem[]> {
  const j = await getJson(doFetch, CHART, 6000);
  const rows = isObj(j) && isObj(j.feed) && Array.isArray(j.feed.results) ? j.feed.results.filter(isObj) : [];
  return rows.flatMap((r) => {
    const id = str(r.id), name = str(r.name), artist = str(r.artistName);
    if (!id || !name || !artist || NOT_AN_ARTIST.test(artist) || !isLatinScript(`${name} ${artist}`)) return [];
    const genres = Array.isArray(r.genres) ? r.genres.filter(isObj).map((g) => str(g.name)).filter(Boolean) : [];
    const genre = (genres.find((g) => g !== "Music") as string) ?? null;
    const it = toItem(id, name, artist, r.artworkUrl100, genre, r.releaseDate);
    // Music lists show artists only: the album is used for the artist's art and tags, not as its own card.
    const ar = artistOf(r.artistId, artist, it, genre);
    return ar ? [ar] : [];
  });
}

/** `cycle` grows each time the genre list wraps: iTunes `offset` is undocumented, so ask for more and skip the seen ones. */
async function search(doFetch: typeof fetch, term: string, cycle: number): Promise<MockItem[]> {
  const q = new URLSearchParams({ term, media: "music", entity: "album", country: "AU", limit: String(Math.min(8 * cycle, 200)) });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 6000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  return rows.slice(8 * (cycle - 1)).flatMap((r) => {
    const id = r.collectionId, name = str(r.collectionName), artist = str(r.artistName);
    if (typeof id !== "number" || !name || !artist) return [];
    if (NOT_AN_ARTIST.test(artist) || !isLatinScript(artist)) return [];
    const it = toItem(String(id), name, artist, r.artworkUrl100, str(r.primaryGenreName), r.releaseDate);
    const ar = artistOf(r.artistId, artist, it, str(r.primaryGenreName));
    return it ? (ar ? [it, ar] : [it]) : [];
  });
}

/** One artist has at most two albums per row plus one artist card; ids are unique. */
function spread(items: MockItem[], max: number): MockItem[] {
  const ids = new Set<string>(), perArtist = new Map<string, number>();
  const out: MockItem[] = [];
  for (const i of items) {
    const isArtist = i.id.startsWith("itunes-artist-");
    const artist = i.title.split(" - ")[0];
    if (ids.has(i.id) || (!isArtist && (perArtist.get(artist) ?? 0) >= 2)) continue;
    ids.add(i.id);
    if (!isArtist) perArtist.set(artist, (perArtist.get(artist) ?? 0) + 1);
    out.push(i);
    if (out.length >= max) break;
  }
  return out;
}

export async function musicSection(section: SectionName, page = 1, doFetch: typeof fetch = fetch): Promise<MockItem[]> {
  if (section === "Trending" && page === 1) return spread(await chart(doFetch), 20);
  const lists = await Promise.all(termsFor(section, page).map((t) => search(doFetch, t, Math.ceil((page * PER_PAGE) / GENRES.length))));
  // Round-robin across genres so no single genre or artist dominates.
  const mixed: MockItem[] = [];
  for (let k = 0; lists.some((l) => k < l.length); k++) for (const l of lists) if (l[k]) mixed.push(l[k]);
  return spread(mixed, 20);
}
