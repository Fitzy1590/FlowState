import type { ItemMeta, MockItem } from "../mockCatalog";
import { getJson, isObj, num, safeImage, str, yearOf } from "./shared";
import type { SectionName } from "./catalog";
import { isLatinScript } from "./language";

// Books: Google Books volumes search (documented params q, orderBy=relevance|newest, maxResults<=40, printType, langRestrict).
// Audiobooks: iTunes Search (media=audiobook, entity=audiobook, country=AU). Neither has a "chart", so rows are built from
// subject / term searches mixed round-robin: Trending = newest releases, Popular = relevance on broad terms,
// Best = classics. Field names collectionId/collectionName/artistName/description and volumeInfo.* are read defensively and
// are UNVERIFIED live (sandbox cannot reach these hosts); empty results fall back to the sample catalogue.
const BOOK_HOSTS = /(^|\.)(books\.google\.com|googleusercontent\.com|gstatic\.com)$/;
const ART_HOSTS = /(^|\.)mzstatic\.com$/;

const SUBJECTS: Record<SectionName, { subject: string; order: "newest" | "relevance" }[]> = {
  Trending: ["fiction", "thriller", "romance", "science fiction", "fantasy", "mystery"].map((subject) => ({ subject, order: "newest" as const })),
  Popular: ["fiction", "thriller", "romance", "science fiction", "fantasy", "biography"].map((subject) => ({ subject, order: "relevance" as const })),
  Best: ["classics", "literary", "science fiction classics", "fantasy classics", "history", "philosophy"].map((subject) => ({ subject, order: "relevance" as const })),
};
const AUDIO_TERMS: Record<SectionName, string[]> = {
  Trending: ["new release thriller", "new release fantasy", "new release romance", "new release science fiction", "new release memoir"],
  Popular: ["bestseller thriller", "bestseller fantasy", "bestseller romance", "bestseller science fiction", "bestseller self help"],
  Best: ["classic literature", "award winning fiction", "classic science fiction", "great history", "great biography"],
};
const BOOK_TAGS: [RegExp, string[]][] = [
  [/science fiction|sci-fi/i, ["scifi", "mind"]], [/fantasy/i, ["fantasy"]], [/thriller|suspense|crime|mystery/i, ["thriller", "crime"]],
  [/romance/i, ["romance", "feelgood"]], [/histor|biograph|memoir/i, ["history", "drama"]], [/philosoph|psycholog|science/i, ["mind"]],
  [/horror/i, ["horror"]], [/classic|literar/i, ["classic", "drama"]], [/humou?r|comed/i, ["comedy", "quirky"]], [/child|juvenile|young/i, ["family"]],
];
// Raw category is kept as an extra tag so titles sharing a broad tag (e.g. "drama") still differ.
const tagsFor = (s: string | null, raw?: string | null) => {
  const base = BOOK_TAGS.find(([re]) => s && re.test(s))?.[1] ?? ["drama"];
  const parts = raw?.split(" / ").map((x) => x.trim().toLowerCase()).filter((x) => x && x !== "general") ?? [];
  const g = parts[1] ?? parts[0];
  return g && !base.includes(g) ? [...base, g] : base;
};

function spread(items: MockItem[], max: number): MockItem[] {
  const ids = new Set<string>(), titles = new Set<string>(), out: MockItem[] = [];
  for (const i of items) {
    const t = i.title.toLowerCase();
    if (ids.has(i.id) || titles.has(t)) continue;
    ids.add(i.id); titles.add(t); out.push(i);
    if (out.length >= max) break;
  }
  return out;
}
function roundRobin(lists: MockItem[][]): MockItem[] {
  const out: MockItem[] = [];
  for (let k = 0; lists.some((l) => k < l.length); k++) for (const l of lists) if (l[k]) out.push(l[k]);
  return out;
}

