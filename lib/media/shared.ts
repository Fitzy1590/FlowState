export type Json = Record<string, unknown>;
export const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
export const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
export const yearOf = (v: unknown) => {
  const s = str(v);
  return s && /^\d{4}/.test(s) ? Number(s.slice(0, 4)) : null;
};
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
/** Only https URLs on an allow-listed host reach the browser. */
export const safeImage = (v: unknown, hosts: RegExp) => {
  const s = str(v)?.replace(/^http:\/\//, "https://") ?? null;
  try {
    return s && hosts.test(new URL(s).hostname) ? s : null;
  } catch {
    return null;
  }
};
export async function getJson(doFetch: typeof fetch, url: string, timeoutMs: number, headers: Record<string, string> = {}): Promise<unknown | null> {
  try {
    const res = await doFetch(url, { headers: { Accept: "application/json", ...headers }, signal: AbortSignal.timeout(timeoutMs) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}
