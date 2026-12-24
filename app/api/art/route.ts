import { allow, ip } from "@/lib/server/rateLimit";
import { allowedArt } from "@/lib/artUrl";

export const runtime = "nodejs";
const MAX_BYTES = 1_000_000;
const fail = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** Same-origin copy of an allow-listed cover, used only to sample its colours. Redirects are refused so the host check cannot be bypassed. */
export async function GET(req: Request) {
  if (!allow(`art:${ip(req)}`, 240, 60_000)) return fail(429);
  const url = allowedArt(new URL(req.url).searchParams.get("src"));
  if (!url) return fail(400);
  try {
    const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type")?.split(";")[0] ?? "";
    if (!res.ok || !/^image\/(jpeg|png|webp)$/.test(type) || Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return fail(502);
    const body = await res.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return fail(502);
    return new Response(body, { headers: { "Content-Type": type, "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=604800, s-maxage=2592000" } });
  } catch {
    return fail(502);
  }
}
