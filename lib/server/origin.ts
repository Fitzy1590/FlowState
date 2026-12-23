/** True for a state-changing request whose Origin is another host. A missing Origin (non-browser client) passes. */
export function crossSite(method: string, headers: Headers): boolean {
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return false;
  const origin = headers.get("origin");
  if (!origin) return false;
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  try { return new URL(origin).host !== host; } catch { return true; }
}
