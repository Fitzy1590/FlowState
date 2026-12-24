import { mdblistScores } from "../lib/media/mdblist";
import { test } from "node:test";
import assert from "node:assert/strict";
import { findPreview } from "../lib/media/preview";
import { createTmdbProvider } from "../lib/media/tmdb";
import { musicSection } from "../lib/media/musicCatalog";
import { bookSection } from "../lib/media/bookCatalog";

const j = (b: unknown) => new Response(JSON.stringify(b));

test("preview: picks official YouTube trailer, rejects non-allow-listed audio host", async () => {
  const f: typeof fetch = async (u) => {
    const s = String(u);
    if (s.includes("/search/movie")) return j({ results: [{ id: 5, title: "Heat" }] });
    if (s.includes("/movie/5/videos")) return j({ results: [{ site: "Vimeo", key: "aaaaaaaaaaa", type: "Trailer" }, { site: "YouTube", key: "bbbbbbbbbbb", type: "Clip" }, { site: "YouTube", key: "ccccccccccc", type: "Trailer", official: true }] });
    return j({ results: [{ previewUrl: "http://evil.com/x.m4a" }, { previewUrl: "https://audio-ssl.itunes.apple.com/a.m4a" }] });
  };
  assert.deepEqual(await findPreview("movies", "Heat", { TMDB_READ_TOKEN: "x" }, f), { kind: "youtube", id: "ccccccccccc" });
  assert.deepEqual(await findPreview("music", "x", {}, f), { kind: "audio", url: "https://audio-ssl.itunes.apple.com/a.m4a" });
  assert.deepEqual(await findPreview("books", "x", {}, f), { kind: "none" });
});

test("music: soundtracks excluded, artist capped, bad art host dropped", async () => {
  const f: typeof fetch = async (u) => String(u).includes("marketingtools")
    ? j({ feed: { results: [
        { id: "1", name: "A", artistName: "X", artistId: 9, artworkUrl100: "https://is1-ssl.mzstatic.com/a/100x100bb.jpg", genres: [{ name: "Pop" }] },
        { id: "2", name: "Film (Original Motion Picture Soundtrack)", artistName: "Y" },
        { id: "3", name: "B", artistName: "X", artistId: 9 }, { id: "4", name: "C", artistName: "X" }] } })
    : j({ results: [] });
  const rows = await musicSection("Trending", 1, f);
  // Music lists show artists only; the soundtrack and the artist's album cards are dropped.
  assert.deepEqual(rows.map((r) => r.id), ["itunes-artist-9"]);
  assert.equal(rows[0].title, "X");
  assert.equal(rows[0].meta?.poster, "https://is1-ssl.mzstatic.com/a/300x300bb.jpg");
});

test("books: needs a cover, de-duplicates titles", async () => {
  const f: typeof fetch = async () => j({ items: [
    { id: "1", volumeInfo: { title: "Dune", authors: ["Frank Herbert"], categories: ["Science Fiction"], imageLinks: { thumbnail: "http://books.google.com/c.jpg" } } },
    { id: "2", volumeInfo: { title: "Dune", imageLinks: { thumbnail: "http://books.google.com/d.jpg" } } },
    { id: "3", volumeInfo: { title: "No cover" } }] });
  const rows = await bookSection("books", "Best", 1, { fetch: f });
  assert.deepEqual(rows.map((r) => r.title), ["Dune"]);
  assert.equal(rows[0].meta?.poster, "https://books.google.com/c.jpg");
});

import { findScores } from "../lib/media/scores";

