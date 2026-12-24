/** Artwork hosts the app already shows. The palette proxy fetches from these and nothing else. */
const HOSTS = /^(image\.tmdb\.org|images\.igdb\.com|[a-z0-9-]+\.mzstatic\.com|i\.scdn\.co|books\.google\.com|books\.googleusercontent\.com|media\.rawg\.io)$/;

export function allowedArt(src: string | null): URL | null {
  if (!src || src.length > 500) return null;
  try {
    const u = new URL(src);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && HOSTS.test(u.hostname) ? u : null;
  } catch {
    return null;
  }
}

/** Same picture at the size needed: "small" for colour sampling, "large" for full-screen art. Unknown URL shapes are returned unchanged. */
export function artSize(url: string, size: "small" | "large"): string {
  const s = size === "small";
  return url
    .replace(/(image\.tmdb\.org\/t\/p\/)w\d+/, `$1${s ? "w92" : "w780"}`)
    .replace(/(images\.igdb\.com\/igdb\/image\/upload\/)t_\w+/, `$1${s ? "t_cover_small" : "t_720p"}`)
    .replace(/(mzstatic\.com\/.*\/)\d+x\d+(?=[a-z-]*\.(?:jpg|png)$)/i, `$1${s ? "100x100" : "900x900"}`);
}
