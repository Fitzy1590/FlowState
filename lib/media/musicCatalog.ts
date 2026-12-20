import type { ItemMeta, MockItem } from "../mockCatalog";
import { getJson, isObj, safeImage, str, yearOf } from "./shared";
import type { SectionName } from "./catalog";

// Music rows for the AU storefront. Trending: Apple RSS "most played" albums chart
// (rss.marketingtools.apple.com/api/v2/au/music/most-played/50/albums.json; the generator page confirms media types,
// limits 10/25/50 and JSON, but NOT the path or field names, so both are UNVERIFIED and parsed defensively).
// Popular and Best: iTunes Search (documented: term, media, entity, country, limit) over several genre terms, so each
// row mixes genres. Result fields collectionId/collectionName/artistName/artworkUrl100/primaryGenreName/releaseDate are
// read defensively. Soundtracks are excluded everywhere.
const HOSTS = /(^|\.)mzstatic\.com$/;
const CHART = "https://rss.marketingtools.apple.com/api/v2/au/music/most-played/50/albums.json";
const GENRES = ["pop", "hip hop", "rock", "dance electronic", "r&b", "country", "indie alternative", "jazz", "soul", "folk", "metal", "reggae", "latin", "blues", "punk", "house", "k-pop", "singer songwriter", "ambient", "funk"];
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
const tagsFor = (genre: string | null) => GENRE_TAGS.find(([re]) => genre && re.test(genre))?.[1] ?? ["pop"];

function toItem(id: string, name: string, artist: string, art: unknown, genre: string | null, date: unknown): MockItem | null {
  if (SOUNDTRACK.test(name) || (genre && /soundtrack/i.test(genre))) return null;
  const poster = safeImage(art, HOSTS)?.replace(/\/\d+x\d+([a-z-]*)\.(jpg|png)$/i, "/300x300$1.$2") ?? null;
  const meta: ItemMeta = { source: "itunes", poster, summary: `By ${artist}.`, year: yearOf(date), rating: null };
  return { id: `itunes-music-${id}`, pillar: "music", title: `${artist} - ${name}`, tags: tagsFor(genre), meta };
}

async function chart(doFetch: typeof fetch): Promise<MockItem[]> {
  const j = await getJson(doFetch, CHART, 6000);
  const rows = isObj(j) && isObj(j.feed) && Array.isArray(j.feed.results) ? j.feed.results.filter(isObj) : [];
  return rows.flatMap((r) => {
    const id = str(r.id), name = str(r.name), artist = str(r.artistName);
    if (!id || !name || !artist) return [];
    const genres = Array.isArray(r.genres) ? r.genres.filter(isObj).map((g) => str(g.name)).filter(Boolean) : [];
    const it = toItem(id, name, artist, r.artworkUrl100, (genres.find((g) => g !== "Music") as string) ?? null, r.releaseDate);
    return it ? [it] : [];
  });
}

async function search(doFetch: typeof fetch, term: string, entity: "album" | "song" = "album"): Promise<MockItem[]> {
  const q = new URLSearchParams({ term, media: "music", entity, country: "AU", limit: "8" });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 6000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  return rows.flatMap((r) => {
    const song = entity === "song";
    const id = song ? r.trackId : r.collectionId, name = str(song ? r.trackName : r.collectionName), artist = str(r.artistName);
    if (typeof id !== "number" || !name || !artist) return [];
    const it = toItem(song ? `s${id}` : String(id), name, artist, r.artworkUrl100, str(r.primaryGenreName), r.releaseDate);
    if (it?.meta && song) it.meta = { ...it.meta, summary: `Song by ${artist}.` };
    return it ? [it] : [];
  });
}

/** Artist cards built from albums already fetched (iTunes has no artist images): artist name + their album art. */
function artistsFrom(albums: MockItem[]): MockItem[] {
  const seen = new Set<string>();
  return albums.flatMap((a) => {
    const name = a.title.split(" - ")[0];
    if (seen.has(name)) return [];
    seen.add(name);
    return [{ ...a, id: `itunes-artist-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, title: name, meta: a.meta && { ...a.meta, summary: "Artist." } }];
  });
}

/** One artist appears at most twice per row; ids are unique. */
function spread(items: MockItem[], max: number): MockItem[] {
  const ids = new Set<string>(), perArtist = new Map<string, number>();
  const out: MockItem[] = [];
  for (const i of items) {
    const artist = i.title.split(" - ")[0];
    if (ids.has(i.id) || (perArtist.get(artist) ?? 0) >= 2) continue;
    ids.add(i.id);
    perArtist.set(artist, (perArtist.get(artist) ?? 0) + 1);
    out.push(i);
    if (out.length >= max) break;
  }
  return out;
}

export async function musicSection(section: SectionName, page = 1, doFetch: typeof fetch = fetch): Promise<MockItem[]> {
  const terms = termsFor(section, page);
  const songs = (await Promise.all(terms.slice(0, 3).map((t) => search(doFetch, t, "song")))).flat();
  if (section === "Trending" && page === 1) {
    const albums = spread(await chart(doFetch), 20);
    return withVariety(albums, songs);
  }
  const lists = await Promise.all(terms.map((t) => search(doFetch, t)));
  // Round-robin across genres so no single genre or artist dominates.
  const mixed: MockItem[] = [];
  for (let k = 0; lists.some((l) => k < l.length); k++) for (const l of lists) if (l[k]) mixed.push(l[k]);
  return withVariety(spread(mixed, 14), songs);
}

/** Interleave albums with artist cards and songs so rows are not all one kind. */
function withVariety(albums: MockItem[], songs: MockItem[]): MockItem[] {
  const artists = artistsFrom(albums).slice(0, 6), out: MockItem[] = [], ids = new Set<string>();
  const pools = [albums, artists, songs.slice(0, 6)];
  for (let k = 0; pools.some((l) => k < l.length); k++) for (const l of pools) if (l[k] && !ids.has(l[k].id)) { ids.add(l[k].id); out.push(l[k]); }
  return out;
}