test("scores: OMDb ratings parsed, junk values dropped; no key means none; OpenCritic needs exact title", async () => {
  const f: typeof fetch = async (u) => {
    const s = String(u);
    if (s.includes("omdbapi")) return j({ Response: "True", Ratings: [{ Source: "Internet Movie Database", Value: "8.3/10" }, { Source: "Rotten Tomatoes", Value: "93%" }, { Source: "Metacritic", Value: "N/A" }, { Source: "Other", Value: "1%" }] });
    if (s.includes("/game/search")) return j([{ id: 7, name: "Hades II" }]);
    return j({});
  };
  assert.deepEqual(await findScores("movies", "Heat", 1995, { OMDB_API_KEY: "k" }, f), [{ name: "IMDb", value: "8.3/10" }, { name: "Rotten Tomatoes", value: "93%" }]);
  assert.deepEqual(await findScores("movies", "Heat", 1995, {}, f), []);
  assert.deepEqual(await findScores("games", "Hades", null, { OPENCRITIC_RAPIDAPI_KEY: "k" }, f), []);
});

test("tmdb credits: movie director + cast, show creators", async () => {
  const { createTmdbProvider } = await import("../lib/media/tmdb");
  const f: typeof fetch = async (u) => {
    const s = String(u);
    if (s.includes("/search/")) return j({ results: [{ id: 7, title: "Heat", name: "Heat" }] });
    if (s.includes("/credits")) return j({ cast: [{ name: "A" }, { name: "B" }], crew: [{ job: "Director", name: "M" }, { job: "Editor", name: "E" }] });
    return j({ created_by: [{ name: "C" }] });
  };
  const t = createTmdbProvider({ token: "x", fetch: f });
  assert.deepEqual(await t.credits("movies", "Heat"), { directors: ["M"], creators: [], cast: ["A", "B"] });
  assert.deepEqual((await t.credits("shows", "Heat"))?.creators, ["C"]);
});

test("preview: show falls back to season 1 trailer; music matches album track", async () => {
  const f: typeof fetch = async (u) => {
    const s = String(u);
    if (s.includes("/search/tv")) return j({ results: [{ id: 9, name: "Andor" }] });
    if (s.endsWith("/tv/9/videos") || s.includes("/tv/9/videos?")) return j({ results: [] });
    if (s.includes("/tv/9/season/1/videos")) return j({ results: [{ site: "YouTube", key: "abcdefghijk", type: "Trailer", official: true }] });
    if (s.includes("itunes.apple.com")) {
      assert.match(decodeURIComponent(s), /term=Radiohead\+OK Computer|term=Radiohead OK Computer|Radiohead.OK.Computer/);
      return j({ results: [{ collectionName: "Other", previewUrl: "https://audio-ssl.itunes.apple.com/a.m4a" }, { collectionName: "OK Computer", previewUrl: "https://audio-ssl.itunes.apple.com/b.m4a" }] });
    }
    return j({});
  };
  assert.deepEqual(await findPreview("shows", "Andor", { TMDB_READ_TOKEN: "x" }, f), { kind: "youtube", id: "abcdefghijk" });
  assert.deepEqual(await findPreview("music", "Radiohead - OK Computer", {}, f), { kind: "audio", url: "https://audio-ssl.itunes.apple.com/b.m4a" });
});

test("scores: MDBList maps Tomatometer, Popcornmeter and IMDb; falls back to OMDb when empty", async () => {
  const j = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { "content-type": "application/json" } });
  const mdb = async (u: string | URL | Request) => (String(u).includes("api.mdblist.com") ? j({ ratings: [
    { source: "imdb", value: 9.3, votes: 1 }, { source: "tomatoes", value: 89, votes: 147 }, { source: "popcorn", value: 98, votes: 250000 }, { source: "metacritic", value: 82, votes: 22 }] }) : j({}));
  assert.deepEqual(await findScores("movies", "Shawshank", 1994, { MDBLIST_API_KEY: "k" }, mdb as typeof fetch, { kind: "movie", id: 278 }), [
    { name: "IMDb", value: "9.3/10" }, { name: "Rotten Tomatoes", value: "89%" }, { name: "Critic reviews", value: "147" }, { name: "Popcornmeter", value: "98%" }, { name: "Audience ratings", value: "250000" }, { name: "Metacritic", value: "82/100" }]);
  const omdb = async (u: string | URL | Request) => (String(u).includes("omdbapi") ? j({ Response: "True", Ratings: [{ Source: "Rotten Tomatoes", Value: "93%" }] }) : j({ ratings: [] }));
  assert.deepEqual(await findScores("movies", "Heat", 1995, { MDBLIST_API_KEY: "k", OMDB_API_KEY: "o" }, omdb as typeof fetch, { kind: "movie", id: 949 }), [{ name: "Rotten Tomatoes", value: "93%" }]);
});