async function bookSearch(doFetch: typeof fetch, key: string | undefined, subject: string, order: string, page: number, author?: string): Promise<MockItem[]> {
  const q = new URLSearchParams({ q: author ? `inauthor:"${author}"` : `subject:${subject}`, orderBy: order, maxResults: "10", startIndex: String((page - 1) * 10), printType: "books", langRestrict: "en" });
  if (key) q.set("key", key);
  const j = await getJson(doFetch, `https://www.googleapis.com/books/v1/volumes?${q}`, 6000);
  const rows = isObj(j) && Array.isArray(j.items) ? j.items.filter(isObj) : [];
  return rows.flatMap((r) => {
    const v = isObj(r.volumeInfo) ? r.volumeInfo : null, id = str(r.id);
    const title = v ? str(v.title) : null;
    if (!v || !id || !title) return [];
    const links = isObj(v.imageLinks) ? v.imageLinks : {};
    const cats = Array.isArray(v.categories) ? v.categories.map(str).filter(Boolean).join(" ") : subject;
    const rating = num(v.averageRating);
    const authors = Array.isArray(v.authors) ? v.authors.map(str).filter(Boolean).slice(0, 2).join(" and ") : "";
    const meta: ItemMeta = {
      source: "googlebooks",
      poster: safeImage(links.thumbnail ?? links.smallThumbnail, BOOK_HOSTS),
      summary: str(v.description) ?? (authors ? `By ${authors}.` : null),
      year: yearOf(v.publishedDate),
      rating: rating ? Math.round(rating * 20) / 10 : null,
    };
    return meta.poster ? [{ id: `gb-books-${id}`, pillar: "books" as const, title, tags: tagsFor(`${cats} ${subject}`, Array.isArray(v.categories) ? str(v.categories[0]) : null), meta }] : [];
  });
}

async function audioSearch(doFetch: typeof fetch, term: string, page: number): Promise<MockItem[]> {
  // iTunes Search `offset` is not documented, so deeper pages ask for more results and skip the first ones.
  const q = new URLSearchParams({ term, media: "audiobook", entity: "audiobook", country: "AU", limit: String(Math.min(10 * page, 200)) });
  const j = await getJson(doFetch, `https://itunes.apple.com/search?${q}`, 6000);
  const rows = isObj(j) && Array.isArray(j.results) ? j.results.filter(isObj) : [];
  return rows.slice((page - 1) * 10).flatMap((r) => {
    const id = r.collectionId, title = str(r.collectionName), by = str(r.artistName);
    if (typeof id !== "number" || !title) return [];
    const poster = safeImage(r.artworkUrl100, ART_HOSTS)?.replace(/\/\d+x\d+([a-z-]*)\.(jpg|png)$/i, "/300x300$1.$2") ?? null;
    const meta: ItemMeta = { source: "itunes", poster, summary: str(r.description) ?? (by ? `By ${by}.` : null), year: yearOf(r.releaseDate), rating: null };
    if (!isLatinScript(`${title} ${by ?? ""}`)) return [];
    return poster ? [{ id: `itunes-audiobooks-${id}`, pillar: "audiobooks" as const, title, tags: tagsFor(`${str(r.primaryGenreName) ?? ""} ${term}`, str(r.primaryGenreName)), meta }] : [];
  });
}

/** More by the same author, then popular titles in the same genre. */
export async function relatedBooks(pillar: "books" | "audiobooks", by: string, genre: string, opts: { key?: string; fetch?: typeof fetch } = {}): Promise<MockItem[]> {
  const doFetch = opts.fetch ?? fetch;
  const lists = await Promise.all(pillar === "books"
    ? [...(by ? [bookSearch(doFetch, opts.key, genre, "relevance", 1, by)] : []), ...(genre ? [bookSearch(doFetch, opts.key, genre, "relevance", 1)] : [])]
    : [by, genre && `bestseller ${genre}`].filter(Boolean).map((t) => audioSearch(doFetch, t, 1)));
  return spread(roundRobin(lists), 20);
}

export async function bookSection(pillar: "books" | "audiobooks", section: SectionName, page: number, opts: { key?: string; fetch?: typeof fetch } = {}): Promise<MockItem[]> {
  const doFetch = opts.fetch ?? fetch;
  const lists = pillar === "books"
    ? await Promise.all(SUBJECTS[section].map((s) => bookSearch(doFetch, opts.key, s.subject, s.order, page)))
    : await Promise.all(AUDIO_TERMS[section].map((t) => audioSearch(doFetch, t, page)));
  return spread(roundRobin(lists), 20);
}
