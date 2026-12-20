import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { exchange, redirectUri, saveTokens } from "@/lib/server/trakt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const done = (s: string) => {
    const res = NextResponse.redirect(`${u.origin}/?trakt=${s}`);
    res.cookies.delete({ name: "fs_trakt_state", path: "/api/trakt" });
    return res;
  };
  const code = u.searchParams.get("code");
  const state = u.searchParams.get("state");
  const want = req.headers.get("cookie")?.match(/(?:^|; )fs_trakt_state=([^;]+)/)?.[1];
  const user = await currentUser().catch(() => null);
  if (!code || !state || state !== want || !user) return done("error");
  const t = await exchange({ code, grant_type: "authorization_code", redirect_uri: redirectUri(u.origin) });
  if (!t) return done("error");
  await saveTokens(user.id, t);
  return done("connected");
}