test("English-only: non-Latin script music is dropped; anime keeps Japanese original", async () => {
  const { isLatinScript, englishOriginal } = await import("../lib/media/language");
  assert.equal(isLatinScript("Beyoncé - Halo"), true);
  assert.equal(isLatinScript("米津玄師 - Lemon"), false);
  assert.equal(isLatinScript("Кино - Группа крови"), false);
  assert.equal(englishOriginal("movies", "en"), true);
  assert.equal(englishOriginal("movies", "fr"), false);
  assert.equal(englishOriginal("anime", "ja"), true);
  assert.equal(englishOriginal("anime", "en"), false);
});

test("documentary film trailer and reviews use the movie endpoints", async () => {
  const seen: string[] = [];
  const f = (async (u: string | URL) => {
    const url = String(u);
    seen.push(url);
    const results = url.includes("/videos") ? [{ site: "YouTube", key: "ddddddddddd", type: "Trailer" }]
      : url.includes("/reviews") ? [1, 2, 3, 4].map((n) => ({ author: `a${n}`, content: "good" })) : [];
    return new Response(JSON.stringify({ results }));
  }) as typeof fetch;
  const ref = { kind: "movie" as const, id: 515042 };
  assert.deepEqual(await findPreview("documentaries", "Free Solo", { TMDB_READ_TOKEN: "x" }, f, ref), { kind: "youtube", id: "ddddddddddd" });
  assert.equal((await createTmdbProvider({ token: "x", fetch: f }).reviews("documentaries", "Free Solo", ref)).length, 3);
  assert.ok(seen.every((u) => u.includes("/movie/515042/")));
});

test("mdblist: a failed request throws, so the RT gate never caches it as unscored; scores still fall back to OMDb", async () => {
  const down = (async (u: string | URL | Request) => (String(u).includes("api.mdblist.com") ? new Response("over quota", { status: 429 }) : new Response(JSON.stringify({ Response: "True", Ratings: [{ Source: "Rotten Tomatoes", Value: "93%" }] })))) as typeof fetch;
  await assert.rejects(mdblistScores("k", "movies", 1, down));
  assert.deepEqual(await findScores("movies", "Heat", 1995, { MDBLIST_API_KEY: "k", OMDB_API_KEY: "o" }, down, { kind: "movie", id: 949 }), [{ name: "Rotten Tomatoes", value: "93%" }]);
});

test("scores: MDBList Metacritic is kept; games take Metacritic from Steam by exact title only", async () => {
  const j = (o: unknown) => new Response(JSON.stringify(o));
  const mdb = (async () => j({ ratings: [{ source: "tomatoes", value: 89 }, { source: "metacritic", value: 82 }] })) as typeof fetch;
  assert.deepEqual(await mdblistScores("k", "movies", 278, mdb), [{ name: "Rotten Tomatoes", value: "89%" }, { name: "Metacritic", value: "82/100" }]);
  const steam = (async () => j({ items: [{ name: "Hades II", metascore: "94" }, { name: "Hades", metascore: "93" }] })) as typeof fetch;
  assert.deepEqual(await findScores("games", "Hades", 2020, {}, steam), [{ name: "Metacritic", value: "93/100" }]);
  assert.deepEqual(await findScores("games", "Had", 2020, {}, steam), []);
});
