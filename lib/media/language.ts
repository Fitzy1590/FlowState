// English-only rule (Luke, 2026-12-21): non-English titles are removed from every section.
// TMDB: original_language must be "en" (Anime tab is the one exception, original_language "ja").
// Google Books: langRestrict=en. iTunes music and audiobooks: no language field is documented, so titles written in
// non-Latin scripts are dropped as a proxy. Latin-script foreign titles can still get through: UNVERIFIED.
const NON_LATIN = /[\u0370-\u1FFF\u2C00-\u2DFF\u3040-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/;
export const isLatinScript = (s: string) => !NON_LATIN.test(s);

export const englishOriginal = (pillar: string, lang: unknown) =>
  pillar === "anime" ? lang === "ja" : lang === "en";
