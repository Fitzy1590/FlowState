import type { ItemMeta, MockItem } from "../mockCatalog";
import { getJson, isObj, safeImage, str, yearOf } from "./shared";
import type { SectionName } from "./catalog";
import { isLatinScript } from "./language";

// Podcast rows for the AU storefront. Trending: Apple RSS top podcasts chart
// (rss.marketingtools.apple.com/api/v2/au/podcasts/top/50/podcasts.json; path and field names follow the same generator
// as the music chart and are UNVERIFIED, parsed defensively). Popular and Best: iTunes Search (documented: term, media=podcast,
// entity=podcast, country, limit) over genre terms, so each row mixes genres. Fields collectionId/collectionName/artistName/
// artworkUrl600/primaryGenreName/releaseDate/genres are read defensively. iTunes returns no description for a search hit, so the
// summary is filled from Spotify (shows) when keyed. Language is not a documented field: the script check is the proxy.
const HOSTS = /(^|\.)mzstatic\.com$/;
const CHART = "https://rss.marketingtools.apple.com/api/v2/au/podcasts/top/50/podcasts.json";
const GENRES = ["true crime", "comedy", "news", "society culture", "business", "history", "science", "technology", "sports", "health fitness", "education", "arts", "tv film", "music", "kids family", "fiction"];
const TERMS: Record<SectionName, (g: string) => string> = {
  Trending: (g) => `new ${g} podcast`,
  Popular: (g) => `${g} podcast`,
  Best: (g) => `best ${g} podcast`,
};
const PER_PAGE = 6;
const termsFor = (section: SectionName, page: number) =>
  Array.from({ length: PER_PAGE }, (_, k) => TERMS[section](GENRES[((page - 1) * PER_PAGE + k) % GENRES.length]));
const GENRE_TAGS: [RegExp, string[]][] = [
  [/true crime|crime/i, ["crime", "thriller"]], [/comedy|humou?r/i, ["comedy"]], [/news|politic/i, ["news"]],
  [/histor/i, ["history"]], [/science|nature/i, ["science", "mind"]], [/tech/i, ["tech"]], [/business|invest|career|management|marketing/i, ["business"]],
  [/sport|fitness|health/i, ["sports"]], [/society|culture|relationship|personal/i, ["drama", "interview"]], [/educat|how to|language|self.?improve/i, ["mind"]],
  [/kids|family/i, ["family"]], [/fiction|drama/i, ["drama", "quirky"]], [/tv|film|music|art/i, ["art", "interview"]], [/religion|spiritual/i, ["mind", "feelgood"]],
];
/** Broad tags from the Apple genre name, plus the raw genre so shows in one genre still differ from others. */
export const tagsFor = (genre: string | null) => {
  const base = GENRE_TAGS.find(([re]) => genre && re.test(genre))?.[1] ?? ["interview"];
  const g = genre?.trim().toLowerCase();
  return g && g !== "podcasts" && !base.includes(g) ? [...base, g] : base;
};

function toItem(id: unknown, name: unknown, by: unknown, art: unknown, genre: string | null, date: unknown): MockItem | null {
  const key = typeof id === "number" || typeof id === "string" ? String(id) : null, title = str(name), host = str(by);
  if (!key || !title || !isLatinScript(`${title} ${host ?? ""}`)) return null;
  const poster = safeImage(art, HOSTS)?.replace(/\/\d+x\d+([a-z-]*)\.(jpg|png)$/i, "/300x300$1.$2") ?? null;
  if (!poster) return null;
  const meta: ItemMeta = { source: "itunes", poster, summary: host ? `${genre && genre !== "Podcasts" ? `${genre} podcast` : "Podcast"} by ${host}.` : null, year: yearOf(date), rating: null };
  return { id: `itunes-podcasts-${key}`, pillar: "podcasts", title, tags: tagsFor(genre), meta };
}

async function chart(doFetch: typeof fetch): Promise<MockItem[]> {
  const j = await getJson(doFetch, CHART, 6000);
  const rows = isObj(j) && isObj(j.feed) && Array.isArray(j.feed.results) ? j.feed.results.filter(isObj) : [];
  return rows.flatMap((r) => {
    const genres = Array.isArray(r.genres) ? r.genres.filter(isObj).map((g) => str(g.name)).filter(Boolean) : [];
    const it = toItem(r.id, r.name, r.artistName, r.artworkUrl100, (genres.find((g) => g !== "Podcasts") as string) ?? null, r.releaseDate);
    return it ? [it] : [];
  });
}

async function search(doFetch: typeof fetch, term: string, page: number): Promise<MockItem[]> {
  // The genre list wraps: each later cycle asks for more and skips what earlier cycles returned.
  const cycle = Math.ceil((page * PER_PAGE) / GENRES.length);
  const q = new URLSearchParams({ term, media: "podcast", entity: "podcast", country: "AU", limit: String(Math.min(10 * cycle, 200)) });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 6000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  return rows.slice(10 * (cycle - 1)).flatMap((r) => {
    const it = toItem(r.collectionId, r.collectionName, r.artistName, r.artworkUrl600 ?? r.artworkUrl100, str(r.primaryGenreName), r.releaseDate);
    return it ? [it] : [];
  });
}

/** Shows by the same host, then shows in the same genre. */
export async function relatedPodcasts(by: string, genre: string, doFetch: typeof fetch = fetch): Promise<MockItem[]> {
  const lists = await Promise.all([by, genre && `${genre} podcast`].filter(Boolean).map((t) => search(doFetch, t, 1)));
  const out = new Map<string, MockItem>();
  for (let k = 0; lists.some((l) => k < l.length); k++) for (const l of lists) if (l[k]) out.set(l[k].id, l[k]);
  return [...out.values()].slice(0, 20);
}

export async function podcastSection(section: SectionName, page = 1, doFetch: typeof fetch = fetch): Promise<MockItem[]> {
  const lists = section === "Trending" && page === 1
    ? [await chart(doFetch)]
    : await Promise.all(termsFor(section, page).map((t) => search(doFetch, t, page)));
  // Round-robin across genres; unique ids and titles.
  const mixed: MockItem[] = [];
  for (let k = 0; lists.some((l) => k < l.length); k++) for (const l of lists) if (l[k]) mixed.push(l[k]);
  const ids = new Set<string>(), titles = new Set<string>(), out: MockItem[] = [];
  for (const i of mixed) {
    const t = i.title.toLowerCase();
    if (ids.has(i.id) || titles.has(t)) continue;
    ids.add(i.id); titles.add(t); out.push(i);
    if (out.length >= 20) break;
  }
  return out;
}
