import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { redirectUri, saveLink, tokenRequest } from "@/lib/server/spotifyAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const done = (s: string) => {
    const r = NextResponse.redirect(new URL(`/profile?spotify=${s}`, req.url));
    r.cookies.delete({ name: "fs_sp", path: "/api/spotify" });
    return r;
  };
  const [state, verifier] = (req.headers.get("cookie")?.match(/(?:^|; )fs_sp=([^;]+)/)?.[1] ?? "").split(".");
  if (q.get("error")) return done("denied");
  const code = q.get("code");
  if (!code || !state || !verifier || q.get("state") !== state) return done("error");
  const u = await currentUser().catch(() => null);
  if (!u) return done("signin");
  const t = await tokenRequest({ grant_type: "authorization_code", code, redirect_uri: redirectUri(req), code_verifier: verifier }).catch(() => null);
  if (!t || !t.ok || !t.data.refresh_token) return done("error");
  const saved = await saveLink(u.id, t.data.refresh_token, t.data.scope ?? "").then(() => true, () => false);
  return done(saved ? "connected" : "error");
}
